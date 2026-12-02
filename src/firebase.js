import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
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
const app = initializeApp(
  useEmulator ? { apiKey: 'demo-key', projectId: 'demo-anki', authDomain: '127.0.0.1' } : firebaseConfig,
  'kakomon',
);

export const auth = getAuth(app);
// 端末にも保存しておき、電波が切れても続けられるようにする（つながったら送られる）
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
