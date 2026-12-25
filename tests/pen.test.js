import { describe, expect, it } from 'vitest';
import { canDraw, fingerScrolls } from '../src/pen.js';

describe('書き込み：ペン・指・マウスで書けるか', () => {
  it('「読む」はペンだけ', () => {
    for (const pencil of [false, true]) {
      expect(canDraw('pen', 'read', pencil, false)).toBe(true);
      expect(canDraw('touch', 'read', pencil, true)).toBe(false);
      expect(canDraw('mouse', 'read', pencil, true)).toBe(false);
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
