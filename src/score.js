/*
  採点。正解・配点と「順不同」「全部正解のときだけ」「前の空欄が正解のときだけ」「この組合せも正解」などの決まりは、全部ここで計算する
  （2026-12-29 尾田さん「関数にして正確なやつ一個に」。通し・設問別・大問別・色分け・AIに渡す文が、どれも同じ関数を使う）。
  e は回（data/q.json の exams）、P はマーク（解答番号 → 記号）。

  設問別・大問別で1問ずつ点を出すとき（scoreOf）も、P には同じ大問のほかの問のマークも入れて渡す。
  「前の空欄が正解のときだけ点」（groups の req）や「問1が3なら、この組合せも正解」（alts の if）は、ほかの問のマークを見ないと決まらない。
  その問のマークだけで採点していたため、数学の大問別で全部正解しても満点にならない大問が5つあった（2026-12-29 に直した）。
*/

const CACHE = new WeakMap();
/** 採点の単位（解答番号1つ、または groups の組）の一覧と、解答番号 → 正解の行 */
export function itemsOf(e) {
  if (CACHE.has(e)) return CACHE.get(e);
  const R = {};
  e.rows.forEach((r) => {
    R[r.k] = r;
  });
  const used = {}, list = [];
  (e.groups || []).forEach((g) => {
    g.k.forEach((k) => {
      used[k] = 1;
    });
    if (g.set) list.push({ t: "set", keys: g.k, d: R[g.k[0]].d, max: g.k.reduce((s, k) => s + R[k].p, 0), g });
    else list.push({ t: "g", keys: g.k, d: R[g.k[0]].d, max: g.p, g });
  });
  e.rows.forEach((r) => {
    if (!used[r.k]) list.push({ t: "r", keys: [r.k], d: r.d, max: r.p, r });
  });
  const I = { list, R };
  CACHE.set(e, I);
  return I;
}

/** マーク v が正解 a（"1|2" のように2つあることもある）に当たるか */
export function okv(a, v) {
  return v != null && String(a).split("|").indexOf(String(v)) >= 0;
}

/* 順序を問わない解答番号：それぞれのマークが当たった正解の行（当たらなければ null）。1つの正解に当たるのは1つだけ。
   once：同じ記号を2つマークしても、数えるのは1つ */
function hits(keys, R, P, once) {
  const free = keys.map((k) => R[k]), seen = {};
  return keys.map((k) => {
    const v = P[k];
    if (v == null || (once && seen[v])) return null;
    seen[v] = 1;
    const i = free.findIndex((r) => r && okv(r.a, v));
    if (i < 0) return null;
    const r = free[i];
    free[i] = null;
    return r;
  });
}

/** 採点の単位1つの点 */
export function scoreItem(it, R, P) {
  if (it.t === "r") {
    const r = it.r, v = P[r.k];
    if (r.req && P[r.req[0]] !== r.req[1]) return 0;
    if (okv(r.a, v)) return r.p;
    if (r.alt && v != null && r.alt[v] != null) return r.alt[v];
    return 0;
  }
  const g = it.g;
  if (it.t === "set") return hits(g.k, R, P, true).reduce((s, r) => s + (r ? r.p : 0), 0);
  if (g.req && !g.req.every((rq) => typeof rq !== "string" || okv(R[rq].a, P[rq]))) return 0; /* req：その解答番号が全部正解のときだけ点（数学の「＊」の注） */
  const nOk = g.order ? hits(g.k, R, P, false).filter(Boolean).length : g.k.filter((k) => okv(R[k].a, P[k])).length;
  if (nOk === g.k.length) return g.p;
  let best = 0;
  (g.alts || []).forEach((a) => {
    if (a.if && P[a.if[0]] !== a.if[1]) return;
    if (a.v.every((x, i) => P[g.k[i]] === x)) best = Math.max(best, a.p);
  });
  if (!best && g.one && nOk === 1) best = g.one;
  return best;
}

/** 解答番号ごとの見た目の正誤（"o" 緑・"p" 黄・"x" 赤）。点と同じ計算から出す */
export function keyState(e, k, P) {
  const { list, R } = itemsOf(e), it = list.filter((x) => x.keys.indexOf(k) >= 0)[0];
  if (!it) return "";
  const v = P[k];
  if (v == null) return "x";
  const s = scoreItem(it, R, P);
  if (it.t === "set") return hits(it.keys, R, P, true)[it.keys.indexOf(k)] ? "o" : "x";
  if (it.t === "g" && s === it.max) return "o"; /* 別の組合せでも満点（倫理・政経の「1なら4、2なら3」など）は正解 */
  if (it.t === "g" && it.g.order) return hits(it.keys, R, P, false)[it.keys.indexOf(k)] ? "p" : "x";
  if (okv(R[k].a, v)) return s === it.max ? "o" : "p";
  return s > 0 ? "p" : "x";
}

/** 大問 d でマークした数 */
function answered(e, P, d) {
  return e.rows.filter((r) => r.d === d && P[r.k] != null).length;
}

/** 通しの採点。dais は解いた大問。返り値は大問ごとの点 sc・満点 mx、合計 tot・max、数えた選択問題 ch */
export function grade(e, P, dais) {
  const I = itemsOf(e), sc = {}, mx = {};
  dais.forEach((d) => {
    sc[d] = 0;
    mx[d] = 0;
  });
  I.list.forEach((it) => {
    if (sc[it.d] == null) return;
    sc[it.d] += scoreItem(it, I.R, P);
    mx[it.d] += it.max;
  });
  let tot = 0, max = 0, ch = [];
  const sel = e.sel || [], selIn = dais.filter((d) => sel.indexOf(d) >= 0);
  dais.forEach((d) => {
    if (selIn.indexOf(d) < 0) {
      tot += sc[d];
      max += mx[d];
    }
  });
  if (selIn.length) {
    /* 選択問題は seln 問（ふつうは1問、数学は 3問から2問・4問から3問）を、マークの多い順 → 点の高い順に数える */
    ch = selIn.slice().sort((a, b) => answered(e, P, b) - answered(e, P, a) || sc[b] - sc[a]).slice(0, e.seln || 1);
    ch.forEach((d) => {
      tot += sc[d];
      max += mx[d];
    });
  }
  return { sc, mx, tot, max, ch };
}

/** 問 q（解答番号 q.k）の点。P は同じ大問のほかの問のマークも入れたもの */
export function scoreOf(e, q, P) {
  const I = itemsOf(e);
  let got = 0, max = 0;
  I.list.forEach((it) => {
    if (!it.keys.every((k) => q.k.indexOf(k) >= 0)) return;
    got += scoreItem(it, I.R, P);
    max += it.max;
  });
  return { got, max };
}

/** 問 q の点が、ほかの問のマークで変わることがあるか（groups の req・alts の if が、q の外の解答番号を見ている） */
export function linked(e, q) {
  return itemsOf(e).list.some((it) => {
    if (!it.keys.every((k) => q.k.indexOf(k) >= 0)) return false;
    const refs = it.r ? (it.r.req ? [it.r.req[0]] : []) : (it.g.req || []).filter((x) => typeof x === "string").concat((it.g.alts || []).filter((a) => a.if).map((a) => a.if[0]));
    return refs.some((k) => q.k.indexOf(k) < 0);
  });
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
