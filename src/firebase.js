import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, updateCurrentUser } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig.js';

const useEmulator = import.meta.env.VITE_USE_EMULATOR === '1';

// 暗記カードと同じドメイン（github.io）で動くので、アプリの名前を分けて
// ログイン状態と端末の保存（IndexedDB）が暗記カードと混ざらないようにする
const config = useEmulator ? { apiKey: 'demo-key', projectId: 'demo-anki', authDomain: '127.0.0.1' } : firebaseConfig;
const app = initializeApp(config, 'kakomon');

export const auth = getAuth(app);
// 端末にも保存しておき、電波が切れても続けられるようにする（つながったら送られる）
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

/**
 * 勉強ホーム（暗記カードのサイト。既定の名前のアプリ）でログインしていれば、そのログインをこちらにも写す。
 * こちらでまだ誰もログインしていないときだけ使う。写したあとは、こちらのログイン状態として別に保存される。
 * Firestore は使わず、ログイン状態を読むだけなので、端末の保存（IndexedDB）は混ざらない。
 * 写せたら true（このあと onAuthStateChanged がその人で呼ばれる）
 */
export async function adoptHomeLogin() {
  if (auth.currentUser) return false;
  const home = getAuth(initializeApp(config));
  if (useEmulator) connectAuthEmulator(home, 'http://127.0.0.1:9099', { disableWarnings: true });
  await home.authStateReady();
  if (!home.currentUser) return false;
  await updateCurrentUser(auth, home.currentUser);
  return true;
}
