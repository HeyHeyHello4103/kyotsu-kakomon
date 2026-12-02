import { describe, expect, it } from 'vitest';
import { chunkOf, flatten, readExport, safeId } from '../src/store.js';

describe('記録の置き方', () => {
  it('記録のキーから回の id を取り出して、回ごとにまとめる', () => {
    expect(chunkOf('c2017m-2-1')).toBe('c2017m');
    expect(chunkOf('c2026m-1796001429707')).toBe('c2026m');
    expect(chunkOf('k2024s-12345')).toBe('k2024s');
    expect(chunkOf('e2010m')).toBe('e2010m');
  });

  it('ドキュメントの id に使えないものを避ける', () => {
    expect(safeId('a/b')).toBe('a_b');
    expect(safeId('..')).toBe('_..');
    expect(safeId('__x__')).toBe('___x__');
    expect(safeId('q-c2021m-1-1')).toBe('q-c2021m-1-1');
  });

  it('まとめたドキュメントを記録の一覧に広げ、読めないものは飛ばす', () => {
    const memo = new Map();
    const a = flatten([{ 'c1-1-1': '{"upd":1}', 'c1-1-2': 'broken', x: 5 }, { 'c2-1-1': '[1]' }], memo);
    expect(a).toEqual([{ id: 'c1-1-1', v: { upd: 1 } }]);
    const b = flatten([{ 'c1-1-1': '{"upd":1}' }], memo);
    expect(b[0].v).toBe(a[0].v); // 同じ文字列なら読み直さない
    const c = flatten([{ 'c1-1-1': '{"upd":2}' }], memo);
    expect(c[0].v).toEqual({ upd: 2 });
  });
});

describe('取り込むファイルの確認', () => {
  it('アーティファクトから書き出した形を読む', () => {
    const r = readExport('﻿' + JSON.stringify({ v: 1, q: { 'c1-1-1': { upd: 1 } }, ink: { 'q-c1-1-1': { pages: {}, upd: 2 } } }));
    expect(r.q['c1-1-1']).toEqual({ upd: 1 });
    expect(r.ink['q-c1-1-1'].upd).toBe(2);
    expect(r.t).toEqual({});
  });

  it('おかしなものは取り込まない', () => {
    expect(() => readExport('hello')).toThrow('JSON ではありません');
    expect(() => readExport('{"a":1}')).toThrow('記録のファイルではないようです');
    const r = readExport(JSON.stringify({ q: { ok: { upd: 1 }, 'a/b': { upd: 1 }, arr: [1], str: 'x' } }));
    expect(Object.keys(r.q)).toEqual(['ok']);
  });
});
