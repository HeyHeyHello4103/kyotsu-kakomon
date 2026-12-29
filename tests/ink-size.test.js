// 書き込みを保存先に送れる大きさ（src/ink-size.js）
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { INK_EXTRA, INK_MAX_BYTES, inkBytes, inkFits, utf8Len } from '../src/ink-size.js';

describe('書き込みの大きさ', () => {
  it('UTF-8 のバイト数で数える', () => {
    expect(utf8Len('abc')).toBe(3);
    expect(utf8Len('é')).toBe(2);
    expect(utf8Len('あ')).toBe(3);
    expect(utf8Len('😀')).toBe(4);
    expect(utf8Len('')).toBe(0);
  });
  it('JSON の文字列に名前などの分を足した大きさ', () => {
    const body = { pages: { 0: [{ c: 'k', w: 5, p: [1, 2, 3, 4] }] }, upd: 1 };
    expect(inkBytes(body)).toBe(JSON.stringify(body).length + INK_EXTRA);
  });
  it('Firestore の上限（1 MiB）より小さく、名前などの分を残している', () => {
    // users/{28文字の uid}/kakomon_ink/{キー} の名前と j・upd・32 バイトを足しても 1 MiB を超えない
    const name = ['users', 'x'.repeat(28), 'kakomon_ink', 't-' + 'x'.repeat(40)].reduce((a, s) => a + s.length + 1, 0) + 16;
    expect(INK_MAX_BYTES - INK_EXTRA + name + 2 + 1 + 4 + 8 + 32).toBeLessThan(1048576);
    // 前の上限（JSON の文字数 240000）の4倍より多く書ける
    expect(INK_MAX_BYTES - INK_EXTRA).toBeGreaterThan(240000 * 4);
  });
  it('上限の境目', () => {
    const mk = (n) => ({ pages: { 0: [{ c: 'k', w: 5, p: [] }] }, upd: 1, x: 'a'.repeat(n) });
    const base = inkBytes(mk(0));
    expect(inkFits(mk(INK_MAX_BYTES - base))).toBe(true);
    expect(inkFits(mk(INK_MAX_BYTES - base + 1))).toBe(false);
  });
});

describe('入りきらない書き込みは、この端末に残す（src/app.js）', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const save = app.slice(app.indexOf('function saveInk(key){'), app.indexOf('function sendInk(key){'));
  const send = app.slice(app.indexOf('function sendInk(key){'), app.indexOf('function checkInk(key){'));
  it('文字数 240000 で止めない', () => {
    expect(app).not.toContain('240000');
  });
  it('入りきらないときは保存先に送らず、端末に書く', () => {
    const big = save.slice(save.indexOf('if (!inkFits(body))'), save.indexOf('return sendInk(key);'));
    expect(save.indexOf('cpSet("ktx:ink:" + key, body)')).toBeGreaterThan(0);   // 端末には、大きさにかかわらず先に書く
    expect(save.indexOf('cpSet("ktx:ink:" + key, body)')).toBeLessThan(save.indexOf('if (!inkFits(body))'));
    expect(big).toContain('return Promise.resolve("local");');
    expect(save).not.toContain('collection("ink")');
    // 保存先に送る処理（sendInk）でも、送る前に確かめる（端末に残っていた控え・合わせて大きくなった分）
    const set = send.indexOf('S.db.collection("ink").doc(key).set(');
    expect(send.indexOf('!inkFits(L)')).toBeGreaterThan(0);
    expect(send.indexOf('!inkFits(L)')).toBeLessThan(set);
    expect(send.indexOf('!inkFits(c)')).toBeLessThan(set);
  });
});
