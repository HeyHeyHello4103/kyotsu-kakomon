import { describe, expect, it } from "vitest";
import { nextRedo, RS_DAYS } from "../src/redo.js";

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
  it("正解したら、いつ解いても外れる", () => {
    expect(nextRedo(3, 3, TODAY, addDays)).toBeNull();
  });
});
