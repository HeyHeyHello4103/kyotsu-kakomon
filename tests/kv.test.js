import { describe, expect, it } from "vitest";
import { kvSplit, kvShow, inkRight, KV_PAD } from "../src/kv.js";

// 国語の本文・設問の切り替え（src/kv.js）
describe("本文と設問に分ける", () => {
  it("問1の列より右が本文、左が設問。境目のページは両方に出る", () => {
    const sp = kvSplit([10, 11, 12, 13], [{ pi: 12, x: 0.5 }, { pi: 12, x: 0.3 }, { pi: 13, x: 0.8 }]);
    expect(sp).toEqual({ hon: [10, 11, 12], q: [12, 13], mid: 12, b: 0.5 + KV_PAD });
  });
  it("同じページの問は、いちばん右（前）の問で分ける", () => {
    expect(kvSplit([1, 2], [{ pi: 2, x: 0.2 }, { pi: 2, x: 0.6 }]).b).toBeCloseTo(0.63);
  });
  it("表示の順（pis の並び）で前のページを選ぶ。ページ番号の大小ではない", () => {
    const sp = kvSplit([30, 31, 4, 5], [{ pi: 5, x: 0.5 }, { pi: 4, x: 0.4 }]);
    expect(sp.mid).toBe(4);
    expect(sp.hon).toEqual([30, 31, 4]);
    expect(sp.q).toEqual([4, 5]);
  });
  it("問1がページの右端にあるときは、そのページをまるごと設問にする", () => {
    expect(kvSplit([1, 2, 3], [{ pi: 2, x: 0.88 }])).toEqual({ hon: [1], q: [2, 3], mid: 2, b: null });
  });
  it("x の無い問があれば、そのページはまるごと設問", () => {
    expect(kvSplit([1, 2], [{ pi: 2, x: 0.5 }, { pi: 2 }])).toEqual({ hon: [1], q: [2], mid: 2, b: null });
    expect(kvSplit([1, 2], [{ pi: 2, x: null }])).toEqual({ hon: [1], q: [2], mid: 2, b: null });
  });
  it("本文が無い・問が無いときは分けない", () => {
    expect(kvSplit([1, 2], [{ pi: 1, x: 0.9 }])).toBeNull();
    expect(kvSplit([1, 2], [])).toBeNull();
    expect(kvSplit([1, 2], [{ pi: 7, x: 0.5 }])).toBeNull();
    expect(kvSplit([], [{ pi: 1, x: 0.5 }])).toBeNull();
  });
  it("最初のページの途中から問が始まるなら、そのページを本文でも出す", () => {
    expect(kvSplit([1, 2], [{ pi: 1, x: 0.4 }])).toEqual({ hon: [1], q: [1, 2], mid: 1, b: 0.4 + KV_PAD });
  });
});

describe("ページの出し方", () => {
  const sp = { hon: [10, 11, 12], q: [12, 13], mid: 12, b: 0.6 };
  it("全体はまるごと全部", () => {
    [10, 11, 12, 13].forEach((k) => expect(kvShow(sp, "all", k)).toEqual({ cut: "", keep: 1 }));
    expect(kvShow(null, "hon", 10)).toEqual({ cut: "", keep: 1 });
  });
  it("本文：設問だけのページは隠し、境目のページは右だけ", () => {
    expect(kvShow(sp, "hon", 10)).toEqual({ cut: "", keep: 1 });
    expect(kvShow(sp, "hon", 13)).toBeNull();
    const m = kvShow(sp, "hon", 12);
    expect(m.cut).toBe("l");
    expect(m.keep).toBeCloseTo(0.4);
  });
  it("設問：本文だけのページは隠し、境目のページは左だけ", () => {
    expect(kvShow(sp, "q", 11)).toBeNull();
    expect(kvShow(sp, "q", 13)).toEqual({ cut: "", keep: 1 });
    expect(kvShow(sp, "q", 12)).toEqual({ cut: "r", keep: 0.6 });
  });
  it("境目のページがまるごと設問なら切らない", () => {
    const s2 = { hon: [10, 11], q: [12, 13], mid: 12, b: null };
    expect(kvShow(s2, "q", 12)).toEqual({ cut: "", keep: 1 });
    expect(kvShow(s2, "hon", 12)).toBeNull();
  });
});

describe("境目より右に字があるか", () => {
  const W = 100, H = 140;
  const page = () => { const px = new Uint8ClampedArray(W * H * 4).fill(255); return px; };
  const dot = (px, x, y, n = 1) => { for (let i = 0; i < n; i++) { const j = ((y + i) * W + x) * 4; px[j] = px[j + 1] = px[j + 2] = 20; } };
  it("白いページは字が無い", () => { expect(inkRight(page(), W, H, 0.5)).toBe(false); });
  it("境目より右に字の列があれば字がある", () => { const px = page(); dot(px, 80, 30, 40); expect(inkRight(px, W, H, 0.5)).toBe(true); });
  it("境目より左の字・上下の端・右の余白は数えない", () => {
    const px = page();
    dot(px, 30, 30, 40);      // 境目より左（設問）
    dot(px, 70, 1, 8);        // 上の端（柱）
    dot(px, 70, 132, 8);      // 下の端（ページ番号）
    dot(px, 98, 40, 40);      // 右の余白
    expect(inkRight(px, W, H, 0.5)).toBe(false);
  });
  it("ごみのような小さな点は字とみなさない", () => { const px = page(); dot(px, 70, 50, 5); expect(inkRight(px, W, H, 0.5)).toBe(false); });
});
