/*
  採点。点・色分け・選択問題の数え方は、全部ここだけで計算する
  （2026-12-29 尾田さん「関数にして正確なやつ一個に」。通し・設問別・大問別・復習・AIに渡す文が、どれもここを使う。写しを作らない）。

  データの形（data/q.json の回 e）：
    rows   … 解答番号ごとの正解。{ k 解答番号, d 大問, a 正解（"1|2" は2つ正解）, p 点, alt? { 記号: 部分点 }, req? [解答番号, 記号] }
    groups … いくつかの解答番号をまとめて採点する組。{ k [解答番号…], p 点, ほかに下の決まり }（組に入った行の p は使わない。set だけは使う）
      set   順不同で、当たった数だけ点（点は行の p）
      order 順不同で、全部当たったら p 点
      one   1つだけ当たったときの点
      alts  ほかの組合せの点 [{ v [記号…], p, if? [解答番号, 記号] }]
      req   この解答番号が全部正解のときだけ点（数学の「＊」の注）
    どれも付いていない組は「全部正解で p 点」。
  P はマーク（解答番号 → 記号）。

  問ごとに点を出すとき（scoreOf）も、P には同じ大問のほかの問のマークも入れて渡す。req と if は、ほかの問のマークを見ないと決まらない。
  その問のマークだけで採点していたため、数学の大問別で全部正解しても満点にならない大問が5つあった（2026-12-29 に直した）。
*/

/* 採点の単位 { t, keys, d, max, need, free, one, alts, r?, g? }。行も組も同じ形にそろえてから採点する。
     t     "set" 当たった数だけ点／"g"・"r" 全部当たったら max 点（"r" は組に入っていない行）
     need  点が付く条件 [[解答番号, 記号]…]。記号がなければ、その解答番号が正解であること
     free  順不同か */
function unit(t, keys, d, max, o) {
  return { t, keys, d, max, need: [], free: false, one: 0, alts: [], ...o };
}
const ofRow = (r) =>
  unit("r", [r.k], r.d, r.p, { r, need: r.req ? [r.req] : [], alts: Object.keys(r.alt || {}).map((v) => ({ v: [v], p: r.alt[v] })) });
const ofGroup = (g, R) =>
  g.set
    ? unit("set", g.k, R[g.k[0]].d, g.k.reduce((s, k) => s + R[k].p, 0), { g, free: true })
    : unit("g", g.k, R[g.k[0]].d, g.p, { g, free: !!g.order, one: g.one || 0, alts: g.alts || [], need: (g.req || []).filter((k) => typeof k === "string").map((k) => [k]) });

const CACHE = new WeakMap();
/** 回 e の採点の単位の一覧 list と、解答番号 → 正解の行 R（回ごとに1回だけ作る） */
export function itemsOf(e) {
  let I = CACHE.get(e);
  if (!I) {
    const R = Object.fromEntries(e.rows.map((r) => [r.k, r])), gs = e.groups || [], inG = new Set(gs.flatMap((g) => g.k));
    I = { R, list: gs.map((g) => ofGroup(g, R)).concat(e.rows.filter((r) => !inG.has(r.k)).map(ofRow)) };
    CACHE.set(e, I);
  }
  return I;
}

/** マーク v が正解 a（"1|2" のように2つあることもある）に当たるか */
export function okv(a, v) {
  return v != null && String(a).split("|").indexOf(String(v)) >= 0;
}

/* 単位の解答番号ごとに、マークが当たった正解の行（当たらなければ null）。順不同なら、1つの正解に当たるのは1つだけ（同じ番号を2つマークしても1つ） */
function hits({ keys, free }, R, P) {
  if (!free) return keys.map((k) => (okv(R[k].a, P[k]) ? R[k] : null));
  const rest = keys.map((k) => R[k]);
  return keys.map((k) => {
    const i = rest.findIndex((r) => okv(r.a, P[k]));
    return i < 0 ? null : rest.splice(i, 1)[0];
  });
}

/* 単位1つを採点する。got は点、st は解答番号ごとの見た目（"o" 緑＝正解・"p" 黄＝合っているが点が足りない、または部分点の組合せ・"x" 赤＝違う） */
function judge(it, R, P) {
  const hit = hits(it, R, P), n = hit.filter(Boolean).length, all = n === it.keys.length;
  const met = it.need.every(([k, v]) => (v == null ? okv(R[k].a, P[k]) : P[k] === v));
  if (it.t === "set") return { got: met ? hit.reduce((s, r) => s + (r ? r.p : 0), 0) : 0, st: hit.map((r) => (r ? (met ? "o" : "p") : "x")) };
  const fit = it.alts.filter((a) => (!a.if || P[a.if[0]] === a.if[1]) && a.v.every((v, i) => P[it.keys[i]] === v)); /* 当てはまる、ほかの組合せ */
  const alt = met ? Math.max(0, ...fit.map((a) => a.p)) : 0;
  const got = !met ? 0 : all ? it.max : alt || (n === 1 ? it.one : 0);
  const full = met && (all || (alt > 0 && alt === it.max));
  return { got, st: hit.map((r) => (full ? "o" : r || alt ? "p" : "x")) };
}

/** 解答番号 k の見た目の正誤（"o"・"p"・"x"）。採点の単位が見つからなければ "" */
export function keyState(e, k, P) {
  const { list, R } = itemsOf(e), it = list.find((x) => x.keys.includes(k));
  return it ? judge(it, R, P).st[it.keys.indexOf(k)] : "";
}

/* 単位の一覧の点の合計 */
function total(list, R, P) {
  return list.reduce((s, it) => ({ got: s.got + judge(it, R, P).got, max: s.max + it.max }), { got: 0, max: 0 });
}

/** 問 q（解答番号 q.k）の点 { got, max }。P は同じ大問のほかの問のマークも入れたもの */
export function scoreOf(e, q, P) {
  const { list, R } = itemsOf(e);
  return total(list.filter((it) => it.keys.every((k) => q.k.includes(k))), R, P);
}

/**
 * 通しの採点。dais は解いた大問。返り値は、大問ごとの点 sc・満点 mx、合計 tot・満点 max、数えた選択問題 ch。
 * 選択問題（e.sel）は e.seln 問（書いていなければ1問）を、マークの多い順 → 点の高い順に数える
 */
export function grade(e, P, dais) {
  const { list, R } = itemsOf(e), sc = {}, mx = {}, marks = {};
  dais.forEach((d) => {
    const t = total(list.filter((it) => it.d === d), R, P);
    sc[d] = t.got;
    mx[d] = t.max;
    marks[d] = e.rows.filter((r) => r.d === d && P[r.k] != null).length;
  });
  const sel = e.sel || [], ch = dais.filter((d) => sel.includes(d)).sort((a, b) => marks[b] - marks[a] || sc[b] - sc[a]).slice(0, e.seln || 1);
  const cnt = dais.filter((d) => !sel.includes(d) || ch.includes(d)), add = (o) => cnt.reduce((s, d) => s + o[d], 0);
  return { sc, mx, tot: add(sc), max: add(mx), ch };
}

/** 問 q の点が、ほかの問のマークで変わることがあるか（req・if が、q の外の解答番号を見ている） */
export function linked(e, q) {
  const out = (x) => !q.k.includes(x[0]);
  return itemsOf(e).list.some((it) => it.keys.every((k) => q.k.includes(k)) && (it.need.some(out) || it.alts.some((a) => a.if && out(a.if))));
}

/**
 * 記録 r の最後の回の点が、計算し直した点 sc より低ければ直す（下げることはしない）。直したら true。
 * 変えるのは今の結果 sc・最後の答え合わせ（hist の最後）・それが初回なら初回の結果 f・解き直しの予定 rs（手で入れた・外した印 rsm があればそのまま）。
 * マーク・根拠の○×・メモ・回数・時間と、前の回の結果は変えない。due(h) は、直した点での解き直しの予定（src/redo.js の nextRedo）。
 */
export function liftRec(r, sc, due) {
  if (!r || !r.done || !r.sc || sc.max !== r.sc.max || sc.got <= r.sc.got) return false;
  const n = r.hist.length, h = n ? r.hist[n - 1] : null;
  if (h && h.a === r.a && h.got === r.sc.got && h.max === r.sc.max) {
    if (r.f && n === 1 && r.f.d === h.d && r.f.got === h.got && r.f.max === h.max) r.f = { ...r.f, got: sc.got };
    h.got = sc.got;
  }
  r.sc = { got: sc.got, max: sc.max };
  if (!r.rsm) {
    r.rs = due(h || {});
    if (n === 1 && !r.rs) r.wr = false; /* 1回目から正解だったので、解き直しに入ったことはない */
  }
  return true;
}
