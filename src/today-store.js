/*
  勉強ホームの今日のリスト users/{uid}/today/{学習日} を読む・書く（src/today.js。本人の希望・2026-12-12）。
  書くときは、読んだその時の中身に変更を当てて書く（トランザクション）。勉強ホームが同時に書いても、相手の変更を消さない。
  変えるのは src/today.js が返す欄（items と、外すときの meta）と at だけ。ほかの欄はそのまま。
  その日のリストがなければ、勉強ホームの空の日と同じ形で作る（newTodayDoc。案を決めたときの meta・off もその上に）。
  毎朝の Claude の案（users/{uid}/inbox/{合言葉}。合言葉は users/{uid}/home/offer の code）は読むだけ（watchOffer。2026-12-13）。
  共通テスト専用の毎朝の案（users/{uid}/kyoffer/today。サーバーが書く）も読むだけ（watchKyOffer。2026-12-13）。
*/
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { newTodayDoc } from './today.js';

export function todayStore(db, uid) {
  const ref = (day) => doc(db, 'users', uid, 'today', day);
  return {
    watch: (day, cb) =>
      onSnapshot(
        ref(day),
        (s) => cb(s.exists() ? s.data() : null),
        () => cb(null),
      ),
    /** 今日の案。合言葉が変わればその場所を見直す。cb(raw|null) */
    watchOffer: (cb) => {
      let offBox = null;
      let code = '';
      const offCode = onSnapshot(
        doc(db, 'users', uid, 'home', 'offer'),
        (s) => {
          const c = s.exists() ? s.data().code : null;
          const next = typeof c === 'string' && c.length >= 24 ? c : '';
          if (next === code) return;
          code = next;
          if (offBox) offBox();
          offBox = null;
          if (!code) return cb(null);
          offBox = onSnapshot(
            doc(db, 'users', uid, 'inbox', code),
            (b) => cb(b.exists() ? b.data() : null),
            () => cb(null),
          );
        },
        () => cb(null),
      );
      return () => {
        offCode();
        if (offBox) offBox();
      };
    },
    /** 共通テスト専用の今日の案。cb(raw|null) */
    watchKyOffer: (cb) =>
      onSnapshot(
        doc(db, 'users', uid, 'kyoffer', 'today'),
        (s) => cb(s.exists() ? s.data() : null),
        () => cb(null),
      ),
    /** change(raw) が返す欄を書く。null なら書かない。書いたら true */
    change: (day, change) =>
      runTransaction(db, async (tx) => {
        const s = await tx.get(ref(day));
        const raw = s.exists() ? s.data() : null;
        const patch = change(raw);
        if (!patch) return false;
        const at = Date.now();
        if (!raw) tx.set(ref(day), { ...newTodayDoc(patch.items || [], at), ...patch, at });
        else tx.update(ref(day), { ...patch, at });
        return true;
      }),
  };
}
