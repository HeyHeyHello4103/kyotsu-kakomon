/*
  firebase/firestore の代わり（vite.config.js の alias で、このサイトのすべての import 'firebase/firestore' がここに来る）。
  中身は firebase/firestore のまま（@firebase/firestore をそのまま出す）で、書き込みの関数だけを包む。
  勉強ホーム（anki-cards）の src/lib/firestoreGuard.ts と同じ作り。

  見るだけモード（src/spectate.js。管理者が利用者の画面を見る）のときは、書き込みを何もせずに終わらせる
  （本人の希望・2026-12-14「みている時でも利用者の操作には一切影響及ぼさないように」）。
    setDoc・updateDoc・deleteDoc … 何もせずに終わる
    addDoc                      … 何もせずに、新しい id の場所を返す（送らない）
    writeBatch                  … set・update・delete をためず、commit は何もせずに終わる
    runTransaction              … 読むのはふつうに読み、書くのは何もしない
  失敗にしない（失敗にすると、本体が「この端末に保存する」に切り替えたり、送り直したりするため）。
  ふだん（見るだけモードでないとき）は、元の関数をそのまま呼ぶ。
*/
import * as fs from '@firebase/firestore';
import { spectating } from './spectate.js';

export * from '@firebase/firestore';

const done = () => Promise.resolve();

export const setDoc = (...a) => (spectating() ? done() : fs.setDoc(...a));
export const updateDoc = (...a) => (spectating() ? done() : fs.updateDoc(...a));
export const deleteDoc = (...a) => (spectating() ? done() : fs.deleteDoc(...a));
export const addDoc = (ref, data) => (spectating() ? Promise.resolve(fs.doc(ref)) : fs.addDoc(ref, data));

export function writeBatch(firestore) {
  if (!spectating()) return fs.writeBatch(firestore);
  const b = { set: () => b, update: () => b, delete: () => b, commit: done };
  return b;
}

export function runTransaction(firestore, update, options) {
  if (!spectating()) return fs.runTransaction(firestore, update, options);
  const tx = { get: (ref) => fs.getDoc(ref), set: () => tx, update: () => tx, delete: () => tx };
  return Promise.resolve().then(() => update(tx));
}
