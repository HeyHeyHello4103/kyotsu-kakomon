// 採点の決まり（src/score.js）。回・問は見本で、本物の問題のデータは使わない
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { grade, itemsOf, keyState, liftRec, linked, scoreOf } from '../src/score.js';
import { nextRedo } from '../src/redo.js';

const row = (k, a, p = 0, x = {}) => ({ k, d: +k.split('-')[0], n: +k.split('-')[1], a, p, ...x });
// 第1問：1-1 と 1-2 が正解のときだけ 1-3 に点（数学の「＊」）。1-4・1-5 は順不同（各2点）。1-6・1-7 は組で4点、1-1 が 9 なら別の組合せも正解
const E = {
  id: 'e1', sel: [2, 3], seln: 1,
  dai: [{ n: 1, qs: ['q1', 'q2', 'q3', 'q4'] }, { n: 2, qs: ['q5'] }, { n: 3, qs: ['q6'] }],
  rows: [row('1-1', '1', 2), row('1-2', '2|3', 2), row('1-3', '4'), row('1-4', '5', 2), row('1-5', '6', 2), row('1-6', '7'), row('1-7', '8'), row('2-1', '1', 5), row('3-1', '1', 5)],
  groups: [{ k: ['1-3'], p: 3, req: ['1-1', '1-2'] }, { k: ['1-4', '1-5'], set: 1 }, { k: ['1-6', '1-7'], p: 4, one: 1, alts: [{ v: ['8', '7'], p: 4, if: ['1-1', '9'] }] }],
};
const q = { q1: { k: ['1-1', '1-2'] }, q2: { k: ['1-3'] }, q3: { k: ['1-4', '1-5'] }, q4: { k: ['1-6', '1-7'] } };
const ALL = { '1-1': '1', '1-2': '3', '1-3': '4', '1-4': '6', '1-5': '5', '1-6': '7', '1-7': '8' };
const sum = (P) => Object.values(q).reduce((t, x) => t + scoreOf(E, x, P).got, 0);

describe('問ごとの点（設問別・大問別）と通しの点が同じになる', () => {
  it('全部正解なら満点', () => {
    expect(sum(ALL)).toBe(15);
    expect(grade(E, ALL, [1]).sc[1]).toBe(15);
  });
  it('前の空欄が正解のときだけ点：ほかの問のマークを合わせて渡すと点が付き、その問のマークだけでは付かない', () => {
    expect(scoreOf(E, q.q2, ALL)).toEqual({ got: 3, max: 3 });
    expect(scoreOf(E, q.q2, { ...ALL, '1-2': '9' })).toEqual({ got: 0, max: 3 });
    expect(scoreOf(E, q.q2, { '1-3': '4' })).toEqual({ got: 0, max: 3 });
  });
  it('ほかの問の答えに合わせた組合せの正解', () => {
    const P = { '1-1': '9', '1-6': '8', '1-7': '7' };
    expect(scoreOf(E, q.q4, P)).toEqual({ got: 4, max: 4 });
    expect(scoreOf(E, q.q4, { ...P, '1-1': '1' })).toEqual({ got: 0, max: 4 });
    expect(keyState(E, '1-6', P)).toBe('o');
  });
  it('でたらめなマークでも、問ごとの点の合計は通しの大問の点と同じ', () => {
    let s = 3;
    const rnd = (n) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
    for (let i = 0; i < 500; i++) {
      const P = {};
      E.rows.forEach((r) => { if (rnd(5)) P[r.k] = String(1 + rnd(9)); });
      expect(sum(P)).toBe(grade(E, P, [1]).sc[1]);
    }
  });
  it('ほかの問のマークで点が変わる問だけを見つける', () => {
    expect(Object.keys(q).filter((id) => linked(E, q[id]))).toEqual(['q2', 'q4']);
  });
});

describe('色分け', () => {
  it('順不同の2つに同じ番号をマークしたら、正解の色は1つだけ（点も1つ分）', () => {
    const P = { '1-4': '5', '1-5': '5' };
    expect(scoreOf(E, q.q3, P).got).toBe(2);
    expect(['1-4', '1-5'].map((k) => keyState(E, k, P))).toEqual(['o', 'x']);
  });
  it('順不同は逆の順でも正解', () => {
    expect(['1-4', '1-5'].map((k) => keyState(E, k, ALL))).toEqual(['o', 'o']);
  });
  it('答えは合っているが、前の空欄が違って点がないときは黄', () => {
    expect(keyState(E, '1-3', { ...ALL, '1-1': '2' })).toBe('p');
  });
});

describe('選択問題', () => {
  it('マークの多い方を数え、数えた大問を ch に出す', () => {
    const g = grade(E, { '3-1': '2' }, [1, 2, 3]);
    expect(g.ch).toEqual([3]);
    expect(g.max).toBe(20);
  });
  it('正解の行の一覧は回ごとに1回だけ作る', () => {
    expect(itemsOf(E)).toBe(itemsOf(E));
  });
});

describe('低く付いた点の計算し直し（liftRec）', () => {
  const add = (d, n) => d + '+' + n;
  const rec = (o = {}) => ({ a: 1, pick: { '1-3': '4' }, done: true, sc: { got: 0, max: 3 }, hist: [{ a: 1, d: '2026-12-20', got: 0, max: 3, src: 'd', el: 90 }], f: { d: '2026-12-20', got: 0, max: 3 }, rs: { due: '2026-12-23' }, rsm: false, wr: true, memo: 'めも', ox: { 0: 'o' }, el: 90, upd: 5, ...o });
  const due = (r) => (h) => nextRedo(r.sc.got, r.sc.max, h.d, add, 0);
  it('今の点・最後の結果・初回の結果・予定だけを直し、ほかは変えない', () => {
    const r = rec();
    expect(liftRec(r, { got: 3, max: 3 }, due(r))).toBe(true);
    expect(r).toEqual({ ...rec(), sc: { got: 3, max: 3 }, hist: [{ a: 1, d: '2026-12-20', got: 3, max: 3, src: 'd', el: 90 }], f: { d: '2026-12-20', got: 3, max: 3 }, rs: null, wr: false });
    expect(liftRec(r, { got: 3, max: 3 }, due(r))).toBe(false);
  });
  it('下げることはしない・満点が違うもの・答え合わせ前は触らない', () => {
    for (const [r, sc] of [[rec({ sc: { got: 3, max: 3 } }), { got: 0, max: 3 }], [rec(), { got: 4, max: 4 }], [rec({ done: false }), { got: 3, max: 3 }]]) {
      const b = JSON.stringify(r);
      expect(liftRec(r, sc, due(r))).toBe(false);
      expect(JSON.stringify(r)).toBe(b);
    }
  });
  it('2回目以降は前の回の結果と初回を変えない。手で決めた予定も変えない', () => {
    const h0 = { a: 1, d: '2026-12-01', got: 0, max: 3, src: 'd' };
    const r = rec({ a: 2, hist: [h0, { a: 2, d: '2026-12-20', got: 0, max: 3, src: 'd' }], f: { d: '2026-12-01', got: 0, max: 3 }, rsm: true });
    liftRec(r, { got: 3, max: 3 }, due(r));
    expect(r.hist).toEqual([h0, { a: 2, d: '2026-12-20', got: 3, max: 3, src: 'd' }]);
    expect(r.f.got).toBe(0);
    expect(r.rs).toEqual({ due: '2026-12-23' });
  });
});

describe('src/app.js での使い方', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  it('設問別・大問別の答え合わせは、同じ大問のマークを合わせて渡す', () => {
    expect(app).toContain('gradeRec(s.qid, daiPicks(s.eid, s.d, [s.qid]), tmFinish());');
    expect(app).toContain('P = daiPicks(s.eid, s.d, ids);');
    expect(app).not.toMatch(/qScore\([^)]*\.pick\)/);
  });
});
