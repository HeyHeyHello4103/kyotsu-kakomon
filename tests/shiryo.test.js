// 地理の資料（src/shiryo.js）の形を確かめる。位置がおかしいと、ツールバーの下に何も映らない・ずれた所が映る。
import { describe, expect, it } from 'vitest';
import { SHIRYO } from '../src/shiryo.js';

describe('地理の資料の切り出し位置', () => {
  const all = Object.entries(SHIRYO).flatMap(([id, list]) => list.map((x) => ({ id, ...x })));

  it('回の id は地理の共通テスト（2021〜2026年の本試・追試）', () => {
    for (const id of Object.keys(SHIRYO)) expect(id).toMatch(/^g202[1-6][ms]$/);
    expect(all.length).toBeGreaterThan(0);
  });

  it.each(all.map((x) => [x.id + ' 第' + x.d + '問 ' + x.n, x]))('%s', (_, x) => {
    expect(Number.isInteger(x.d) && x.d >= 1 && x.d <= 6).toBe(true);
    expect(x.n).toMatch(/^(図|表|写真|資料)\d+$/);
    expect(Number.isInteger(x.pi) && x.pi >= 0 && x.pi < 40).toBe(true);
    expect(Number.isInteger(x.b) && x.b > 1000).toBe(true);
    expect(x.r).toHaveLength(4);
    for (const v of x.r) expect(v >= 0 && v <= 1).toBe(true);
    // 小さすぎる・裏返った範囲でないこと
    expect(x.r[2] - x.r[0]).toBeGreaterThan(0.1);
    expect(x.r[3] - x.r[1]).toBeGreaterThan(0.1);
    expect(x.q.length).toBeGreaterThan(0);
    for (const n of x.q) expect(Number.isInteger(n) && n >= 1 && n <= 6).toBe(true);
  });

  it('同じ大問に同じ名前の資料を2つ入れていない', () => {
    const seen = new Set();
    for (const x of all) {
      const k = x.id + '-' + x.d + '-' + x.n;
      expect(seen.has(k)).toBe(false);
      seen.add(k);
    }
  });
});
