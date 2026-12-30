/*
  書き込み（手書き）を電波がないときも消さないための決まり（2026-12-29 尾田さんの了承。src/app.js の「書き込みの保存」から使う）。

  もとの不具合：保存先（Firestore）を読めないと「書き込みはない」とみなしていたので、電波がないときに
    ・答え合わせ済みの問の解き直し、通しをもう一度 … 前の書き込みをしまわずに消していた
    ・途中の問・途中の通しの続き               … 白紙に見えるところへ書いた分で、保存先の前の分を上書きしていた
    ・何問か続けて書く                         … 最初の1回の保存が終わらず、あとに書いた分がどこにも残らなかった
  そこで、書いた分はまずこの端末に控え（localStorage の ktx:ink:キー）を書き、保存先に書けたら控えを消す。

  控え { pages, upd, v, b, u } … v：入っている版 { 端末: その端末で最後に書いた時刻 }（保存先にもこの形で書く）。
    2つの書き込みのどちらが相手を含むか、別々に書いたものかを、これで見分ける（別々なら両方の線を残す）。
    b：もとにした保存先の版の upd（BASE_NONE＝保存先に書き込みがないか、まだ読めていない）。保存先に v がない（前の版で書いた）ときに使う。
    u：1 なら保存先をまだ読めていない（読んで joinInk で合わせるまで送らない）。
    b のない控えは、この決まりより前のもの・入りきらずこの端末だけに残したもの（今までどおり upd の新しいほうを使う）。
  解き直しの控え（ktx:inkh:キー）{ tag, pu, pages, upd } … 前の書き込みを「キー~tag」へしまい終わるまで、新しく書いた分をここに置く。
    pu：解き直しを始める前の記録の時刻（しまった先に、これより新しいものがあれば、もうしまってある）。
    pp：しまうページ（〔1〕〔2〕ごとに解いたとき。ないときは全部のページ。2026-12-30）。
    more：しまい終わる前に、別の〔 〕も解き直しを始めたときの分 [{ tag, pu, pp, add }]。順にしまう。add は、そのときまでに書いた分のうち、そこへしまう線。
*/
export const BASE_NONE = -1;

const sig = (s) => s.c + '|' + s.w + '|' + s.p.join(',');

/** 書き込み a に、b にだけある線を足す（どちらも消さない）。a・b は { ページ: [線, …] } */
export function mergeInk(a, b) {
  const o = {};
  for (const k of Object.keys(a || {})) o[k] = a[k].slice();
  for (const k of Object.keys(b || {})) {
    const have = new Set((o[k] || []).map(sig));
    const add = b[k].filter((s) => !have.has(sig(s)));
    if (add.length) o[k] = (o[k] || []).concat(add);
  }
  return o;
}

/** 書き込み a のうち、b にない線 */
export function minusInk(a, b) {
  const o = {};
  for (const k of Object.keys(a || {})) {
    const have = new Set(((b && b[k]) || []).map(sig));
    const rest = a[k].filter((s) => !have.has(sig(s)));
    if (rest.length) o[k] = rest;
  }
  return o;
}

/** 版 a に版 b の分がすべて入っているか */
export function hasVer(a, b) {
  return Object.keys(b || {}).every((d) => ((a && +a[d]) || 0) >= +b[d]);
}
/** 版 a・b の両方を入れた版 */
export function joinVer(a, b) {
  const o = { ...(a || {}) };
  for (const d of Object.keys(b || {})) o[d] = Math.max(+o[d] || 0, +b[d] || 0);
  return o;
}

/**
 * この端末の控え L と保存先の書き込み R（どちらも { pages, upd, v }。なければ null）から、いまの書き込みを決める。
 * 返り値 { pages, upd, v, mine }。mine：保存先にまだない分が入っている（保存先へ送る）。どちらもなければ null。
 * 別々に書いたもの（この端末が読んでいない書き込みが保存先にある）なら、両方の線を残す
 */
export function joinInk(L, R) {
  if (!L && !R) return null;
  const lu = (L && +L.upd) || 0, ru = (R && +R.upd) || 0;
  const v = joinVer(R && R.v, L && L.v);
  const useR = () => ({ pages: R.pages, upd: ru, v, mine: false });
  const useL = () => ({ pages: L.pages, upd: lu, v, mine: true });
  if (!L) return useR();
  if (!R) return useL();
  if (L.b == null) return ru >= lu ? useR() : useL();
  if (R.v && L.v ? hasVer(R.v, L.v) : ru === lu) return useR();
  if (R.v && L.v ? hasVer(L.v, R.v) : ru <= +L.b) return useL();
  return { pages: mergeInk(R.pages, L.pages), upd: Math.max(lu, ru), v, mine: true };
}

/*
  〔1〕〔2〕ごとに解く（2026-12-30。src/parts.js）。大問の書き込みは〔 〕に分けても同じキー（b-回-大問）に入れたまま、
  〔 〕を解き直すときは、その〔 〕のページの書き込みだけをしまう。pp はページの一覧（null は大問の全部のページ）。
*/
const inPP = (pp) => {
  const s = new Set((pp || []).map(String));
  return (k) => s.has(String(k));
};
/** 書き込みのうち、ページ pp の分（pp が null なら全部） */
export function pickInk(pages, pp) {
  if (pp == null) return mergeInk(pages, {});
  const has = inPP(pp), o = {};
  for (const k of Object.keys(pages || {})) if (has(k)) o[k] = pages[k].slice();
  return o;
}
/** 書き込みのうち、ページ pp 以外の分（pp が null なら空） */
export function omitInk(pages, pp) {
  if (pp == null) return {};
  const has = inPP(pp), o = {};
  for (const k of Object.keys(pages || {})) if (!has(k)) o[k] = pages[k].slice();
  return o;
}
/** ページの一覧 pps（null は全部）を合わせたもの */
export function joinPP(pps) {
  if (pps.some((p) => p == null)) return null;
  return Array.from(new Set(pps.flat().map(Number))).sort((a, b) => a - b);
}
/** ページ pp が、ページの一覧 pps（null は全部）のどれかにすべて入っているか */
export function coverPP(pps, pp) {
  const all = joinPP(pps);
  if (all == null) return true;
  if (pp == null) return false;
  const has = inPP(all);
  return pp.every(has);
}
/** ページ pp（null なら all）から、ページの一覧 pps に入っているページを除いたもの */
export function restPP(pps, pp, all) {
  const has = inPP(joinPP(pps) || []);
  return (pp == null ? all : pp).map(Number).filter((p) => !has(p));
}
