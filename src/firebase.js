import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signOut, updateCurrentUser } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig.js';
import { firestoreNet } from './firestore-net.js';

const useEmulator = import.meta.env.VITE_USE_EMULATOR === '1';

// 暗記カードと同じドメイン（github.io）で動くので、アプリの名前を分けて
// ログイン状態と端末の保存（IndexedDB）が暗記カードと混ざらないようにする
const config = useEmulator ? { apiKey: 'demo-key', projectId: 'demo-anki', authDomain: '127.0.0.1' } : firebaseConfig;
const app = initializeApp(config, 'kakomon');

export const auth = getAuth(app);
// 端末にも保存しておき、電波が切れても続けられるようにする（つながったら送られる）
// Safari のときだけ通信の方式を変える（src/firestore-net.js）
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ...firestoreNet(),
});
if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

/** 勉強ホーム（暗記カードのサイト。既定の名前のアプリ）のログイン。Firestore は使わず、ログイン状態を読むだけ */
let homeAuth = null;
function home() {
  if (!homeAuth) {
    homeAuth = getAuth(initializeApp(config));
    if (useEmulator) connectAuthEmulator(homeAuth, 'http://127.0.0.1:9099', { disableWarnings: true });
  }
  return homeAuth;
}

/**
 * 勉強ホームでログインしていれば、そのログインをこちらにも写す。
 * ふだんはこちらでまだ誰もログインしていないときだけ写す。force のときは、こちらが別の人でも勉強ホームの人に替える。
 * 写したあとは、こちらのログイン状態として別に保存される。端末の保存（IndexedDB）は混ざらない。
 * 勉強ホームの人の uid を返す（このあと onAuthStateChanged がその人で呼ばれる）。勉強ホームでログインしていなければ null
 */
export async function adoptHomeLogin(force = false) {
  if (auth.currentUser && !force) return null;
  const h = home();
  await h.authStateReady();
  const u = h.currentUser;
  if (!u) return null;
  if (!auth.currentUser || auth.currentUser.uid !== u.uid) await updateCurrentUser(auth, u);
  return u.uid;
}

/**
 * ログアウト。勉強ホームからもログアウトし、勉強ホームで確かめたログイン（anki-home。src/main.js の説明）も消す。
 * ログインは勉強ホームのものを写して使うので、こちらだけログアウトしても、開き直すとまた写されてしまうため
 */
export async function signOutAll() {
  try {
    localStorage.removeItem('anki-home');
    localStorage.removeItem('kk-login'); // こちらのログインが最後に誰だったか（src/main.js）
  } catch {
    // 消せなくても、勉強ホームのログアウトで消える
  }
  try {
    const h = home();
    await h.authStateReady();
    if (h.currentUser) await signOut(h);
  } catch {
    // 勉強ホームのログアウトに失敗しても、こちらはログアウトする
  }
  await signOut(auth);
}
