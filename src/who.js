// 管理者の一覧（勉強ホームの 管理 → 学習状況）で、だれの記録かわかるように、
// users/{uid} にメールアドレスと名前を書く（本人の希望・2026-12-12「共通テスト演習のみの人も名前を出して」）。
// 勉強ホームがログインしたときに書くもの（anki-cards の src/lib/seen.ts）と同じ形 { email, name }。merge なのでほかの値は消さない。
// 書けるのは本人だけ（firestore.rules の users/{uid}）。この端末で前と同じ値を書いたら書かない。失敗しても画面は止めない。
import { doc, setDoc } from 'firebase/firestore';

/** 書く値。名前は名簿の名前、なければログインの表示名、なければメールの @ の前 */
export function whoFields(authUser, member) {
  const email = String((authUser && authUser.email) || '').toLowerCase();
  const fromMember = member && typeof member.name === 'string' ? member.name.trim() : '';
  const fallback = String((authUser && authUser.displayName) || email.split('@')[0] || '');
  return { email, name: (fromMember || fallback).slice(0, 40) };
}

const whoKey = (uid) => 'kk-who:' + uid;

/** ログインの確認が終わってから、本人なら書く（確認を待たずに始めたときも後で書ける） */
export function saveWho(db, auth, uid, member) {
  const ready = typeof auth.authStateReady === 'function' ? auth.authStateReady() : Promise.resolve();
  return ready
    .then(() => {
      const u = auth.currentUser;
      if (!u || u.uid !== uid) return;
      const f = whoFields(u, member);
      if (!f.email) return;
      const sig = JSON.stringify(f);
      try {
        if (localStorage.getItem(whoKey(uid)) === sig) return;
      } catch {
        // 覚えられなければ毎回書く
      }
      return setDoc(doc(db, 'users', uid), f, { merge: true }).then(() => {
        try {
          localStorage.setItem(whoKey(uid), sig);
        } catch {
          // 次も書くだけ
        }
      });
    })
    .catch(() => {});
}
