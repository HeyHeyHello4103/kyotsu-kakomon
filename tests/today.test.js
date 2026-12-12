import { describe, expect, it } from 'vitest';
import { buildHomeSum } from '../src/home-sum.js';
import { daiText, kyotsuPlan, kyotsuState, readTodayKy, studyDay, todayRows } from '../src/today.js';

const at = (y, mo, d, h, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

describe('学習日（朝4時区切り）', () => {
  it('4時より前は前の日', () => {
    expect(studyDay(at(2026, 12, 12, 3, 59))).toBe('2026-12-11');
    expect(studyDay(at(2026, 12, 12, 4, 0))).toBe('2026-12-12');
    expect(studyDay(at(2027, 1, 1, 2))).toBe('2026-12-31');
  });
});

describe('今日のリストから共通テストの項目を読む', () => {
  const raw = {
    items: [
      { id: 'k1', k: 'kako', set: 's', y: 2015, label: '東大 物理 2015' },
      { id: 'kt:d:g2019m', k: 'kyotsu', key: 'd:g2019m', label: '共テ 2019 本試 地理B（設問別）', u: '問', n: 30, mins: 30 },
      { id: 'f1', k: 'free', t: '共テ国語・物理の解き直し', done: true },
      { id: 'f2', k: 'free', t: '英語の予習', done: false },
      { id: 'kt:r:chiri', k: 'kyotsu', key: 'r:chiri', label: '共テ 地理（解き直し）', u: '問', n: 12 },
      { id: 'kt:r:chiri', k: 'kyotsu', key: 'r:chiri', label: '重複', u: '問', n: 1 },
      { id: 'bad', k: 'kyotsu' },
    ],
    meta: { 'kt:r:chiri': { p: 1 }, f1: { m: 45, p: 2 } },
  };

  it('共通テストの回・解き直しと「共テ」で始まる自分で書いた項目だけ。朝に決めた順番を先に', () => {
    const L = readTodayKy(raw);
    expect(L.map((e) => e.id)).toEqual(['kt:r:chiri', 'f1', 'kt:d:g2019m']);
    expect(L[0]).toMatchObject({ k: 'kyotsu', label: '共テ 地理（解き直し）', p: 1 });
    expect(L[1]).toMatchObject({ k: 'free', done: true, mins: 45, p: 2 });
    expect(L[2]).toMatchObject({ mins: 30, n: 30 });
  });

  it('形が違えば空', () => {
    expect(readTodayKy(null)).toEqual([]);
    expect(readTodayKy({ items: 'x' })).toEqual([]);
  });
});

describe('ノルマと済み（勉強ホームと同じ決まり）', () => {
  const ds = [
    { n: 1, m: 12, w: true, t: false },
    { n: 2, m: 10, w: false, t: false },
    { n: 3, m: 10, w: false, t: false },
    { n: 4, m: 15, w: false, t: false },
  ];
  it('まだ解いていない大問を先に、時間の1割増しまで', () => {
    expect(kyotsuPlan(ds, 20)).toEqual([2, 3]);
    expect(kyotsuPlan(ds, 5)).toEqual([2]);
    expect(daiText([2, 3])).toBe('第2〜3問');
    expect(daiText([1, 3])).toBe('第1・3問');
  });

  const sum = { day: '2026-12-12', items: [{ k: 'd:x', n: 8, t: 2, ds: ds.map((d, i) => ({ ...d, t: i === 1 })) }], cat: [{ ex: [{ k: 't:y', n: 3, d: '1:20:1:0,2:20:0:0,3:20:0:0' }] }] };
  it('時間を入れていれば、ノルマの数だけ今日解いたら済み', () => {
    const st = kyotsuState(sum, { key: 'd:x', n: 8, mins: 20 }, '2026-12-12');
    expect(st).toMatchObject({ plan: [2, 3], need: 2, done: 1, isDone: false });
    const st2 = kyotsuState(sum, { key: 'd:x', n: 8, mins: 10 }, '2026-12-12');
    expect(st2).toMatchObject({ plan: [2], isDone: true });
  });
  it('まとめの日付が学習日でなければ今日はまだ0（0〜4時はホームと同じく次の日の分）', () => {
    const st = kyotsuState(sum, { key: 'd:x', n: 8, mins: 10 }, '2026-12-13');
    expect(st).toMatchObject({ done: 0, isDone: false });
  });
  it('時間を入れていなければ、回の全部で数える。cat だけの回も大問は出せる', () => {
    expect(kyotsuState(sum, { key: 'd:x', n: 8 }, '2026-12-12')).toMatchObject({ plan: null, need: 8, done: 2, isDone: false });
    expect(kyotsuState(sum, { key: 't:y', n: 3, mins: 40 }, '2026-12-12')).toMatchObject({ plan: [2, 3], done: 0 });
  });

  it('行の文と開く所', () => {
    const list = readTodayKy({
      items: [
        { id: 'a', k: 'kyotsu', key: 'd:x', label: '共テ 化学 2019 本試（設問別）', u: '問', n: 8, mins: 20 },
        { id: 'b', k: 'kyotsu', key: 'r:chem', label: '共テ 化学（解き直し）', u: '問', n: 5 },
        { id: 'c', k: 'free', t: '共テ 国語の音読' },
      ],
    });
    const rows = todayRows(list, sum, '2026-12-12', (eid) => (eid === 'x' ? 'chem' : ''));
    expect(rows[0]).toMatchObject({ sub: '第2〜3問（2大問）・ 今日 1/2 大問', done: false, open: { s: 'chem', eid: 'x', dai: 3, timed: false } });
    expect(rows[1]).toMatchObject({ sub: 'ホームで時間を入れると問題数が出ます ・ 0/5 問', open: { s: 'chem', review: true } });
    expect(rows[2]).toMatchObject({ done: false, open: null });
  });
});

describe('このページのまとめと組み合わせる', () => {
  it('buildHomeSum の結果から今日解いた数を数える', () => {
    const model = {
      day: '2026-12-12',
      subjects: [
        {
          code: 'chem',
          name: '化学',
          kind: '設問別',
          drill: [{ id: 'c2019m', label: '2019 本試', y: 2019, total: 4, done: 4, today: 4, last: '2026-12-12', dais: [{ n: 1, m: 10, w: true, t: true }, { n: 2, m: 10, w: true, t: true }] }],
          timed: [],
          redo: [],
        },
      ],
    };
    const sum = buildHomeSum(model);
    const st = kyotsuState(sum, { key: 'd:c2019m', n: 4 }, '2026-12-12');
    expect(st).toMatchObject({ done: 4, isDone: true });
    const st2 = kyotsuState(sum, { key: 'd:c2019m', n: 4, mins: 10 }, '2026-12-12');
    expect(st2).toMatchObject({ plan: [1], isDone: true });
  });
});
