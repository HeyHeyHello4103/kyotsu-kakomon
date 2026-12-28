import { describe, expect, it } from "vitest";
import { nextRedo, effRedo, wasRedo, didRedo, clearedRedo, firstResult, noteFirst, RS_DAYS, busyRec, applyTimed, markTimedMiss, drillHist, redoOnly, redoLeft, lastTry, snapTimed, timedAt, timedLive, undoTimed } from "../src/redo.js";

// 解き直しの予定の決まり（src/redo.js）
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); const t = new Date(y, m - 1, d + n); return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); };
const TODAY = "2026-12-06";

describe("解き直しの予定", () => {
  it("間違えたら3日後から出る", () => {
    expect(RS_DAYS).toBe(3);
    expect(nextRedo(2, 4, TODAY, addDays)).toEqual({ due: "2026-12-09" });
    expect(nextRedo(0, 3, TODAY, addDays)).toEqual({ due: "2026-12-09" });
  });
  it("月をまたいでも日付が合う", () => {
    expect(nextRedo(0, 3, "2026-12-30", addDays)).toEqual({ due: "2027-01-02" });
  });
  it("答えも根拠も全部○なら外れる", () => {
    expect(nextRedo(3, 3, TODAY, addDays)).toBeNull();
    expect(nextRedo(3, 3, TODAY, addDays, 0, { due: "2026-12-01" })).toBeNull();
  });
  it("答えが合っても根拠に×があれば3日後から出る", () => {
    expect(nextRedo(3, 3, TODAY, addDays, 1)).toEqual({ due: "2026-12-09" });
  });
  it("○×を押したときは、今の予定があればその日のまま", () => {
    expect(nextRedo(3, 3, TODAY, addDays, 2, { due: "2026-12-07" })).toEqual({ due: "2026-12-07" });
    expect(nextRedo(1, 3, TODAY, addDays, 0, { due: "2026-12-07" })).toEqual({ due: "2026-12-07" });
  });
});

describe("前に答え合わせした△の問", () => {
  const rec = (o) => ({ done: true, sc: { got: 3, max: 3 }, hist: [{ d: "2026-12-01", got: 3, max: 3 }], rs: null, rsm: false, ...o });
  it("正解で根拠に×があれば、最後に解いた日の3日後からとみなす", () => {
    expect(effRedo(rec(), 1, TODAY, addDays)).toEqual({ due: "2026-12-04" });
  });
  it("根拠が全部○・手で外した・まだ答え合わせしていない問は出さない", () => {
    expect(effRedo(rec(), 0, TODAY, addDays)).toBeNull();
    expect(effRedo(rec({ rsm: true }), 1, TODAY, addDays)).toBeNull();
    expect(effRedo(rec({ done: false }), 1, TODAY, addDays)).toBeNull();
  });
  it("保存した予定があればそれを使う", () => {
    expect(effRedo(rec({ rs: { due: "2026-12-20" } }), 0, TODAY, addDays)).toEqual({ due: "2026-12-20" });
    expect(effRedo(null, 1, TODAY, addDays)).toBeNull();
  });
});

describe("解き直して正解した問", () => {
  const ok = { d: "2026-12-10", got: 3, max: 3 };
  const ng = { d: "2026-12-06", got: 0, max: 3 };
  const rec = (o) => ({ done: true, sc: { got: 3, max: 3 }, hist: [ng, ok], rs: null, rsm: false, wr: false, ...o });
  it("前に間違えて、解き直して答えも根拠も全部○になった問は入る", () => {
    expect(wasRedo(rec())).toBe(true);
    expect(clearedRedo(rec(), 0, null)).toBe(true);
  });
  it("正解だが根拠に×があって解き直しに入った問（wr）も、全部○になれば入る", () => {
    const r = rec({ hist: [{ d: "2026-12-07", got: 3, max: 3 }, ok], wr: true });
    expect(clearedRedo(r, 0, null)).toBe(true);
    expect(clearedRedo({ ...r, wr: false }, 0, null)).toBe(false);
  });
  it("根拠に×を付けてから○に直しただけ（wr は付いたが、答え合わせは1回）の問は、解き直していないので入らない", () => {
    const once = rec({ hist: [ok], wr: true });
    expect(wasRedo(once)).toBe(true);
    expect(didRedo(once)).toBe(false);
    expect(clearedRedo(once, 0, null)).toBe(false);
    expect(didRedo(rec({ hist: [{ d: "2026-12-07", got: 3, max: 3 }, ok], wr: true }))).toBe(true);
    expect(didRedo(rec())).toBe(true);
    expect(didRedo(null)).toBe(false);
  });
  it("1回で正解した問・まだ解き直しにある問・最後が不正解の問は入らない", () => {
    expect(clearedRedo(rec({ hist: [ok] }), 0, null)).toBe(false);
    expect(clearedRedo(rec(), 0, { due: "2026-12-13" })).toBe(false);
    expect(clearedRedo(rec({ hist: [ok, ng], sc: { got: 0, max: 3 } }), 0, null)).toBe(false);
  });
  it("根拠に×が残っている・手で外した問は入らない", () => {
    expect(clearedRedo(rec(), 1, null)).toBe(false);
    expect(clearedRedo(rec({ rsm: true }), 0, null)).toBe(false);
  });
  it("正解したあとに白紙から解き直している途中（○×は消えている）も入ったまま", () => {
    expect(clearedRedo(rec({ done: false, sc: null }), 0, null)).toBe(true);
  });
  it("記録がない・答え合わせの記録がない問は入らない", () => {
    expect(clearedRedo(null, 0, null)).toBe(false);
    expect(clearedRedo(rec({ hist: [], wr: true }), 0, null)).toBe(false);
    expect(wasRedo(null)).toBe(false);
  });
});

describe("初回の結果（記録の画面の「初回で正解」）", () => {
  const ng = { a: 1, d: "2026-12-06", got: 0, max: 3, src: "d" };
  const ok = { a: 2, d: "2026-12-10", got: 3, max: 3, src: "d" };
  it("f があればそれ、なければ hist のいちばん古い結果", () => {
    expect(firstResult({ hist: [ng, ok] })).toEqual({ d: "2026-12-06", got: 0, max: 3 });
    expect(firstResult({ hist: [ok], f: { d: "2026-11-01", got: 1, max: 3 } })).toEqual({ d: "2026-11-01", got: 1, max: 3 });
    expect(firstResult({ hist: [] })).toBeNull();
    expect(firstResult(null)).toBeNull();
  });
  it("はじめての答え合わせで付き、解き直して正解しても変わらない", () => {
    const r = { hist: [], f: null };
    noteFirst(r, ng); r.hist.push(ng);
    expect(r.f).toEqual({ d: "2026-12-06", got: 0, max: 3 });
    noteFirst(r, ok); r.hist.push(ok);
    expect(r.f).toEqual({ d: "2026-12-06", got: 0, max: 3 });
    expect(firstResult(r).got).toBe(0);
  });
  it("f ができる前の記録は、次の答え合わせで hist のいちばん古い結果を写す（12回分より古い結果が押し出されても残る）", () => {
    const r = { hist: [ng, ok] };
    const h3 = { a: 3, d: "2026-12-13", got: 3, max: 3, src: "d" };
    noteFirst(r, h3); r.hist.push(h3); r.hist = r.hist.slice(-2);
    expect(r.hist[0]).toBe(ok);
    expect(firstResult(r)).toEqual({ d: "2026-12-06", got: 0, max: 3 });
  });
});

// 通しの結果を設問別・大問別の記録にも写す（2026-12-22）
describe("通しの結果を写す", () => {
  const blank = () => ({ a: 1, pick: {}, done: false, sc: null, hist: [], f: null, rs: null, rsm: false, wr: false, ox: {} });
  it("今の回を使っているか（答え合わせ済み・マークの途中）", () => {
    expect(busyRec(null)).toBe(false);
    expect(busyRec(blank())).toBe(false);
    expect(busyRec({ ...blank(), hist: [{ a: 1, d: TODAY, got: 0, max: 3 }] })).toBe(false);
    expect(busyRec({ ...blank(), pick: { "1-1": "2" } })).toBe(true);
    expect(busyRec({ ...blank(), done: true })).toBe(true);
  });
  it("点を落とした問は答え合わせ済みの回として写し、3日後から解き直し", () => {
    const r = applyTimed(blank(), { "1-3": "6" }, { got: 0, max: 4 }, TODAY, addDays);
    expect(r).toMatchObject({ a: 1, pick: { "1-3": "6" }, done: true, sc: { got: 0, max: 4 }, rs: { due: "2026-12-09" }, rsm: false, wr: true, ox: {} });
    expect(r.hist).toEqual([{ a: 1, d: TODAY, got: 0, max: 4, src: "t" }]);
    expect(r.f).toEqual({ d: TODAY, got: 0, max: 4 });
  });
  it("合っていた問は解き直しに入れない（根拠の○×はあとから付ける）", () => {
    const r = applyTimed(blank(), { "1-1": "2" }, { got: 4, max: 4 }, TODAY, addDays);
    expect(r.rs).toBeNull();
    expect(r.wr).toBe(false);
    expect(r.done).toBe(true);
  });
  it("回数を進めて写すと、前の回の結果は hist に残り、初回の結果は変わらない", () => {
    const r = { ...blank(), done: true, pick: { "1-1": "2" }, sc: { got: 4, max: 4 }, ox: { 0: "o" }, hist: [{ a: 1, d: "2026-12-01", got: 4, max: 4, src: "d" }], f: { d: "2026-12-01", got: 4, max: 4 } };
    applyTimed(r, { "1-1": "3" }, { got: 0, max: 4 }, TODAY, addDays, 2);
    expect(r.a).toBe(2);
    expect(r.ox).toEqual({});
    expect(r.hist.map((h) => [h.a, h.src])).toEqual([[1, "d"], [2, "t"]]);
    expect(r.f).toEqual({ d: "2026-12-01", got: 4, max: 4 });
    expect(r.rs).toEqual({ due: "2026-12-09" });
  });
  it("hist は新しい12回分だけ", () => {
    const r = { ...blank(), hist: Array.from({ length: 12 }, (_, i) => ({ a: i + 1, d: "2026-11-01", got: 1, max: 1, src: "d" })) };
    applyTimed(r, {}, { got: 0, max: 1 }, TODAY, addDays, 13);
    expect(r.hist.length).toBe(12);
    expect(r.hist[11]).toMatchObject({ a: 13, src: "t" });
  });
  it("回数を進める前に、点を落とした問だけ先に解き直しへ入れる（今の予定があればそのまま）", () => {
    const r = { ...blank(), done: true, sc: { got: 3, max: 3 }, rsm: true };
    expect(markTimedMiss(r, { got: 3, max: 3 }, TODAY, addDays)).toBe(false);
    expect(r.rs).toBeNull();
    expect(markTimedMiss(r, { got: 0, max: 3 }, TODAY, addDays)).toBe(true);
    expect(r).toMatchObject({ rs: { due: "2026-12-09" }, rsm: false, wr: true });
    const r2 = { ...blank(), rs: { due: "2026-12-07" } };
    markTimedMiss(r2, { got: 1, max: 3 }, TODAY, addDays);
    expect(r2.rs).toEqual({ due: "2026-12-07" });
  });
  it("設問別・大問別で解いた結果だけを数える", () => {
    expect(drillHist(null)).toEqual([]);
    expect(drillHist({ hist: [{ src: "d", a: 1 }, { src: "t", a: 2 }, { a: 3 }] }).map((h) => h.a)).toEqual([1, 3]);
  });
  it("通しで落とした問を設問別で解き直して全部○なら「解き直して正解」", () => {
    const r = applyTimed(blank(), { "1-3": "6" }, { got: 0, max: 4 }, TODAY, addDays);
    r.a = 2; r.pick = { "1-3": "5" }; r.done = true; r.sc = { got: 4, max: 4 };
    r.hist.push({ a: 2, d: "2026-12-09", got: 4, max: 4, src: "d" });
    r.rs = nextRedo(4, 4, "2026-12-09", addDays, 0);
    expect(didRedo(r)).toBe(true);
    expect(clearedRedo(r, 0, r.rs)).toBe(true);
  });
});

// 大問ごと開く科目の解き直しは、解き直しの問だけ（2026-12-23 尾田さん）
describe("大問別の解き直しは解き直しの問だけ", () => {
  const QS = ["k-2-1", "k-2-2", "k-2-3", "k-2-4"];
  const recs = (o) => (id) => o[id] || null;
  it("白紙で開いたとき、解き直しの問が大問の一部なら、その問だけ", () => {
    expect(redoOnly(QS, (id) => id === "k-2-2" || id === "k-2-4")).toEqual(["k-2-2", "k-2-4"]);
  });
  it("解き直しの問がない・全部の問が解き直しのときは大問の全部（null）", () => {
    expect(redoOnly(QS, () => false)).toBeNull();
    expect(redoOnly(QS, () => true)).toBeNull();
  });
  it("答え合わせ済みの問とまだの問があれば、まだの問だけ（点のない問は除く）", () => {
    const R = recs({ "k-2-1": { done: true }, "k-2-2": { done: false }, "k-2-3": { done: true } });
    expect(redoLeft(QS, R, () => true)).toEqual(["k-2-2", "k-2-4"]);
    expect(redoLeft(QS, R, (id) => id !== "k-2-4")).toEqual(["k-2-2"]);
  });
  it("はじめて解くとき・大問ぜんぶ解き直しているとき・全部答え合わせ済みのときは null", () => {
    expect(redoLeft(QS, recs({}), () => true)).toBeNull();
    expect(redoLeft(QS, recs({ "k-2-1": { done: false, a: 2 }, "k-2-2": { done: false, a: 2 }, "k-2-3": { done: false }, "k-2-4": { done: false } }), () => true)).toBeNull();
    const all = Object.fromEntries(QS.map((id) => [id, { done: true }]));
    expect(redoLeft(QS, recs(all), () => true)).toBeNull();
  });
  it("最後の回に解いた問は、回数がいちばん大きい答え合わせ済みの問", () => {
    const R = recs({ "k-2-1": { done: true, a: 1 }, "k-2-2": { done: true, a: 2 }, "k-2-3": { done: true, a: 1 }, "k-2-4": { done: true, a: 2 } });
    expect(lastTry(QS, R)).toEqual(["k-2-2", "k-2-4"]);
    const S2 = recs(Object.fromEntries(QS.map((id) => [id, { done: true, a: 3 }])));
    expect(lastTry(QS, S2)).toEqual(QS);
    expect(lastTry(QS, recs({ "k-2-1": { done: false, a: 4 }, "k-2-2": { done: true, a: 2 } }))).toEqual(["k-2-2"]);
  });
});

// 通しの結果を消すとき、写した分を外す（2026-12-28）
describe("通しを消したときに写した分を外す", () => {
  const DAY = "2026-12-28";
  const blank = () => ({ a: 1, pick: {}, done: false, sc: null, hist: [], f: null, rs: null, rsm: false, wr: false, memo: "", ox: {} });
  const solved = (got) => {
    const r = blank();
    r.pick = { "1-1": got ? "5" : "2" }; r.done = true; r.sc = { got, max: 5 }; r.ox = { 0: "o", 1: got ? "o" : "x" };
    const h = { a: 1, d: "2026-12-20", got, max: 5, src: "d" }; noteFirst(r, h); r.hist.push(h);
    r.rs = nextRedo(got, 5, "2026-12-20", addDays, got ? 0 : 1); r.wr = !got; r.memo = got ? "" : "符号";
    return r;
  };
  const S0 = { got: 0, max: 5 };
  it("通しで初めて解いた問は、記録ごと消してよい", () => {
    const b = snapTimed(undefined);
    expect(b).toBe(0);
    const r = applyTimed(blank(), {}, S0, DAY, addDays);
    expect(timedLive(r, DAY, S0)).toBe(true);
    expect(undoTimed(r, b, DAY, S0, addDays)).toBe("del");
  });
  it("大問別で回数をそろえて写した問も、写す前に記録がなければ記録ごと消してよい", () => {
    const r = applyTimed(blank(), {}, S0, DAY, addDays, 3);
    expect(undoTimed(r, 0, DAY, S0, addDays)).toBe("del");
  });
  it("メモがあれば記録は残し、白紙に戻す", () => {
    const r0 = blank(); r0.memo = "あとで"; const b = snapTimed(r0);
    const r = applyTimed(r0, {}, S0, DAY, addDays);
    expect(undoTimed(r, b, DAY, S0, addDays)).toBe(true);
    expect(r).toMatchObject({ a: 1, done: false, pick: {}, sc: null, hist: [], f: null, rs: null, wr: false, memo: "あとで" });
  });
  it("設問別で解いていた問は、マーク・○×・解き直しの予定まで写す前に戻す", () => {
    const r = solved(5), b = snapTimed(r), before = JSON.parse(JSON.stringify(r));
    applyTimed(r, {}, S0, DAY, addDays, 2);
    expect(r.a).toBe(2); expect(r.rs).toEqual({ due: "2026-12-31" }); expect(r.ox).toEqual({});
    expect(undoTimed(r, b, DAY, S0, addDays, { back: true })).toBe(true);
    expect(r).toEqual(before);
  });
  it("書き込みを戻せないときは「解き直す」のあとの白紙（前の結果は hist に残る）", () => {
    const r = solved(0), b = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays, 2);
    undoTimed(r, b, DAY, S0, addDays, { back: false });
    expect(r).toMatchObject({ a: 2, done: false, pick: {}, sc: null, ox: {}, rs: { due: "2026-12-23" }, wr: true, memo: "符号" });
    expect(r.hist.map((h) => h.src)).toEqual(["d"]);
  });
  it("控えのない前の通しは白紙にして、予定は残った最後の結果から決め直す", () => {
    const ok = solved(5); applyTimed(ok, {}, S0, DAY, addDays, 2);
    undoTimed(ok, undefined, DAY, S0, addDays);
    expect(ok).toMatchObject({ a: 2, done: false, pick: {}, rs: null, wr: false });
    expect(ok.f).toEqual({ d: "2026-12-20", got: 5, max: 5 });
    const ng = solved(0); applyTimed(ng, {}, S0, DAY, addDays, 2);
    undoTimed(ng, undefined, DAY, S0, addDays);
    expect(ng).toMatchObject({ a: 2, done: false, rs: { due: "2026-12-23" }, wr: true });
    const fresh = applyTimed(blank(), {}, S0, DAY, addDays);
    expect(undoTimed(fresh, undefined, DAY, S0, addDays)).toBe("del");
  });
  it("写したあと答え合わせした問は、その結果のまま写した1回だけを外す", () => {
    const r = solved(5), b = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays, 2);
    r.a = 3; r.pick = { "1-1": "5" }; r.sc = { got: 5, max: 5 }; r.hist.push({ a: 3, d: "2026-12-31", got: 5, max: 5, src: "d" }); r.rs = null;
    const keep = JSON.parse(JSON.stringify(r));
    undoTimed(r, b, DAY, S0, addDays);
    expect(r.hist.map((h) => [h.a, h.src])).toEqual([[1, "d"], [3, "d"]]);
    expect({ ...r, hist: [] }).toEqual({ ...keep, hist: [] });
  });
  it("写したあと「解き直す」を押してマークの途中なら、マークはそのままで予定だけ戻す", () => {
    const r = solved(5), b = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays, 2);
    r.a = 3; r.pick = { "1-1": "4" }; r.done = false; r.sc = null;
    undoTimed(r, b, DAY, S0, addDays);
    expect(r).toMatchObject({ a: 3, pick: { "1-1": "4" }, done: false, rs: null, wr: false });
    expect(r.hist.length).toBe(1);
  });
  it("手で解き直しに入れた・外した印があれば予定は変えない", () => {
    const r = solved(5), b = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays, 2);
    r.a = 3; r.done = false; r.pick = {}; r.sc = null; r.rsm = true; r.rs = { due: "2026-12-29" };
    undoTimed(r, b, DAY, S0, addDays);
    expect(r.rs).toEqual({ due: "2026-12-29" });
  });
  it("あとの通しからも写していれば、消す通しの1回だけを外す（同じ日・同じ得点なら古い方）", () => {
    const r = blank(), b1 = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays);
    const b2 = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays, 2);
    expect(timedAt(r, DAY, S0)).toBe(1);
    expect(timedAt(r, DAY, S0, 1)).toBe(0);
    undoTimed(r, b1, DAY, S0, addDays, { keep: true, skip: 1 });
    expect(r.hist.map((h) => h.a)).toEqual([2]);
    expect(r).toMatchObject({ a: 2, done: true, sc: S0, rs: { due: "2026-12-31" } });
    expect(b2).not.toBe(0);
  });
  it("書き込みをしまえず先に解き直しへ入れただけなら、その予定を外す", () => {
    const r = solved(5), b = snapTimed(r);
    markTimedMiss(r, S0, DAY, addDays);
    expect(r.rs).toEqual({ due: "2026-12-31" });
    expect(undoTimed(r, b, DAY, S0, addDays)).toBe(true);
    expect(r).toMatchObject({ rs: null, wr: false, done: true, sc: { got: 5, max: 5 } });
    expect(undoTimed(solved(5), b, DAY, S0, addDays)).toBe(false);
  });
  it("設問別で解いた結果とメモは消さない", () => {
    const r = solved(0), b = snapTimed(r);
    applyTimed(r, {}, S0, DAY, addDays, 2);
    undoTimed(r, b, DAY, S0, addDays, { back: true });
    expect(r.hist).toEqual([{ a: 1, d: "2026-12-20", got: 0, max: 5, src: "d" }]);
    expect(r.memo).toBe("符号");
  });
});
