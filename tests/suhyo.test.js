// 数学の数表（src/suhyo.js）が冊子の表と同じ値・同じ形か、どの回にどの表を出すかを確かめる。
import { describe, expect, it } from 'vitest';
import { NORM, TRIG, LOG, SQRT, suhyoFor } from '../src/suhyo.js';

const norm = (z) => NORM[Math.round(z * 100)];           // 行 z の小数第1位まで・列 小数第2位
const trig = (deg, k) => TRIG[deg * 3 + { sin: 0, cos: 1, tan: 2 }[k]];
const log = (x) => LOG[Math.round(x * 100) - 100];        // x = 1.00〜9.99

describe('数表の大きさ', () => {
  it('正規分布表 36行×10、三角比 91行×3、常用対数 900、平方根 50', () => {
    expect(NORM).toHaveLength(360);
    expect(TRIG).toHaveLength(273);
    expect(LOG).toHaveLength(900);
    expect(SQRT).toHaveLength(50);
    for (const v of [...NORM, ...LOG, ...SQRT]) expect(v).toMatch(/^\d+\.\d{4}$/);
  });
});

describe('冊子・解説で確かめた値と一致する', () => {
  it('正規分布表（2024本試 47ページ・2025本試・センター試験の解説など）', () => {
    expect(norm(0)).toBe('0.0000');
    expect(norm(1.0)).toBe('0.3413');
    expect(norm(1.5)).toBe('0.4332');
    expect(norm(1.64)).toBe('0.4495');
    expect(norm(1.8)).toBe('0.4641');
    expect(norm(1.96)).toBe('0.4750');
    expect(norm(2.4)).toBe('0.4918');
    expect(norm(3.0)).toBe('0.4987');
    expect(norm(3.09)).toBe('0.4990');
    expect(norm(3.5)).toBe('0.4998');
    expect(NORM.slice(0, 10).join(' ')).toBe('0.0000 0.0040 0.0080 0.0120 0.0160 0.0199 0.0239 0.0279 0.0319 0.0359');
    expect(NORM.slice(100, 110).join(' ')).toBe('0.3413 0.3438 0.3461 0.3485 0.3508 0.3531 0.3554 0.3577 0.3599 0.3621');
  });
  it('三角比の表（2024本試 37ページ・2025追試 12ページ・2022年の解説）', () => {
    expect([trig(0, 'sin'), trig(0, 'cos'), trig(0, 'tan')]).toEqual(['0.0000', '1.0000', '0.0000']);
    expect([trig(1, 'sin'), trig(1, 'cos'), trig(1, 'tan')]).toEqual(['0.0175', '0.9998', '0.0175']);
    expect([trig(45, 'sin'), trig(45, 'cos'), trig(45, 'tan')]).toEqual(['0.7071', '0.7071', '1.0000']);
    expect([trig(89, 'sin'), trig(89, 'cos'), trig(89, 'tan')]).toEqual(['0.9998', '0.0175', '57.2900']);
    expect([trig(90, 'sin'), trig(90, 'cos'), trig(90, 'tan')]).toEqual(['1.0000', '0.0000', '―']);
    expect(trig(4, 'tan')).toBe('0.0699');
    expect(trig(5, 'tan')).toBe('0.0875');
    expect(trig(75, 'sin')).toBe('0.9659');
  });
  it('常用対数表（2025本試・2023追試の解説）', () => {
    expect(log(1.0)).toBe('0.0000');
    expect(log(1.32)).toBe('0.1206');
    expect(log(1.64)).toBe('0.2148');
    expect(log(2.0)).toBe('0.3010');
    expect(log(2.85)).toBe('0.4548');
    expect(log(3.0)).toBe('0.4771');
    expect(log(4.75)).toBe('0.6767');
    expect(log(7.0)).toBe('0.8451');
    expect(log(9.99)).toBe('0.9996');
  });
  it('平方根の表（2025追試 13ページ）', () => {
    expect(SQRT[1]).toBe('1.4142');
    expect(SQRT[2]).toBe('1.7321');
    expect(SQRT[49]).toBe('7.0711');
  });
});

describe('どの回にどの表を出すか', () => {
  const ks = (id) => suhyoFor(id).map((t) => t.k);
  it('数学ⅡB・ⅡBC はどの回も正規分布表（センターは u₀・3.0 まで、2021〜2024 は z₀・3.0 まで、2025〜 は 3.5 まで）', () => {
    expect(suhyoFor('y2015m')).toEqual([{ k: 'norm', rows: 31, v: 'u₀' }]);
    expect(suhyoFor('y2020s')).toEqual([{ k: 'norm', rows: 31, v: 'u₀' }]);
    expect(suhyoFor('y2021m')).toEqual([{ k: 'norm', rows: 31, v: 'z₀' }]);
    expect(suhyoFor('y2024s')).toEqual([{ k: 'norm', rows: 31, v: 'z₀' }]);
    expect(suhyoFor('y2026m')).toEqual([{ k: 'norm', rows: 36, v: 'z₀' }]);
    expect(suhyoFor('y2025p')).toEqual([{ k: 'norm', rows: 36, v: 'z₀' }]);
  });
  it('常用対数表は 2023追試・2025本試だけ（冊子の順に、常用対数表が先）', () => {
    expect(ks('y2023s')).toEqual(['log', 'norm']);
    expect(ks('y2025m')).toEqual(['log', 'norm']);
    expect(ks('y2023m')).toEqual(['norm']);
    expect(ks('y2025s')).toEqual(['norm']);
  });
  it('数学ⅠA は三角比の表がある回だけ（2025追試は平方根の表も）', () => {
    expect(ks('x2022m')).toEqual(['sankaku']);
    expect(ks('x2022s')).toEqual(['sankaku']);
    expect(ks('x2024m')).toEqual(['sankaku']);
    expect(ks('x2025s')).toEqual(['sankaku', 'heiho']);
    for (const id of ['x2015m', 'x2021m', 'x2021s', 'x2023m', 'x2023s', 'x2024s', 'x2025m', 'x2025p', 'x2026m', 'x2026s']) expect(ks(id)).toEqual([]);
  });
  it('数学以外の回には出さない', () => {
    for (const id of ['c2021m', 'p2015m', 'g2023s', 'k2021m', '', null, undefined]) expect(suhyoFor(id)).toEqual([]);
  });
});
