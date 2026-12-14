import { describe, expect, it } from 'vitest';
import { buildReport, yearRange } from '../src/report.js';

const empty = (name) => ({ name, unit: '問', timed: { total: 10, attempts: [] }, drill: { kind: '設問別', exams: [{ label: '2021 本試', y: 2021, total: 30, done: 0, ok: 0 }] }, fields: [], ox: { pt: 0, byField: {} }, redo: { due: 0, later: 0 } });

describe('AIに渡す学習記録', () => {
  it('年の並び', () => {
    expect(yearRange([2015, 2016, 2017, 2019, 2021, 2020, 2015])).toBe('2015〜2017、2019〜2021年');
    expect(yearRange([2020])).toBe('2020年');
    expect(yearRange([])).toBe('');
  });

  it('記録がなければそう書く', () => {
    const t = buildReport({ date: '2026-12-09', subjects: [empty('化学')], empty: ['化学'] });
    expect(t).toContain('まだ記録がありません');
    expect(t).not.toContain('## 化学');
  });

  it('科目ごとの通し・設問別・分野・根拠を書く', () => {
    const chem = {
      name: '化学', unit: '問',
      timed: { total: 10, attempts: [
        { label: '2025 本試', date: '2026-12-01', got: 78, max: 100, el: 58 * 60000, part: '' },
        { label: '2024 本試', date: '2026-11-24', got: 30, max: 40, el: 0, part: '第2問' },
      ] },
      drill: { kind: '設問別', exams: [
        { label: '2021 本試', y: 2021, total: 30, done: 30, ok: 24, first: 18 },
        { label: '2020 本試', y: 2020, total: 30, done: 10, ok: 5, first: 4 },
        { label: '2019 本試', y: 2019, total: 30, done: 0, ok: 0 },
      ] },
      fields: [
        { big: '理論', name: '化学平衡', o: 3, p: 1, x: 2, fo: 2, total: 20 },
        { big: '無機', name: '金属イオン', o: 0, p: 0, x: 0, total: 10 },
      ],
      ox: { pt: 4, byField: { 化学平衡: 3 } },
      redo: { due: 2, later: 5 },
    };
    const t = buildReport({ date: '2026-12-09', subjects: [chem, empty('物理')], empty: ['物理'] });
    expect(t).toContain('# 学習記録（共通テスト過去問演習）2026-12-09 時点');
    expect(t).toContain('記録のある科目：化学');
    expect(t).toContain('まだ記録のない科目：物理');
    expect(t).toContain('化学 今日2問・あとの予定5問');
    expect(t).toContain('解いた回：2回分 / 10回分（2025 本試・2024 本試）');
    expect(t).toContain('| 2025 本試 | 全体 | 12/1 | 78 / 100 | 78% | 58分 |');
    expect(t).toContain('| 2024 本試 | 第2問 | 11/24 | 30 / 40 | 75% | — |');
    expect(t).toContain('解いた回：2回分 / 3回分（2020〜2021年');
    expect(t).toContain('全問解き終えた回：1回分（2021 本試）');
    expect(t).toContain('解いた問：40 / 90問、最新の結果が正解：29問（73%）、初回で正解：22問（55%）');
    expect(t).toContain('| 2021 本試 | 30 / 30 | 24 | 80% | 18 |');
    expect(t).toContain('| 理論：化学平衡 | 50% | 3 / 6 | 1 | 2 | 33% | 20 |');
    expect(t).not.toContain('金属イオン');   // 解いていない分野は載せない
    expect(t).toContain('正答率の低い分野（解いた問が5問以上のもの）：化学平衡（50%）');
    expect(t).toContain('根拠が怪しかった問（△）：4問');
    expect(t).toContain('根拠に×がある問の多い分野：化学平衡（3問）');
    expect(t).not.toContain('## 物理');
  });
});
