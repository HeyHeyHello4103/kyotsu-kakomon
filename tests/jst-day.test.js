import { afterAll, describe, expect, it } from 'vitest';
import { studyDay } from '../src/today.js';
import { buildHomeSum } from '../src/home-sum.js';
import { readKyotsuSum, kyotsuState } from '../src/kyotsu-core.ts';

// 学習日は、端末の時間帯（タイムゾーン）にかかわらず日本時間の朝4時区切り（勉強ホームと同じ src/dates.ts。2026-12-29）。
// 前はこのページだけ端末の時刻の朝4時（今日のリスト）と夜0時（解いた記録の日付）で数えていたので、
// 0〜4時に解くと勉強ホームの今日やることの済みが外れ、日本時間でない端末では今日のリストが別の日になっていた。
// 解いた記録の日付（app.js の today()）も studyDay を使う。ここでは端末の時間帯を切りかえて、どこでも日本時間の端末と同じになることを確かめる。
const JST = 9 * 3600000;
/** 日本時間の 2026年 m月 d日 h:mi（1〜3月は2027年） */
const at = (m, d, h = 0, mi = 0) => Date.UTC(m >= 12 ? 2026 : 2027, m - 1, d, h, mi) - JST;
const ZONES = ['Asia/Tokyo', 'UTC', 'Europe/London', 'America/Sao_Paulo', 'America/Los_Angeles', 'Pacific/Auckland'];
const TZ0 = process.env.TZ;
afterAll(() => { process.env.TZ = TZ0; });

describe.each(ZONES)('端末の時間帯が %s でも日本時間で数える', (tz) => {
  it('時間帯を切りかえられている（テストの前提）', () => {
    process.env.TZ = tz;
    const offset = -new Date(at(12, 25, 12)).getTimezoneOffset() * 60000;
    expect(offset === JST).toBe(tz === 'Asia/Tokyo');
  });

  it('学習日は日本時間の朝4時区切り', () => {
    process.env.TZ = tz;
    expect(studyDay(at(12, 25, 12, 26))).toBe('2026-12-25');
    expect(studyDay(at(12, 26, 3, 59))).toBe('2026-12-25');
    expect(studyDay(at(12, 26, 4))).toBe('2026-12-26');
    expect(studyDay(at(1, 1, 2))).toBe('2026-12-31');
    expect(studyDay(at(1, 1, 4))).toBe('2027-01-01');
  });
});

describe('0〜4時に解いた分も、その学習日の今日やることの済みに数える', () => {
  it('解いた日とまとめの日付が同じ学習日なら、今日の数に入る', () => {
    // 12/26 1:30（日本時間）に解いた：学習日は 12/25。記録の日付（today()）もまとめの day も 12/25
    const day = studyDay(at(12, 26, 1, 30));
    expect(day).toBe('2026-12-25');
    const sum = buildHomeSum({
      day,
      subjects: [{ code: 'chem', name: '化学', kind: '設問別', drill: [{ id: 'c2024m', label: '2024 本試', y: 2024, total: 4, done: 4, today: 4, last: day }], timed: [] }],
    });
    const ks = readKyotsuSum(sum);
    expect(kyotsuState(ks, { key: 'd:c2024m', n: 4 }, day)).toMatchObject({ done: 4, isDone: true });
  });
});
