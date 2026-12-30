// 数学の大問を〔1〕〔2〕ごとに解く（src/parts.js と、src/ink-keep.js の〔 〕のページの決まり）。2026-12-30
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PARTS, partsOf, partOf, partLabel, archTags } from '../src/parts.js';
import { pickInk, omitInk, joinPP, coverPP, restPP, mergeInk } from '../src/ink-keep.js';

const dai = (eid, n, nq, p0, np) => ({ n, qs: Array.from({ length: nq }, (_, i) => `${eid}-${n}-${i + 1}`), pages: Array.from({ length: np }, (_, i) => p0 + i) });

describe('区切りのデータ', () => {
  it('82の大問。どれも〔2〕からあとの区切りが、問もページも前より後ろ', () => {
    const ks = Object.keys(PARTS);
    expect(ks).toHaveLength(82);
    for (const k of ks) {
      expect(k).toMatch(/^[xy]20\d\d[msp]-\d$/);
      const c = PARTS[k];
      expect(c.length).toBeGreaterThan(0);
      c.forEach(([q, p], i) => {
        expect(q).toBeGreaterThan(i ? c[i - 1][0] : 1);
        expect(p).toBeGreaterThan(i ? c[i - 1][1] : -1);
      });
    }
  });
  it('数学ⅠA・ⅡB（ⅡBC）だけ（x…・y…）、追試・本試・試作問題', () => {
    expect(PARTS['x2015s-2']).toEqual([[4, 3]]);
    expect(PARTS['x2016s-2']).toEqual([[6, 5], [7, 6], [9, 8]]);
    expect(PARTS['y2025p-7']).toEqual([[2, 19]]);
    expect(PARTS['y2025m-1']).toBeUndefined();
  });
});

describe('partsOf', () => {
  it('問とページを〔 〕ごとに分ける（〔1〕は大問の最初から）', () => {
    const d = dai('x2015s', 2, 8, 2, 2);
    expect(partsOf('x2015s', d)).toEqual([
      { k: 1, qs: d.qs.slice(0, 3), pages: [2] },
      { k: 2, qs: d.qs.slice(3), pages: [3] },
    ]);
    expect(partOf('x2015s', d, 'x2015s-2-4')).toBe(2);
    expect(partOf('x2015s', d, 'x2015s-2-1')).toBe(1);
  });
  it('〔 〕が3つ以上・ページが何枚も', () => {
    const d = dai('x2016s', 2, 10, 4, 7);
    const ps = partsOf('x2016s', d);
    expect(ps.map((p) => p.qs.length)).toEqual([5, 1, 2, 2]);
    expect(ps.map((p) => p.pages)).toEqual([[4], [5], [6, 7], [8, 9, 10]]);
  });
  it('〔 〕のない大問・データと合わない区切りは null（大問ごとに解く）', () => {
    expect(partsOf('x2015s', dai('x2015s', 1, 10, 0, 2))).toBeNull();
    expect(partsOf('x2015s', dai('x2015s', 2, 3, 2, 2))).toBeNull();   /* 問が足りない */
    expect(partsOf('x2015s', dai('x2015s', 2, 8, 3, 1))).toBeNull();   /* 〔1〕のページがない */
    expect(partsOf('x2015s', null)).toBeNull();
    expect(partOf('x2015s', dai('x2015s', 1, 10, 0, 2), 'x2015s-1-1')).toBe(0);
  });
  it('見出しは〔1〕', () => {
    expect(partLabel(2)).toBe('〔2〕');
  });
});

describe('前の書き込みのしるし（archTags）', () => {
  const rec = (a, hs) => ({ a, hist: hs.map((x) => ({ a: x })) });
  it('大問ぜんぶを解き直してきたときは、前の回数がそのまましるし', () => {
    const R = { q1: rec(3, [1, 2, 3]), q2: rec(3, [1, 2, 3]) };
    expect(archTags(['q1', 'q2'], (id) => R[id] || null)).toEqual([{ tag: 1, ids: ['q1', 'q2'] }, { tag: 2, ids: ['q1', 'q2'] }]);
  });
  it('〔 〕ごとに解き直すと回数が飛ぶ：しるしは次の回数−1', () => {
    /* 大問を1回 → 〔1〕を解き直す（しるし1、〔1〕は2回目）→ 〔2〕を解き直す（しるし2、〔2〕は回数3） */
    const R = { a1: rec(2, [1, 2]), b1: rec(3, [1, 3]) };
    expect(archTags(['a1', 'b1'], (id) => R[id] || null)).toEqual([{ tag: 1, ids: ['a1'] }, { tag: 2, ids: ['b1'] }]);
  });
  it('解き直しを始めて、まだ答え合わせしていない回も数える・記録のない問は飛ばす', () => {
    const R = { q1: rec(4, [1]) };
    expect(archTags(['q1', 'q9'], (id) => R[id] || null)).toEqual([{ tag: 3, ids: ['q1'] }]);
    expect(archTags(['q9'], () => null)).toEqual([]);
  });
});

describe('〔 〕のページの書き込み', () => {
  const st = (x) => ({ c: 'k', w: 3, p: [x, 1, x, 2] });
  const ink = { 2: [st(1)], 3: [st(2), st(3)], 7: [st(4)] };
  const xs = (pages) => Object.fromEntries(Object.entries(pages).map(([k, a]) => [k, a.map((s) => s.p[0])]));
  it('pick はそのページの分、omit はそれ以外。null は全部のページ', () => {
    expect(xs(pickInk(ink, [3]))).toEqual({ 3: [2, 3] });
    expect(xs(omitInk(ink, [3]))).toEqual({ 2: [1], 7: [4] });
    expect(xs(pickInk(ink, null))).toEqual(xs(ink));
    expect(omitInk(ink, null)).toEqual({});
    expect(xs(pickInk(ink, ['2', 7]))).toEqual({ 2: [1], 7: [4] });   /* ページの番号は文字でも数でも */
  });
  it('pick と omit を合わせるともとどおり（線は消えない・増えない）', () => {
    for (const pp of [[2], [3, 7], [], [9], null]) expect(xs(mergeInk(pickInk(ink, pp), omitInk(ink, pp)))).toEqual(xs(ink));
  });
  it('もとの書き込みは変えない', () => {
    const a = pickInk(ink, [3]);
    a[3].push(st(9));
    expect(ink[3]).toHaveLength(2);
  });
  it('ページの一覧を合わせる・含まれるか・残り', () => {
    expect(joinPP([[3, 2], [2, 5]])).toEqual([2, 3, 5]);
    expect(joinPP([[3], null])).toBeNull();
    expect(coverPP([null], [4])).toBe(true);
    expect(coverPP([null], null)).toBe(true);
    expect(coverPP([[2, 3]], [3])).toBe(true);
    expect(coverPP([[2]], [3])).toBe(false);
    expect(coverPP([[2]], null)).toBe(false);   /* 大問ぜんぶを解き直すときは、全部のページにしまう番がないと含まれない */
    expect(restPP([[2]], null, [2, 3, 4])).toEqual([3, 4]);
    expect(restPP([[2], [4]], [3, 4], [2, 3, 4])).toEqual([3]);
  });
});

describe('src/app.js での使い方', () => {
  const js = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const body = (name) => { const i = js.indexOf('function ' + name + '('); return js.slice(i, js.indexOf('\n  }\n', i)); };
  it('記録と書き込みのキーは大問のまま（〔 〕ごとに分けない）', () => {
    expect(js).toContain('loadInk("b-" + eid + "-" + n)');
    expect(body('inkKeyOf')).toContain('"b-" + s.eid + "-" + s.d');
  });
  it('〔 〕ごとに解き直すときも、回数としるしは大問の回数（bTry）。しまうのはその〔 〕のページだけ', () => {
    expect(body('freshStart')).toContain('bTry(daiOf(s.eid, s.d))');
    expect(body('freshStart')).toContain('startHold(s, key, tag, pu, 0, holdPP(s))');
    expect(body('redoNow')).toContain('bTry(d)');
    expect(body('redoNow')).toContain('startHold(s, key, tag, pu, 0, holdPP(s))');
  });
  it('しまう番は今のキーを読んでから順に。しまわないページの分は今のキーに残す', () => {
    const f = body('settleHold');
    expect(f.indexOf('readInk(key, true)')).toBeGreaterThan(0);
    expect(f.indexOf('readInk(ak, true)')).toBeGreaterThan(f.indexOf('readInk(key, true)'));
    expect(f).toContain('omitInk(old, joinPP(');
    expect(f).toContain('endHold(key, b, ver, extra)');
  });
});
