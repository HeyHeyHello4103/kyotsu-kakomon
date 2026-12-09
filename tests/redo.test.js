import { describe, expect, it } from "vitest";
import { nextRedo, effRedo, RS_DAYS } from "../src/redo.js";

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
