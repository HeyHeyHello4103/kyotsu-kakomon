import { describe, expect, it } from "vitest";
import { splitRec, splitPlan, histText } from "../src/split.js";

// 冊子の a・b／(1)(2) を分けた小問の記録（src/split.js）
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); const t = new Date(y, m - 1, d + n); return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); };
const TODAY = "2027-01-01";
/* 2022本試 化学 第5問 問2 の形：a（26）4点・b（27）4点・c（28〜30）4点・d（31〜33）4点（ここでは1つの番号1点として数える簡単な採点） */
const ANS = { "5-26": "2", "5-27": "4", "5-28": "1", "5-29": "2", "5-30": "3", "5-31": "4", "5-32": "5", "5-33": "6" };
const parts = [
  { id: "c2022m-5-2a", k: ["5-26"], gi: [0, 1, 2], max: 1 },
  { id: "c2022m-5-2b", k: ["5-27"], gi: [3, 4], max: 1 },
  { id: "c2022m-5-2c", k: ["5-28", "5-29", "5-30"], gi: [5, 6], max: 3 },
  { id: "c2022m-5-2d", k: ["5-31", "5-32", "5-33"], gi: [7, 8], max: 3 },
];
const mark = (p, P) => ({ got: p.k.filter((k) => P[k] === ANS[k]).length, max: p.k.length });
const rec = (o) => ({ a: 1, pick: {}, lp: null, done: false, sc: null, hist: [], f: null, rs: null, rsm: false, wr: false, memo: "", ox: {}, el: 0, upd: 100, ...o });
const opts = (R, att = null) => ({ score: (p) => mark(p, R.pick), scoreWith: mark, att: () => att, today: TODAY, addDays });

describe("元の問の記録から小問の記録を作る", () => {
  /* 4回目：a・b・c は正解、d は1つ違う。根拠は b の1つ目だけ× */
  const pick = { ...ANS, "5-33": "1" };
  const R = rec({
    a: 4, pick, done: true, sc: { got: 7, max: 8 }, rs: { due: "2027-01-03" }, wr: true, memo: "有機", upd: 500, el: 800000,
    hist: [
      { a: 1, d: "2026-12-10", got: 3, max: 8, src: "d", el: 900000 },
      { a: 2, d: "2026-12-14", got: 0, max: 8, src: "d" },
      { a: 3, d: "2026-12-20", got: 8, max: 8, src: "d" },
      { a: 4, d: "2026-12-30", got: 7, max: 8, src: "d", el: 800000 },
    ],
    f: { d: "2026-12-10", got: 3, max: 8 },
    ox: { 0: "o", 1: "o", 2: "o", 3: "x", 4: "o", 5: "o", 6: "o", 7: "o", 8: "o" },
  });
  const out = splitRec(R, parts, opts(R));
  const [a, b, c, d] = parts.map((p) => out[p.id]);

  it("マーク・回数・メモ・答え合わせ済みはそのまま、点は小問ごと", () => {
    expect(a.pick).toEqual({ "5-26": "2" });
    expect(d.pick).toEqual({ "5-31": "4", "5-32": "5", "5-33": "1" });
    expect([a.a, d.a, a.done, a.memo, d.memo]).toEqual([4, 4, true, "有機", "有機"]);
    expect([a.sc, b.sc, c.sc, d.sc]).toEqual([{ got: 1, max: 1 }, { got: 1, max: 1 }, { got: 3, max: 3 }, { got: 2, max: 3 }]);
  });
  it("根拠の○×は小問の並びに移す", () => {
    expect(a.ox).toEqual({ 0: "o", 1: "o", 2: "o" });
    expect(b.ox).toEqual({ 0: "x", 1: "o" });
    expect(d.ox).toEqual({ 0: "o", 1: "o" });
  });
  it("正解で根拠も○の小問は解き直しから外れ、ほかは元の予定のまま", () => {
    expect(a.rs).toBeNull();
    expect(c.rs).toBeNull();
    expect(b.rs).toEqual({ due: "2027-01-03" }); // 根拠に×
    expect(d.rs).toEqual({ due: "2027-01-03" }); // 答えが違う
  });
  it("これまでの結果：満点・0点の回と最後の回は小問ごとの点、部分点の回は配点で割って元の点を残す", () => {
    expect(c.hist.map((h) => [h.got, h.max, h.u])).toEqual([[1.125, 3, [3, 8]], [0, 3, undefined], [3, 3, undefined], [3, 3, undefined]]);
    expect(d.hist[3]).toMatchObject({ a: 4, d: "2026-12-30", got: 2, max: 3, src: "d" });
    expect(parts.reduce((s, p) => s + out[p.id].hist[0].got, 0)).toBe(3); // 部分点の回の合計は元の点
    expect(c.hist[0].el).toBe(337500); // 時間も配点で割る
    expect(c.el).toBe(300000);
  });
  it("初回は部分点なので配点で割った値（合計は元の初回の点）", () => {
    expect(a.f).toEqual({ d: "2026-12-10", got: 0.375, max: 1 });
    expect(parts.reduce((s, p) => s + out[p.id].f.got, 0)).toBe(3);
  });
  it("作ったしるし sp と upd は元の記録の upd", () => {
    expect([a.sp, a.upd, a.wr]).toEqual([500, 500, true]);
  });
  it("元の記録は変えない", () => {
    expect(R.hist.length).toBe(4);
    expect(R.ox[3]).toBe("x");
    expect(Object.keys(R.pick).length).toBe(8);
  });
});

describe("そのほかの形", () => {
  it("手で解き直しに入れた・外した印は、小問も元の問のまま", () => {
    const R = rec({ done: true, pick: ANS, sc: { got: 8, max: 8 }, rs: { due: "2027-01-05" }, rsm: true, hist: [{ a: 1, d: "2026-12-30", got: 8, max: 8, src: "d" }] });
    const out = splitRec(R, parts, opts(R));
    expect(out["c2022m-5-2a"].rs).toEqual({ due: "2027-01-05" });
    expect(out["c2022m-5-2a"].rsm).toBe(true);
  });
  it("解き直しの途中（答え合わせ前）は、どの小問も元の予定のまま", () => {
    const R = rec({ a: 2, done: false, pick: { "5-26": "2" }, rs: { due: "2026-12-20" }, wr: true, hist: [{ a: 1, d: "2026-12-10", got: 5, max: 8, src: "d" }] });
    const out = splitRec(R, parts, opts(R));
    expect(parts.map((p) => out[p.id].rs)).toEqual(parts.map(() => ({ due: "2026-12-20" })));
    expect(out["c2022m-5-2a"].sc).toBeNull();
    expect(out["c2022m-5-2b"].pick).toEqual({});
    expect(out["c2022m-5-2d"].hist[0]).toMatchObject({ got: 1.875, max: 3, u: [5, 8] });
  });
  it("通しから写した回は、その通しのマークで採点し直す", () => {
    const tp = { ...ANS, "5-26": "1", "5-31": "1" };
    const R = rec({ a: 2, done: false, rs: { due: "2026-12-20" }, hist: [{ a: 1, d: "2026-12-10", got: 6, max: 8, src: "t" }] });
    const out = splitRec(R, parts, opts(R, tp));
    expect(parts.map((p) => out[p.id].hist[0].got)).toEqual([0, 1, 3, 2]);
    expect(out["c2022m-5-2a"].hist[0].u).toBeUndefined();
  });
  it("根拠に×があるが正解（2026-12-09 より前で予定が保存されていない）記録も、×の小問は解き直しに入る", () => {
    const R = rec({ done: true, pick: ANS, sc: { got: 8, max: 8 }, ox: { 5: "x" }, hist: [{ a: 1, d: "2026-12-01", got: 8, max: 8, src: "d" }] });
    const out = splitRec(R, parts, opts(R));
    expect(out["c2022m-5-2c"].rs).toEqual({ due: "2026-12-04" });
    expect(out["c2022m-5-2a"].rs).toBeNull();
  });
});

describe("どの小問の記録を作るか", () => {
  const ids = parts.map((p) => p.id);
  it("元の問の記録がなければ作らない", () => {
    expect(splitPlan({}, "c2022m-5-2", ids)).toEqual([]);
  });
  it("まだ分けていなければ全部作る", () => {
    expect(splitPlan({ "c2022m-5-2": rec({ upd: 5 }) }, "c2022m-5-2", ids)).toEqual(ids);
  });
  it("分け終えたあとに無い小問は、消した問なので作らない", () => {
    const m = { "c2022m-5-2": rec({ upd: 5, sx: 5 }), "c2022m-5-2a": rec({ upd: 5, sp: 5 }) };
    expect(splitPlan(m, "c2022m-5-2", ids)).toEqual([]);
  });
  it("分け終える前：無い小問と、触っていないのに元の記録の方が新しい小問を作り直す。触った小問はそのまま", () => {
    const m = { "c2022m-5-2": rec({ upd: 9 }), "c2022m-5-2a": rec({ upd: 5, sp: 5 }), "c2022m-5-2b": rec({ upd: 7, sp: 5 }), "c2022m-5-2c": rec({ upd: 9, sp: 9 }) };
    expect(splitPlan(m, "c2022m-5-2", ids)).toEqual(["c2022m-5-2a", "c2022m-5-2d"]);
  });
  it("古い版で元の問を解いて sx が消えていても、同じ決まり", () => {
    const m = { "c2022m-5-2": rec({ upd: 9 }), "c2022m-5-2a": rec({ upd: 5, sp: 5 }), "c2022m-5-2b": rec({ upd: 5, sp: 5 }), "c2022m-5-2c": rec({ upd: 5, sp: 5 }), "c2022m-5-2d": rec({ upd: 5, sp: 5 }) };
    expect(splitPlan(m, "c2022m-5-2", ids)).toEqual(ids);
  });
});

describe("これまでの結果の文", () => {
  it("分ける前の回は元の問の点", () => {
    expect(histText({ got: 1.125, max: 3, u: [3, 8] }, "問2全体")).toBe("3/8（問2全体）");
    expect(histText({ got: 2, max: 3 }, "問2全体")).toBe("2/3");
  });
});
