// 起動：ログイン → 利用登録の確認 → 問題データの鍵 → 本体（app.js）
import './app.css';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { setupAccount } from './account.js';
import { startApp } from './app.js';
import { decrypt, encUrl, fetchPlain, importKey, setKey } from './crypto.js';
import { adoptHomeLogin, auth, db } from './firebase.js';
import { showError, showLoading, showLogin, showNeedKey, showNotMember, showVerify } from './gate.js';
import { CODE_RE, defaultName, joinWithCode, normalizeCode } from './invite.js';
import { createDb } from './store.js';

const KEY_DOC = () => doc(db, 'catalog', 'kakomon'); // 読むのは利用者、書くのは管理者（暗記カードのルールのまま）
const emailOf = (user) => (user.email || '').toLowerCase();

let started = null; // 本体を動かしている人の uid

/*
 * 確認を待たずに始めるための、この端末に保存した結果。
 *   kk-gate:{uid}       … 前回この端末で確かめた利用登録と問題データの鍵 { member, key }
 *   anki-member:{uid}   … 勉強ホーム（暗記カードのサイト。同じオリジン）が確かめた利用登録
 * これがあれば Firestore の確認を待たずに本体を動かし、確認は後ろで続ける（変わっていれば開き直す）。
 * データの守りは Firestore のルールと暗号化なので、ここで待たなくても読めるものは変わらない。
 */
const gateKey = (uid) => 'kk-gate:' + uid;
function readJson(k) {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
}
function saveGate(uid, v) {
  try {
    if (v) localStorage.setItem(gateKey(uid), JSON.stringify(v));
    else localStorage.removeItem(gateKey(uid));
  } catch {
    // 保存できなくても、毎回確かめるだけ
  }
}

/** 本体を動かしたあとで、利用登録と鍵を確かめ直す。外れていたり鍵が変わっていたら開き直す */
async function recheckGate(user, used) {
  try {
    const member = await memberOf(user);
    if (!member) {
      // 勉強ホームの確認も消す（消さないと、開き直してもまた待たずに始めてしまう）
      saveGate(user.uid, null);
      try {
        localStorage.removeItem('anki-member:' + user.uid);
      } catch {
        // 消せなくても、勉強ホームが次に確かめたときに消える
      }
      location.reload();
      return;
    }
    const s = await getDoc(KEY_DOC());
    const key = (s.exists() && s.data().key) || '';
    saveGate(user.uid, key ? { member, key } : null);
    if (key !== used.key) location.reload();
  } catch {
    // 確かめられなければ（電波がないなど）、前回のまま使う
  }
}
let gen = 0; // ログインの状態が変わるたびに増やす（古い確認の結果で画面を変えない）

/** 利用者の名簿を確かめる。メール確認の直後はトークンが古いことがあるので、1回だけ更新してやり直す */
async function memberOf(user) {
  const ref = doc(db, 'members', emailOf(user));
  try {
    const s = await getDoc(ref);
    return s.exists() ? s.data() : null;
  } catch (e) {
    if (e.code !== 'permission-denied') throw e;
    await user.getIdToken(true);
    try {
      const s = await getDoc(ref);
      return s.exists() ? s.data() : null;
    } catch (e2) {
      if (e2.code === 'permission-denied') return null;
      throw e2;
    }
  }
}

/** 鍵で問題の一覧を復号できるか確かめる。できたら、その読み込みの結果を返す（本体の最初の読み込みに使い回す） */
async function tryKey(b64) {
  const key = await importKey(b64);
  let res;
  try {
    res = await fetch(encUrl('data/q.json'), { cache: 'no-cache' });
  } catch {
    throw new Error('問題データを読み込めませんでした。通信を確かめて、もう一度お試しください');
  }
  if (!res.ok) throw new Error(`問題データを読み込めませんでした（${res.status}）。通信を確かめて、もう一度お試しください`);
  let buf;
  try {
    buf = await decrypt(key, await res.arrayBuffer());
  } catch {
    throw new Error('この鍵では問題データを開けませんでした。鍵が正しいか確かめてください');
  }
  const data = JSON.parse(new TextDecoder().decode(buf));
  if (!data || !Array.isArray(data.exams)) throw new Error('問題データの形が違います');
  return { key, data };
}

function begin(user, member, opened) {
  started = user.uid;
  setKey(opened.key);
  // 最初の「問題の一覧」は確かめたときに読んだものを使う
  let first = opened.data;
  const env = {
    fetchPlain(path, init) {
      if (path === 'data/q.json' && first) {
        const data = first;
        first = null;
        return Promise.resolve({ ok: true, status: 200, json: async () => data });
      }
      return fetchPlain(path, init);
    },
    db: createDb(db, user.uid),
    lsPrefix: 'kk:' + user.uid + ':',
  };
  document.getElementById('gate').hidden = true;
  document.getElementById('app').hidden = false;
  setupAccount({ user, member, keyDoc: KEY_DOC });
  startApp(env);
}

async function evaluate(user, my) {
  const stale = () => my !== gen;
  if (!user) return showLogin();
  if (!user.emailVerified) {
    return showVerify(user, async () => {
      await user.reload();
      await user.getIdToken(true);
      if (!auth.currentUser?.emailVerified) return false;
      gen++;
      evaluate(auth.currentUser, gen);
      return true;
    });
  }
  // 前回この端末で確かめた結果か、勉強ホームの確認があれば、待たずに始める
  const saved = readJson(gateKey(user.uid));
  const homeMember = readJson('anki-member:' + user.uid);
  const quickMember = (saved && saved.member) || homeMember;
  if (quickMember && saved && saved.key) {
    showLoading('問題データを読み込んでいます…');
    try {
      const opened = await tryKey(saved.key);
      if (stale()) return;
      begin(user, quickMember, opened);
      void recheckGate(user, saved);
      return;
    } catch {
      if (stale()) return;
      saveGate(user.uid, null); // 鍵が合わない・読めない：ふつうに確かめる
    }
  }

  let member;
  if (quickMember) {
    // 利用登録は勉強ホームで確かめ済み。鍵だけ読む（後ろで確かめ直す）
    member = quickMember;
  } else {
    showLoading('利用登録を確かめています…');
    try {
      member = await memberOf(user);
    } catch (e) {
      if (stale()) return;
      return showError(`利用登録を確かめられませんでした（${e.code || e.message}）。通信を確かめてください`, () => evaluate(user, my));
    }
    if (stale()) return;
    if (!member) {
      // 招待コードで自分を登録する。コードが正しいかは Firestore のルールが確かめる
      const join = async (raw, name) => {
        const code = normalizeCode(raw);
        if (!CODE_RE.test(code)) throw new Error('招待コードの形が違います（英小文字・数字・ハイフンで6文字以上）');
        try {
          await joinWithCode(db, user, code, name);
        } catch (e) {
          if (e.code === 'permission-denied') throw new Error('この招待コードでは登録できませんでした。コードが正しいか、管理者に確かめてください');
          throw new Error(`登録できませんでした（${e.code || e.message}）`);
        }
        if (!stale()) evaluate(user, my);
      };
      return showNotMember(user, () => evaluate(user, my), join, defaultName(user));
    }
  }

  const isAdmin = member.role === 'admin';
  showLoading('問題データを読み込んでいます…');
  let b64 = '';
  try {
    const s = await getDoc(KEY_DOC());
    b64 = (s.exists() && s.data().key) || '';
  } catch (e) {
    if (stale()) return;
    return showError(`問題データの鍵を読めませんでした（${e.code || e.message}）`, () => evaluate(user, my));
  }
  if (stale()) return;

  const saveKey = async (v) => {
    const opened = await tryKey(v);
    await setDoc(KEY_DOC(), { key: v, by: emailOf(user), at: serverTimestamp() });
    saveGate(user.uid, { member, key: v });
    if (!stale()) begin(user, member, opened);
  };
  if (!b64) return showNeedKey(isAdmin, saveKey);

  let opened;
  try {
    opened = await tryKey(b64);
  } catch (e) {
    if (stale()) return;
    // 鍵が問題データと合わない（暗号化し直したなど）。管理者は入れ直せる
    if (isAdmin && /鍵/.test(e.message)) return showNeedKey(true, saveKey);
    return showError(e.message, () => evaluate(user, my));
  }
  if (stale()) return;
  saveGate(user.uid, { member, key: b64 });
  begin(user, member, opened);
  // 利用登録を確かめずに済ませたときは、後ろで確かめ直す
  if (quickMember) void recheckGate(user, { key: b64 });
}

let triedHome = false; // 勉強ホームのログインを写すのは、開いたときの1回だけ（ここでログアウトしたあとは写さない）
onAuthStateChanged(auth, (user) => {
  // 本体が動いたあとにログアウト・別の人に変わったら、最初から開き直す（前の人の記録を画面に残さない）
  if (started) {
    if (!user || user.uid !== started) location.reload();
    return;
  }
  gen++;
  // こちらでログインしていなければ、まず勉強ホームのログインを写せるか見る（写せたら、その人でもう一度ここに来る）
  if (!user && !triedHome) {
    triedHome = true;
    const g = gen;
    const fallback = () => {
      if (g === gen) evaluate(null, g);
    };
    adoptHomeLogin().then((ok) => ok || fallback(), fallback);
    return;
  }
  evaluate(user, gen);
});
