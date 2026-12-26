import { describe, expect, it } from 'vitest';
import { canDraw, fingerScrolls, penStillDown, PEN_STALE_MS } from '../src/pen.js';

describe('書き込み：ペン・指・マウスで書けるか', () => {
  it('「読む」は、ペンでも指でもマウスでも書かない（2026-12-26 本人の希望）', () => {
    for (const pencil of [false, true]) for (const finger of [false, true]) {
      expect(fingerScrolls('read', pencil, finger)).toBe(false);
      for (const k of ['pen', 'touch', 'mouse']) expect(canDraw(k, 'read', pencil, finger)).toBe(false);
    }
  });
  it('「書く」は、ペンを使ったことのない端末では指でも書ける', () => {
    expect(fingerScrolls('write', false, false)).toBe(false);
    for (const k of ['pen', 'touch', 'mouse']) expect(canDraw(k, 'write', false, false)).toBe(true);
  });
  it('ペンを使った端末の「書く」は、指はスクロール（ペンとマウスは書ける）', () => {
    expect(fingerScrolls('write', true, false)).toBe(true);
    expect(canDraw('touch', 'write', true, false)).toBe(false);
    expect(canDraw('pen', 'write', true, false)).toBe(true);
    expect(canDraw('mouse', 'write', true, false)).toBe(true);
  });
  it('「指でも書く」を押すと指でも書ける', () => {
    expect(fingerScrolls('write', true, true)).toBe(false);
    expect(canDraw('touch', 'write', true, true)).toBe(true);
  });
});

describe('ペンを離したのを取りこぼしたとき（2026-12-26「読むなのにスクロール出来なくなった」）', () => {
  const ipad = (...kinds) => kinds.map((touchType) => ({ touchType }));
  it('iPad（touchType がわかる）：触れている点にペンがあれば書いている途中、指だけなら離している', () => {
    expect(penStillDown(ipad('stylus', 'direct'), 0, 1e9)).toBe(true);
    expect(penStillDown(ipad('direct'), Date.now(), Date.now())).toBe(false);
    expect(penStillDown(ipad('direct', 'direct'), Date.now(), Date.now())).toBe(false);
  });
  it('touchType のないブラウザ：ペンの最後の動きから少しのあいだだけ書いている途中とみなす', () => {
    const t = [{}];
    expect(penStillDown(t, 1000, 1000 + PEN_STALE_MS - 1)).toBe(true);
    expect(penStillDown(t, 1000, 1000 + PEN_STALE_MS)).toBe(false);
  });
});
