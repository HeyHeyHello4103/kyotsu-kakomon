// 訂正の報告の中身（画面や Firebase を使わない部分。tests/teisei.test.js で確かめる）。くわしくは src/teisei.js と docs/TEISEI.md
export const COL = 'kakomon_teisei';
export const MAXTEXT = 1000;
/** どこが違うか（id は保存する値。firestore.rules の決まりと同じ並び） */
export const KINDS = [
  ['ans', '正解・配点'],
  ['kk', '判断の根拠（解説）'],
  ['img', '問題の画像・ページ'],
  ['tag', '単元（分野）'],
  ['rev', '類題'],
  ['other', 'その他'],
];
export const KIND_NAME = Object.fromEntries(KINDS);

/**
 * 送る中身を作る。ctx は src/app.js の tsCtx()（開いている回・大問・設問・ページ）、f はフォームの値。
 * 足りない・長すぎるときは Error（画面にそのまま出す文）
 */
export function makeReport(ctx, f) {
  const text = String(f.text || '').trim();
  if (!text) throw new Error('どこがどう違うかを書いてください');
  if (text.length > MAXTEXT) throw new Error(`${MAXTEXT}字までにしてください（今 ${text.length}字）`);
  if (!KIND_NAME[f.kind]) throw new Error('「どこが違うか」を選んでください');
  const q = f.qid ? ctx.qs.find((x) => x.id === f.qid) : null;
  if (f.qid && !q) throw new Error('設問を選び直してください');
  const d = q ? q.d : ctx.d || 0;
  return {
    eid: String(ctx.eid).slice(0, 20),
    exam: String(ctx.exam).slice(0, 80),
    subj: String(ctx.subj).slice(0, 12),
    d,
    qid: q ? q.id : '',
    ref: (q ? q.ref : `${ctx.exam}${d ? `　第${d}問` : ''}`).slice(0, 120),
    kind: f.kind,
    text,
    pg: Number.isInteger(ctx.pg) ? ctx.pg : -1,
    st: 'new',
  };
}

export function when(r) {
  const t = r.at && typeof r.at.toDate === 'function' ? r.at.toDate() : r.at instanceof Date ? r.at : null;
  if (!t) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
}

/** AI に渡す文（届いた訂正の一覧）。list は { id, ...報告 } */
export function formatForAI(list) {
  if (!list.length) return '未処理の訂正はありません。';
  const lines = [`共通テスト過去問演習に届いた訂正 ${list.length}件（docs/TEISEI.md の手順で反映してください）`, ''];
  list.forEach((r) => {
    const where = [`回 ${r.eid}`, r.d ? `第${r.d}問` : '', r.qid ? `設問 ${r.qid}` : '', r.pg >= 0 ? `ページ ${r.pg}` : '']
      .filter(Boolean)
      .join('・');
    lines.push(`- [${r.id}] ${r.ref}（${where}）／${KIND_NAME[r.kind] || r.kind}${r.at ? `／${when(r)}` : ''}`);
    String(r.text)
      .split('\n')
      .forEach((t) => lines.push(`    ${t}`));
  });
  return lines.join('\n');
}


/**
 * 反映した報告を自動で済みにする（docs/TEISEI.md「済みの印は自動」）。
 * items：届いた報告、done：public/teisei-done.json の id（AI が反映したもの）、seen：この端末で前に自動で済みにした id。
 * 未処理で done にあり、まだ自動で済みにしていないものの id を返す（管理者が手で「未処理に戻す」を押したものは、二度と自動では済みにしない）
 */
export function autoDoneIds(items, done, seen = []) {
  const d = new Set(done);
  const s = new Set(seen);
  return items.filter((r) => r.st !== 'done' && d.has(r.id) && !s.has(r.id)).map((r) => r.id);
}

/** docs/TEISEI.md の「反映の記録」の表から id を取り出す（テストで public/teisei-done.json と食い違わないか確かめる） */
export function logIds(md) {
  const log = String(md).split('## 反映の記録')[1] || '';
  return log
    .split('\n')
    .map((l) => l.split('|').map((c) => c.trim()))
    .filter((c) => c.length > 3 && /^[A-Za-z0-9]{10,40}$/.test(c[2]))
    .map((c) => c[2]);
}
