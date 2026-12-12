// 図の拡大（src/zoom.js）の計算。倍率・位置・おさめ方・切り出す範囲
import { describe, expect, it } from 'vitest';
import { MAX_SCALE, clampScale, clampPos, zoomAt, fitWidth, cropBox } from '../src/zoom.js';

describe('図の拡大', () => {
  it('倍率は 1〜MAX_SCALE', () => {
    expect(clampScale(0.3)).toBe(1);
    expect(clampScale(3)).toBe(3);
    expect(clampScale(99)).toBe(MAX_SCALE);
  });
  it('台より小さい図は真ん中、大きい図は端が台の内側に入らない', () => {
    expect(clampPos(50, 100, 300)).toBe(100);
    expect(clampPos(20, 500, 300)).toBe(0);
    expect(clampPos(-400, 500, 300)).toBe(-200);
    expect(clampPos(-100, 500, 300)).toBe(-100);
  });
  it('指の位置を動かさずに拡大する', () => {
    const [x, y] = zoomAt(0, 0, 1, 2, 100, 50);
    expect([x, y]).toEqual([-100, -50]);
    // 拡大のあとも (100, 50) にあった図の点は同じ所
    expect((100 - x) / 2).toBe(100);
  });
  it('台に余白 16 でおさめる', () => {
    expect(fitWidth(400, 800, 1)).toBe(368);
    expect(fitWidth(1000, 500, 1)).toBe(468);
  });
  it('切り出す範囲は画像の中の整数の画素', () => {
    expect(cropBox([0.1, 0.2, 0.5, 0.6], 1000, 1414)).toEqual([100, 282, 400, 567]);
    expect(cropBox([0, 0, 1, 1], 800, 600)).toEqual([0, 0, 800, 600]);
    const b = cropBox([0.999, 0.999, 1, 1], 100, 100);
    expect(b[2]).toBeGreaterThanOrEqual(1);
    expect(b[0] + b[2]).toBeLessThanOrEqual(100);
  });
});
