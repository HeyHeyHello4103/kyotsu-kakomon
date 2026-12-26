// 入口の画面：ログイン・メールの確認・利用登録の確認・鍵の登録
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth, signOutAll } from './firebase.js';

const MESSAGES = {
  'auth/invalid-credential': 'メールアドレスかパスワードが違います',
  'auth/wrong-password': 'メールアドレスかパスワードが違います',
  'auth/user-not-found': 'メールアドレスかパスワードが違います',
  'auth/invalid-email': 'メールアドレスの形式が正しくありません',
  'auth/email-already-in-use': 'このメールアドレスは登録済みです。「ログイン」から入ってください',
  'auth/weak-password': 'パスワードは8文字以上にしてください',
  'auth/missing-password': 'パスワードを入力してください',
  'auth/too-many-requests': '試行回数が多すぎます。しばらく待ってからもう一度お試しください',
  'auth/network-request-failed': 'インターネットに接続できません',
  'auth/popup-blocked': 'ポップアップがブロックされました。ブラウザの設定でこのサイトのポップアップを許可してください',
  'auth/unauthorized-domain':
    'このサイトのドメインがFirebaseで許可されていません（管理者の方へ：Authentication →「設定」→「承認済みドメイン」に追加してください）',
  'auth/operation-not-allowed': 'このログイン方法が有効になっていません（管理者の方へ：Authentication →「ログイン方法」で有効にしてください）',
};

export function authMessage(e) {
  const code = (e && e.code) || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null;
  return MESSAGES[code] || `ログインできませんでした（${code || (e && e.message) || ''}）`;
}

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const continueUrl = () => location.href.split('#')[0];
const body = () => document.getElementById('gBody');

function msg(text, kind = 'ng') {
  const el = document.getElementById('gMsg');
  if (!el) return;
  el.className = 'gmsg ' + kind;
  el.textContent = text || '';
  el.hidden = !text;
}

async function busy(btns, fn) {
  btns.forEach((b) => (b.disabled = true));
  try {
    await fn();
  } finally {
    btns.forEach((b) => (b.disabled = false));
  }
}

const GOOGLE_ICON =
  '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

export function showLoading(text = '読み込んでいます…') {
  body().innerHTML = `<p class="note gcenter">${esc(text)}</p>`;
}

export function showLogin() {
  let mode = 'in';
  body().innerHTML = `
    <p class="note">登録した人だけが使えます。</p>
    <button type="button" class="btn block" id="gGoogle">${GOOGLE_ICON}<span>Googleでログイン</span></button>
    <div class="gor">またはメールアドレスで</div>
    <div class="seg gseg" role="group" aria-label="ログインか新規登録か">
      <button type="button" data-m="in" aria-pressed="true">ログイン</button>
      <button type="button" data-m="up" aria-pressed="false">はじめて使う</button>
    </div>
    <form id="gForm" class="gform" novalidate>
      <label>メールアドレス<input type="email" id="gEmail" autocomplete="email" required></label>
      <label><span id="gPwL">パスワード</span><input type="password" id="gPw" autocomplete="current-password" required></label>
      <button type="submit" class="btn primary block" id="gSubmit">ログイン</button>
    </form>
    <button type="button" class="lnk gcenter" id="gReset">パスワードを忘れた場合</button>
    <p class="gmsg" id="gMsg" role="alert" hidden></p>`;
  const $ = (id) => document.getElementById(id);
  const all = () => [...body().querySelectorAll('button')];
  const setMode = (m) => {
    mode = m;
    body().querySelectorAll('.gseg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    $('gSubmit').textContent = m === 'in' ? 'ログイン' : '登録して確認メールを受け取る';
    $('gPwL').textContent = m === 'in' ? 'パスワード' : 'パスワード（8文字以上）';
    $('gPw').autocomplete = m === 'in' ? 'current-password' : 'new-password';
    $('gReset').hidden = m !== 'in';
    msg('');
  };
  body().querySelector('.gseg').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setMode(b.dataset.m);
  });
  $('gGoogle').addEventListener('click', () =>
    busy(all(), async () => {
      msg('');
      try {
        await signInWithPopup(auth, new GoogleAuthProvider());
      } catch (e) {
        const t = authMessage(e);
        if (t) msg(t);
      }
    }),
  );
  $('gForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = $('gEmail').value.trim();
    const pw = $('gPw').value;
    if (!email) return msg('メールアドレスを入力してください');
    if (mode === 'up' && pw.length < 8) return msg('パスワードは8文字以上にしてください');
    busy(all(), async () => {
      msg('');
      try {
        if (mode === 'in') await signInWithEmailAndPassword(auth, email, pw);
        else {
          const cred = await createUserWithEmailAndPassword(auth, email, pw);
          await sendEmailVerification(cred.user, { url: continueUrl() });
        }
      } catch (err) {
        const t = authMessage(err);
        if (t) msg(t);
      }
    });
  });
  $('gReset').addEventListener('click', () => {
    const email = $('gEmail').value.trim();
    if (!email) return msg('パスワードを再設定するメールアドレスを入力してください');
    busy(all(), async () => {
      try {
        await sendPasswordResetEmail(auth, email, { url: continueUrl() });
        msg('パスワード再設定のメールを送りました。届かない場合は迷惑メールフォルダも確認してください', 'ok');
      } catch (err) {
        msg(authMessage(err) || '');
      }
    });
  });
}

export function showVerify(user, recheck) {
  body().innerHTML = `
    <h2>メールアドレスの確認</h2>
    <p><b>${esc(user.email)}</b> に確認メールを送りました。メール内のリンクを開いてから、下のボタンを押してください。</p>
    <p class="note">届かない場合は迷惑メールフォルダも確認してください。</p>
    <button type="button" class="btn primary block" id="gCheck">確認しました</button>
    <div class="acts"><button type="button" class="btn small" id="gResend">確認メールを再送</button><span class="sp"></span><button type="button" class="btn small" id="gOut">ログアウト</button></div>
    <p class="gmsg" id="gMsg" role="alert" hidden></p>`;
  const $ = (id) => document.getElementById(id);
  $('gCheck').addEventListener('click', () =>
    busy([$('gCheck')], async () => {
      const ok = await recheck();
      if (!ok) msg('まだ確認が済んでいないようです。メール内のリンクを開いてから、もう一度押してください', 'warn');
    }),
  );
  $('gResend').addEventListener('click', async () => {
    try {
      await sendEmailVerification(user, { url: continueUrl() });
      msg('確認メールを再送しました', 'ok');
    } catch (e) {
      msg(authMessage(e) || '');
    }
  });
  $('gOut').addEventListener('click', () => signOutAll());
}

/** 名簿にまだいない人。招待コードがあればここで自分を登録できる（join）。なければ管理者に頼む */
export function showNotMember(user, recheck, join, name0) {
  body().innerHTML = `
    <h2>利用登録が必要です</h2>
    <p><b>${esc(user.email)}</b> はまだ利用者として登録されていません。</p>
    <form id="gInvF" class="gform">
      <label>招待コード<input type="text" id="gInv" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="例：k7m4-x9pa-3rtw" required></label>
      <label>名前（管理者の一覧に出ます）<input type="text" id="gName" maxlength="40" autocomplete="name" value="${esc(name0)}"></label>
      <button type="submit" class="btn primary block" id="gInvB">招待コードで登録する</button>
    </form>
    <p class="gmsg" id="gMsg" role="alert" hidden></p>
    <p class="note">招待コードがない場合は、管理者にこのメールアドレスを伝えて登録してもらい、「登録されたので再確認」を押してください。</p>
    <div class="acts"><button type="button" class="btn small" id="gRe">登録されたので再確認</button><span class="sp"></span><button type="button" class="btn small" id="gOut">別のアカウントでログイン</button></div>`;
  document.getElementById('gRe').addEventListener('click', () => recheck());
  document.getElementById('gOut').addEventListener('click', () => signOutAll());
  document.getElementById('gInvF').addEventListener('submit', (e) => {
    e.preventDefault();
    busy([document.getElementById('gInvB')], async () => {
      msg('');
      try {
        await join(document.getElementById('gInv').value, document.getElementById('gName').value);
      } catch (err) {
        msg(err.message || String(err));
      }
    });
  });
}

export function showError(text, retry) {
  body().innerHTML = `
    <h2>開けませんでした</h2>
    <p class="gmsg ng">${esc(text)}</p>
    <div class="acts"><button type="button" class="btn primary" id="gRe">もう一度</button><span class="sp"></span><button type="button" class="btn small" id="gOut">ログアウト</button></div>`;
  document.getElementById('gRe').addEventListener('click', () => retry());
  document.getElementById('gOut').addEventListener('click', () => signOutAll());
}

/** 問題データの鍵がまだ登録されていないとき。管理者は鍵を入れる、利用者は待つ */
export function showNeedKey(isAdmin, save) {
  if (!isAdmin) {
    body().innerHTML = `
      <h2>準備中です</h2>
      <p>問題データの準備がまだ終わっていません。管理者が準備を終えたら使えるようになります。</p>
      <div class="acts"><button type="button" class="btn primary" id="gRe">もう一度確かめる</button><span class="sp"></span><button type="button" class="btn small" id="gOut">ログアウト</button></div>`;
    document.getElementById('gRe').addEventListener('click', () => location.reload());
    document.getElementById('gOut').addEventListener('click', () => signOutAll());
    return;
  }
  body().innerHTML = `
    <h2>問題データの鍵を登録してください</h2>
    <p class="note">問題冊子の画像と問題データは暗号化して置いてあります。開くための鍵（44文字）を入れてください。登録した鍵は、利用者として登録した人だけが読めます。最初の1回だけ必要です。</p>
    <form id="gKeyF" class="gform">
      <label>鍵<input type="text" id="gKey" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" required></label>
      <button type="submit" class="btn primary block" id="gKeyB">確かめて登録する</button>
    </form>
    <p class="gmsg" id="gMsg" role="alert" hidden></p>
    <div class="acts"><span class="sp"></span><button type="button" class="btn small" id="gOut">ログアウト</button></div>`;
  document.getElementById('gOut').addEventListener('click', () => signOutAll());
  document.getElementById('gKeyF').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = document.getElementById('gKey').value.replace(/\s+/g, '');
    if (!v) return msg('鍵を入れてください');
    busy([document.getElementById('gKeyB')], async () => {
      msg('');
      try {
        await save(v);
      } catch (err) {
        msg(err.message || String(err));
      }
    });
  });
}
