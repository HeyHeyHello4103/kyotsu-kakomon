// 招待コード：持っている人は、自分を利用者として名簿に登録できる。
// Firestore の invites/{コード}（管理者だけが読み書き）にあるコードだけが通る。確かめるのは Firestore のルール
// （暗記カードの firestore.rules。members の create）。
import { collection, deleteDoc, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';

export const CODE_RE = /^[a-z0-9-]{6,40}$/;

/** 入力されたコードをそろえる（全角→半角、大文字→小文字、空白を除く） */
export function normalizeCode(s) {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s　]+/g, '')
    .replace(/[ー－―‐]/g, '-');
}

/** 読み間違えにくい文字だけで作る（0/o、1/l/i を使わない）。例：k7m4-x9pa-3rtw */
export function randomCode() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint32Array(12));
  const s = Array.from(r, (n) => chars[n % chars.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

/** 名簿に出す名前のはじめの値：Google の名前か、メールアドレスの @ の前 */
export function defaultName(user) {
  return String(user.displayName || (user.email || '').split('@')[0] || '').slice(0, 40);
}

/** 招待コードで自分を登録する。コードが違えば Firestore が断る（permission-denied） */
export async function joinWithCode(db, user, code, name) {
  const email = (user.email || '').toLowerCase();
  await setDoc(doc(db, 'members', email), {
    role: 'member',
    name: String(name || '').trim().slice(0, 40) || defaultName(user),
    addedAt: Date.now(),
    invite: code,
  });
}

// ---------- 管理者 ----------

export async function listInvites(db) {
  const [inv, mem] = await Promise.all([getDocs(collection(db, 'invites')), getDocs(collection(db, 'members'))]);
  const used = {};
  mem.docs.forEach((d) => {
    const c = d.data().invite;
    if (c) used[c] = (used[c] || 0) + 1;
  });
  return inv.docs
    .map((d) => ({ code: d.id, note: d.data().note || '', at: d.data().at?.toMillis?.() || 0, used: used[d.id] || 0 }))
    .sort((a, b) => b.at - a.at);
}

export async function createInvite(db, code, note, by) {
  if (!CODE_RE.test(code)) throw new Error('コードは半角の英小文字・数字・ハイフンで6〜40文字にしてください');
  await setDoc(doc(db, 'invites', code), { note: String(note || '').slice(0, 60), by, at: serverTimestamp() });
}

export function stopInvite(db, code) {
  return deleteDoc(doc(db, 'invites', code));
}
