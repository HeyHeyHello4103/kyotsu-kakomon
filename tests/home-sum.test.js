import { describe, expect, it } from 'vitest';
import { buildHomeSum, pickNext } from '../src/home-sum.js';

const d = (id, y, total, done, today = 0, last = '') => ({ id, label: y + ' 本試', y, total, done, today, last });
const tm = (id, y, done, today = 0, last = '') => ({ id, label: y + ' 本試', y, total: 5, done, today, last });
const subj = (drill, timed = []) => ({ name: '物理', kind: '設問別', drill, timed });

describe('勉強ホームに渡すまとめ', () => {
  it('次の回：解いた回のうちいちばん新しい回の次', () => {
    expect(pickNext([{ worked: true }, { worked: false, last: '2026-12-01' }, { worked: true }, { worked: false }])).toBe(3);
  });
  it('最新まで解いたら、その前でいちばん近い回', () => {
    expect(pickNext([{ worked: false }, { worked: true }, { worked: false }, { worked: true }])).toBe(2);
  });
  it('解いた回がなければ、いちばん最近解いた回', () => {
    expect(pickNext([{ worked: false, last: '2026-12-01' }, { worked: false, last: '2026-12-05' }, { worked: false }])).toBe(1);
  });

  it('設問別：半分より多く解いた回を「解いた回」にする（1問だけの回には引っぱられない）', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([d('p19', 2019, 20, 20, 0, '2026-12-01'), d('p20', 2020, 20, 0), d('p21', 2021, 20, 1, 0, '2026-12-05')])] });
    expect(s.items).toEqual([{ k: 'd:p20', l: '共テ 物理 2020 本試（設問別）', u: '問', n: 20, t: 0, c: 1 }]);
  });

  it('記録のない科目・解き方は候補を出さない', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([d('p19', 2019, 20, 0), d('p20', 2020, 20, 0)], [tm('t25', 2025, false)])] });
    expect(s.items).toEqual([]);
  });

  it('通し：1回分を解き終えた回の次。今日解いた回も入れる', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([], [tm('t24', 2024, true, 0, '2026-11-01'), tm('t25', 2025, false, 2, '2026-12-11'), tm('t26', 2026, false)])] });
    expect(s.items).toEqual([{ k: 't:t25', l: '共テ 物理 2025 本試（通し）', u: '大問', n: 5, t: 2, c: 1 }]);
  });

  it('今日解いた回は、候補でなくても入れる（c:0）', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([d('p19', 2019, 20, 20, 20, '2026-12-11'), d('p20', 2020, 20, 0)])] });
    expect(s.items.map((x) => [x.k, x.c, x.t])).toEqual([['d:p20', 1, 0], ['d:p19', 0, 20]]);
    expect(s).toMatchObject({ v: 1, day: '2026-12-11' });
  });
});

import { withSubject } from '../src/home-sum.js';
describe('withSubject', () => {
  it('回の名前に科目名があれば重ねない', () => {
    expect(withSubject('地理', '2024 本試 地理B')).toBe('2024 本試 地理B');
    expect(withSubject('政治・経済（公共，政治・経済を含む）', '2021 本試 政治・経済')).toBe('2021 本試 政治・経済');
  });
  it('なければ括弧を外した科目名を前に付ける', () => {
    expect(withSubject('物理', '2020 本試')).toBe('物理 2020 本試');
    expect(withSubject('政治・経済（公共，政治・経済を含む）', '2025 試作問題')).toBe('政治・経済 2025 試作問題');
  });
});

describe('大問ごとの目安と解いたか', () => {
  it('dais があれば ds に入れる（w・t は 1/0、m は1分以上の整数）', () => {
    const e = { ...tm('t25', 2025, false, 1, '2026-12-11'), dais: [{ n: 1, m: 12.4, w: true, t: true }, { n: 2, m: 0, w: false, t: false }] };
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([], [e])] });
    expect(s.items[0].ds).toEqual([{ n: 1, m: 12, w: 1, t: 1 }, { n: 2, m: 1, w: 0, t: 0 }]);
  });
  it('dais がなければ ds は付けない', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([], [tm('t25', 2025, false, 1, '2026-12-11')])] });
    expect('ds' in s.items[0]).toBe(false);
  });
  it('今日の解き直し：科目ごとに1つ（c:1）。n は数、t は今日解き直した数', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [{ code: 'geo', name: '地理総合，地理探究（地理A・B）', kind: '設問別', drill: [], timed: [], redo: [{ n: 3, m: 1.6, w: false, t: true }, { n: 7, m: 2, w: false, t: false }] }] });
    expect(s.items).toEqual([{ k: 'r:geo', l: '共テ 地理総合，地理探究（解き直し）', u: '問', n: 2, t: 1, c: 1, ds: [{ n: 3, m: 2, w: 0, t: 1 }, { n: 7, m: 2, w: 0, t: 0 }] }]);
  });
  it('解き直しがなければ出さない。大問別の科目は単位が大問', () => {
    expect(buildHomeSum({ day: '2026-12-11', subjects: [{ code: 'jp', name: '国語', kind: '大問別', drill: [], timed: [], redo: [] }] }).items).toEqual([]);
    expect(buildHomeSum({ day: '2026-12-11', subjects: [{ code: 'jp', name: '国語', kind: '大問別', drill: [], timed: [], redo: [{ n: 1, m: 20, w: false, t: false }] }] }).items[0].u).toBe('大問');
  });
});

describe('科目と年度から選ぶ一覧（cat）', () => {
  it('科目ごとにすべての回を入れる（w：まだ0・途中1・解いた2、大問ごとは文）', () => {
    const p20 = { ...d('p20', 2020, 20, 3, 0, '2026-12-01'), dais: [{ n: 1, m: 12, w: true, t: false }, { n: 2, m: 9.6, w: false, t: false }] };
    const s = buildHomeSum({ day: '2026-12-11', subjects: [{ ...subj([d('p19', 2019, 20, 20, 0, '2026-11-01'), p20, d('p21', 2021, 20, 0)], [tm('t25', 2025, false)]), code: 'butsuri' }] });
    expect(s.cat).toEqual([
      {
        s: 'butsuri',
        n: '物理',
        u: '問',
        ex: [
          { k: 'd:p19', l: '共テ 物理 2019 本試（設問別）', e: '2019 本試', y: 2019, g: 'd', n: 20, w: 2 },
          { k: 'd:p20', l: '共テ 物理 2020 本試（設問別）', e: '2020 本試', y: 2020, g: 'd', n: 20, w: 1, d: '1:12:1:0,2:10:0:0' },
          { k: 'd:p21', l: '共テ 物理 2021 本試（設問別）', e: '2021 本試', y: 2021, g: 'd', n: 20, w: 0 },
          { k: 't:t25', l: '共テ 物理 2025 本試（通し）', e: '2025 本試', y: 2025, g: 't', n: 5, w: 0 },
        ],
      },
    ]);
  });
  it('回のない科目は入れない', () => {
    const s = buildHomeSum({ day: '2026-12-11', subjects: [subj([])] });
    expect(s.cat).toEqual([]);
  });
});
