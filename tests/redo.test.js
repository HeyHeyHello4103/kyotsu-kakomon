import { describe, expect, it } from "vitest";
import { nextRedo, redoNote, RS_DAYS } from "../src/redo.js";

// 解き直しの予定の決まり（src/redo.js）
const addDays = (s, n) => { const [y, m, d] = s.split("-").map(Number); const t = new Date(y, m - 1, d + n); return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"); };
const md = (s) => { const [, m, d] = s.split("-").map(Number); return m + "/" + d; };
const TODAY = "2026-12-06";

describe("解き直しの予定", () => {
  it("間違えたら3日後から出る", () => {
    expect(RS_DAYS).toBe(3);
    expect(nextRedo(null, 2, 4, TODAY, addDays)).toEqual({ due: "2026-12-09" });
    expect(nextRedo({ due: "2026-12-01" }, 0, 3, TODAY, addDays)).toEqual({ due: "2026-12-09" });
  });
  it("日が来た問を正解すると外れる（手で入れた問＝今日の日付も同じ）", () => {
    expect(nextRedo({ due: "2026-12-06" }, 3, 3, TODAY, addDays)).toBeNull();
    expect(nextRedo({ due: "2026-12-01" }, 3, 3, TODAY, addDays)).toBeNull();
  });
  it("日が来る前の正解では外れない", () => {
    expect(nextRedo({ due: "2026-12-09" }, 3, 3, TODAY, addDays)).toEqual({ due: "2026-12-09" });
  });
  it("予定のない問を正解しても予定はできない", () => {
    expect(nextRedo(null, 3, 3, TODAY, addDays)).toBeNull();
  });
});

describe("正解したのに予定が残るときの説明", () => {
  it("日が来る前の正解だけ説明を出す", () => {
    expect(redoNote({ due: "2026-12-09" }, 3, 3, TODAY, md)).toContain("12/9 にもう一度出ます");
    expect(redoNote({ due: "2026-12-09" }, 6, 6, TODAY, md, "全問正解")).toMatch(/^全問正解ですが/);
    expect(redoNote({ due: "2026-12-06" }, 3, 3, TODAY, md)).toBe("");
    expect(redoNote({ due: "2026-12-09" }, 2, 3, TODAY, md)).toBe("");
    expect(redoNote(null, 3, 3, TODAY, md)).toBe("");
  });
});
