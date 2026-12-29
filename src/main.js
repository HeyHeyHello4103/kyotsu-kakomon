// 起動：ログイン → 利用登録の確認 → 問題データの鍵 → 本体（app.js）
// 見るだけモード（管理者が利用者の画面を見る。src/spectate.js）のときは、ほかより先に端末の保存を差し替える
import { SPECTATE, showSpectateBar, stopSpectate } from './spectate.js';
// 共通の部品（両サイト同じ。src/parts.css）は、この画面の CSS より先に読む（画面の CSS が同じ強さで上書きできるように）
import './parts.css';
import './app.css';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, waitForPendingWrites } from 'firebase/firestore';
import { setupAccount } from './account.js';
import { startApp } from './app.js';
import { decrypt, encUrl, fetchPlain, importKey, setKey } from './crypto.js';
import { todayStore } from './today-store.js';
import { adoptHomeLogin, auth, db } from './firebase.js';
import { showError, showLoading, showLogin, showNeedKey, showNotMember, showVerify } from './gate.js';
import { CODE_RE, defaultName, joinWithCode, normalizeCode } from './invite.js';
import { createDb } from './store.js';
import { saveWho } from './who.js';
import { watchUpdates } from './update.js';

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

/*
 * 勉強ホームで確かめたログイン（暗記カードのサイトの src/lib/homeLogin.ts が書く。同じオリジン）。
 *   anki-home … { uid, email, name, isAdmin }。勉強ホームで利用登録まで確かめたときに書かれ、ログアウトで消える。
 * これと、前回この端末で確かめた鍵（kk-gate:{uid}）がそろっていれば、ログインの確認（開くたびにネットワークで
 * 利用者を確かめるので、スマホでは数秒かかることがある）も待たずに本体を動かす
 * （本人の希望・2026-12-05「勉強ホームで一度認証したら一切の認証なしで進むように」）。
 * 確認は後ろで続ける。こちらのログインが勉強ホームの人と違えば（まだ写していない・別の人）勉強ホームのログインを写す。
 * 写せなければ（勉強ホームでもログアウトされていた・別の人だった）anki-home を消して開き直す（次は今までどおり確かめる）。
 */
const HOME_LOGIN = 'anki-home';
function homeLogin() {
  const v = readJson(HOME_LOGIN);
  return v && typeof v.uid === 'string' && v.uid && typeof v.email === 'string' ? v : null;
}

/*
 * こちら（過去問演習）のログインが最後に誰だったか（kk-login に uid）。ログインの状態が変わるたびに書き直す。
 * 勉強ホームの人と同じときだけ確認を待たずに始める（違うと、確かめたあとで写し直して開き直すことになるので、今までどおり確かめる）
 */
const LOGIN_MARK = 'kk-login';
function markLogin(uid) {
  try {
    if (uid) localStorage.setItem(LOGIN_MARK, uid);
    else localStorage.removeItem(LOGIN_MARK);
  } catch {
    // 覚えておけなければ、毎回確かめるだけ
  }
}
function markedLogin() {
  try {
    return localStorage.getItem(LOGIN_MARK);
  } catch {
    return null;
  }
}

/** ログインの確認を待たずに始められるなら、その人・利用登録・鍵を返す */
function quickPlan() {
  const h = homeLogin();
  if (!h || markedLogin() !== h.uid) return null;
  const saved = readJson(gateKey(h.uid));
  const member = (saved && saved.member) || readJson('anki-member:' + h.uid);
  if (!saved || !saved.key || !member) return null;
  return { uid: h.uid, email: h.email, member, key: saved.key };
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

/*
 * 開くまでを速くする（2026-12-28 尾田さん「全体的に重い」）：問題データ（暗号化した data/q.json）を、ログインの確認を待たずに読みはじめる。
 * 鍵で開くのは確認のあと（tryKey が1回だけ使う）。前回この端末で誰かがログインしていたときだけ（ログインの画面で余計に読まないように）
 */
let qPre = null;
function preQ() {
  if (!qPre) qPre = fetch(encUrl('data/q.json'), { cache: 'no-cache' }).catch(() => null);
}

/** 鍵で問題の一覧を復号できるか確かめる。できたら、その読み込みの結果を返す（本体の最初の読み込みに使い回す） */
async function tryKey(b64) {
  const key = await importKey(b64);
  let res;
  try {
    const pre = qPre;
    qPre = null;
    res = (pre && (await pre)) || (await fetch(encUrl('data/q.json'), { cache: 'no-cache' }));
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

/*
 * 勉強ホームの「今日やること」に渡すまとめ（src/home-sum.js。本人の希望・2026-12-11）。どれも users/{uid}/** の中。
 *   users/{uid}/kakomon_home/sum   … 次の回の候補と今日の進み（勉強ホームが読む。本人が読み書き、管理者は読むだけ）
 *   users/{uid}/digest/{合言葉}     … kyotsu: { day, at, md }。毎朝の Claude（ログインできない）が読む学習記録の要約（AIに渡す学習記録と同じ文章）。
 *     合言葉は勉強ホームの「Claudeの案の宛先」で作る users/{uid}/home/offer の code。まだなければ書かない。
 *     ログインなしで読めるのは、合言葉が合うときの1件の get だけ（暗記カードのリポジトリの firestore.rules の digest）。
 */
let offerCode; // undefined: まだ読んでいない、null: なかった
async function saveHome(uid, sum, md) {
  const at = Date.now();
  await setDoc(doc(db, 'users', uid, 'kakomon_home', 'sum'), { ...sum, at });
  if (!offerCode) {
    const s = await getDoc(doc(db, 'users', uid, 'home', 'offer'));
    const c = s.exists() ? s.data().code : null;
    offerCode = typeof c === 'string' && c.length >= 24 ? c : null;
  }
  if (offerCode) await setDoc(doc(db, 'users', uid, 'digest', offerCode), { kyotsu: { day: sum.day, at, md } }, { merge: true });
}

function begin(user, member, opened) {
  // 見るだけモード（src/spectate.js）：始めた管理者がログインしていて、管理者のときだけ。違えばやめて開き直す
  if (SPECTATE && (member.role !== 'admin' || user.uid !== SPECTATE.by)) {
    stopSpectate();
    location.reload();
    return;
  }
  // 記録を読む人（見るだけモードなら見る人。書き込みは src/firestore-guard.js が止める）
  const uid = SPECTATE ? SPECTATE.uid : user.uid;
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
    db: createDb(db, uid),
    // 見るだけモードでも変えない（この端末の保存はページの中だけの入れ物に替わっていて、はじめは空。src/spectate.js）
    lsPrefix: 'kk:' + user.uid + ':',
    // 見るだけモードでは、勉強ホームに渡すまとめを作らない
    saveHome: SPECTATE ? null : (sum, md) => saveHome(uid, sum, md),
    // 勉強ホームの今日のリスト users/{uid}/today/{学習日}。共通テストの項目はここからも足せる（src/today.js・src/today-store.js。本人の希望・2026-12-12）
    today: todayStore(db, uid),
  };
  document.getElementById('gate').hidden = true;
  document.getElementById('app').hidden = false;
  setupAccount({ user, member, keyDoc: KEY_DOC, spectate: SPECTATE });
  startApp(env);
  // 勉強ホームの管理者の一覧に名前が出るように（src/who.js）。見るだけモードでは書かない
  if (!SPECTATE) void saveWho(db, auth, user.uid, member);
  // 新しい版を公開したら、区切りのよいところで読み直す（src/update.js）
  watchUpdates({ current: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : '', settle: () => waitForPendingWrites(db) });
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

// 勉強ホームのログインで、ログインの確認を待たずに始める（上の anki-home の説明）。確かめ終わったら null
let quick = quickPlan();
let adopting = false; // 確かめている途中で、勉強ホームのログインを写した
function quickFail() {
  try {
    localStorage.removeItem(HOME_LOGIN);
  } catch {
    // 消せなくても、勉強ホームで確かめ直したときに書き直される
  }
  location.reload();
}

/** 確認を待たずに始めた人と、こちらのログインを突き合わせる */
function checkQuick(user) {
  const q = quick;
  if (user && user.uid === q.uid) {
    quick = null;
    // 写して合わせたとき（こちらのログインが消えていた・別の人だった。まれ）は、保存先（Firestore）が写す前の状態で
    // 記録を読みはじめていて端末保存に切り替わっているので、開き直す（次からはこちらにもログインが残っているので、写さずに始まる）
    if (adopting && started) {
      location.reload();
      return;
    }
    if (started) void recheckGate(user, q);
    return;
  }
  // こちらのログインが勉強ホームの人と違う：勉強ホームのログインを写す（写せたら、その人でもう一度ここに来る）
  if (adopting) return;
  adopting = true;
  adoptHomeLogin(true).then((uid) => {
    if (uid !== q.uid) quickFail();
    else if (quick && auth.currentUser && auth.currentUser.uid === q.uid) checkQuick(auth.currentUser);
  }, quickFail);
}

/** 確認を待たずに、覚えた鍵で問題データを開いて本体を動かす */
function startQuick(q) {
  showLoading('問題データを読み込んでいます…');
  tryKey(q.key).then(
    (opened) => {
      begin({ uid: q.uid, email: q.email }, q.member, opened);
      // ログインの確認が先に終わっていたら、利用登録と鍵を確かめ直す
      if (!quick && auth.currentUser && auth.currentUser.uid === q.uid) void recheckGate(auth.currentUser, q);
    },
    (e) => {
      // 鍵が合わない（暗号化し直した）：覚えた鍵を消して、今の鍵を読む今までの手順で開き直す
      if (/鍵/.test(e.message)) {
        saveGate(q.uid, null);
        location.reload();
        return;
      }
      // 問題データを読めない（電波がないなど）：やり直しのボタンを出す
      showError(e.message, () => startQuick(q));
    },
  );
}
showSpectateBar('../anki-cards/#/admin/progress');
if (quick || markedLogin()) preQ();
if (quick) startQuick(quick);

onAuthStateChanged(auth, (user) => {
  markLogin(user ? user.uid : null);
  if (quick) return checkQuick(user);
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
    adoptHomeLogin().then((uid) => uid || fallback(), fallback);
    return;
  }
  evaluate(user, gen);
});
