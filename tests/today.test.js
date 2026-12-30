import { describe, expect, it } from 'vitest';
import { buildHomeSum } from '../src/home-sum.js';
import { daiText, kyotsuBrowse, kyotsuEntry, kyotsuPlan, kyotsuState, minsDigits, minsOk, newTodayDoc, pickSum, pickText, readTodayKy, studyDay, todayAdd, todayRemove, todayRows, todaySetMins, yearHead, kyYearGroups, kyCatGroups, yearState } from '../src/today.js';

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

  // buildHomeSum が書く形（items・cat の回には名前 l、cat には科目名 n がある）
  const sum = { day: '2026-12-12', items: [{ k: 'd:x', l: '共テ 化学 2024 本試（設問別）', n: 8, t: 2, ds: ds.map((d, i) => ({ ...d, t: i === 1 })) }], cat: [{ s: 'chem', n: '化学', ex: [{ k: 't:y', l: '共テ 化学 2023 本試（通し）', g: 't', n: 3, d: '1:20:1:0,2:20:0:0,3:20:0:0' }] }] };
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
    expect(rows[1]).toMatchObject({ sub: '時間を入れると問題数が出ます ・ 0/5 問', open: { s: 'chem', review: true } });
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

describe('このページから今日のリストに足す（勉強ホームの「＋ 追加」の共通テストと同じ）', () => {
  const sum = buildHomeSum({
    day: '2026-12-12',
    subjects: [
      {
        code: 'geo', name: '地理', kind: '設問別',
        drill: [
          { id: 'g2019', label: '2019 本試', y: 2019, total: 30, done: 30, today: 0, last: '2026-12-01' },
          { id: 'g2020', label: '2020 本試', y: 2020, total: 30, done: 3, today: 0, last: '2026-12-02' },
          { id: 'g2021', label: '2021 本試', y: 2021, total: 30, done: 0, today: 0, last: '' },
        ],
        timed: [{ id: 'g2022', label: '2022 本試', y: 2022, total: 6, done: false, today: 0, last: '', dais: [{ n: 1, m: 12, w: false, t: false }] }],
        redo: [{ n: 1, m: 2, w: false, t: false }],
      },
      { code: 'jp', name: '国語', kind: '大問別', drill: [{ id: 'j2020', label: '2020 本試', y: 2020, total: 5, done: 0, today: 0, last: '' }], timed: [], redo: null },
    ],
  });

  it('科目ごとに、おすすめ（解き直しが先）と年度（新しい順・通しは別）', () => {
    const B = kyotsuBrowse(pickSum(sum), []);
    expect(B.map((b) => b.s)).toEqual(['geo', 'jp']);
    const geo = B[0];
    expect(geo.pick.map((c) => c.k)).toEqual(['r:geo', 'd:g2020']);
    expect(geo.pick.map(pickText)).toEqual(['解き直し', '次の回 2020 本試']);
    expect(geo.modes.map((m) => m.tag)).toEqual(['設問別', '通し']);
    expect(geo.modes[0].list.map((it) => it.k)).toEqual(['d:g2021', 'd:g2020', 'd:g2019']);
    expect(geo.modes[0].list.map(yearState)).toEqual(['', '次の回', '解いた']);
    expect(B[1].modes[0].tag).toBe('大問別');
  });

  it('入っている回はおすすめから消え、年度には「入っています」', () => {
    const B = kyotsuBrowse(pickSum(sum), ['kt:d:g2020']);
    expect(B[0].pick.map((c) => c.k)).toEqual(['r:geo']);
    const it = B[0].modes[0].list.find((x) => x.k === 'd:g2020');
    expect(it.have).toBe(true);
    expect(yearState(it)).toBe('入っています');
  });

  it('項目の形は勉強ホームの kyotsuEntry と同じ', () => {
    const it = pickSum(sum).items.find((x) => x.k === 't:g2022');
    expect(kyotsuEntry(it)).toEqual({ id: 'kt:t:g2022', k: 'kyotsu', key: 't:g2022', label: '共テ 地理 2022 本試（通し）', u: '大問', n: 6 });
    expect(yearHead('2024 本試 地理B')).toEqual(['2024 本試', '地理B']);
    expect(yearHead('2024')).toEqual(['2024', '']);
  });

  it('足す：ほかの欄は変えない。もう入っていれば書かない。リストがなければホームの空の日と同じ形', () => {
    const en = { id: 'kt:d:g2020', k: 'kyotsu', key: 'd:g2020', label: 'x', u: '問', n: 30 };
    const raw = { items: [{ id: 'free:1', k: 'free', t: 'a', done: true }], hide: ['h'], meta: { 'free:1': { p: 1 } }, off: { sig: 's', took: [], skip: false, fix: true } };
    expect(todayAdd(raw, en)).toEqual({ items: [raw.items[0], en] });
    expect(todayAdd({ items: [en] }, en)).toBe(null);
    expect(todayAdd(null, en)).toEqual({ items: [en] });
    expect(newTodayDoc([en], 5)).toEqual({ items: [en], hide: [], show: [], off: { sig: '', took: [], skip: false, fix: false }, meta: {}, snap: [], at: 5 });
  });

  it('時間：1〜480分。共通テストの項目だけ', () => {
    const raw = { items: [{ id: 'kt:r:geo', k: 'kyotsu', key: 'r:geo', label: 'x', u: '問', n: 3 }, { id: 'f', k: 'free', t: '共テ', done: false }] };
    expect(todaySetMins(raw, 'kt:r:geo', 40).items[0].mins).toBe(40);
    expect(todaySetMins(raw, 'kt:r:geo', 999).items[0].mins).toBe(480);
    expect('mins' in todaySetMins({ items: [{ ...raw.items[0], mins: 30 }] }, 'kt:r:geo', undefined).items[0]).toBe(false);
    expect(todaySetMins(raw, 'f', 10)).toBe(null);
    expect(minsDigits('４５分')).toBe('45');
    expect(minsDigits('12345')).toBe('123');
    expect(minsOk('0')).toBe(undefined);
    expect(minsOk('480')).toBe(480);
    expect(minsOk('481')).toBe(undefined);
  });

  it('外す：meta のその行も消す（勉強ホームの × と同じ）。自分で書いた項目は外さない', () => {
    const raw = { items: [{ id: 'kt:r:geo', k: 'kyotsu', key: 'r:geo' }, { id: 'f', k: 'free', t: 'a' }], meta: { 'kt:r:geo': { p: 2 }, f: { p: 1 } } };
    expect(todayRemove(raw, 'kt:r:geo')).toEqual({ items: [raw.items[1]], meta: { f: { p: 1 } } });
    expect(todayRemove(raw, 'f')).toBe(null);
  });
});

describe('年度のボタンを本試・追試ごとに（勉強ホームの kyYearGroups と同じ）', () => {
  const mk = (e) => ({ l: '共テ ' + e, e });
  it('本試・追試・ほかの試験の順にまとめ、年度だけにする。i は元の番号', () => {
    const g = kyYearGroups([mk('2026 追試 地理総合，地理探究'), mk('2026 本試 地理総合，地理探究'), mk('2025 試作問題'), mk('2025 追試'), mk('2025 本試'), mk('2024 本試 地理B')]);
    expect(g.map((x) => x.tag)).toEqual(['本試', '追試', '試作問題']);
    expect(g[0].cells.map((c) => [c.year, c.sub, c.i])).toEqual([
      ['2026', '', 1],
      ['2025', '', 4],
      ['2024', '', 5],
    ]);
    expect(g[1].cells.map((c) => [c.year, c.i])).toEqual([
      ['2026', 0],
      ['2025', 3],
    ]);
  });
  it('同じ試験に同じ年度が2つあるときだけ科目名を残す', () => {
    const g = kyYearGroups([mk('2021 本試 化学'), mk('2021 本試 化学基礎'), mk('2020 本試 化学')]);
    expect(g[0].cells.map((c) => [c.year, c.sub])).toEqual([
      ['2021', '化学'],
      ['2021', '化学基礎'],
      ['2020', ''],
    ]);
  });
  it('「年度 試験」の形でない名前は最後の「その他」に、名前のまま', () => {
    const g = kyYearGroups([{ l: 'サンプル問題' }, mk('2019 本試 国語')]);
    expect(g.map((x) => x.tag)).toEqual(['本試', 'その他']);
    expect(g[1].cells[0]).toMatchObject({ year: 'サンプル問題', sub: '', i: 0 });
  });
  it('状態の文', () => {
    expect(yearState({ have: true, c: true })).toBe('入っています');
    expect(yearState({ c: true })).toBe('次の回');
    expect(yearState({ w: 2 })).toBe('解いた');
    expect(yearState({ w: 1 })).toBe('途中');
    expect(yearState({})).toBe('');
  });
});

describe('kyCatGroups（「＋ 追加」の科目を教科にまとめる）', () => {
  it('ページの上の段と同じ並び・名前。科目のない教科は出さず、知らない科目は後ろに', () => {
    const B = [{ s: 'math2', n: '数学ⅡBC' }, { s: 'koku', n: '国語' }, { s: 'zzz', n: '何か' }, { s: 'math1', n: '数学ⅠA' }, { s: 'eigo', n: '英語リーディング' }];
    expect(kyCatGroups(B)).toEqual([
      { c: 'koku', n: '国語', subs: [{ s: 'koku', n: '国語' }] },
      { c: 'eng', n: '英語', subs: [{ s: 'eigo', n: 'リーディング' }] },
      { c: 'math', n: '数学', subs: [{ s: 'math1', n: '数学ⅠA' }, { s: 'math2', n: '数学ⅡBC' }] },
      { c: 'x:zzz', n: '何か', subs: [{ s: 'zzz', n: '何か' }] },
    ]);
    expect(kyCatGroups(null)).toEqual([]);
  });
});

import { readOffer, offerSig, readOff, offerLeft, matchKyOffer, isKyOfferText, kyOfferRows, kyOfferQuota, todayDecide } from '../src/today.js';

describe('毎朝の Claude の案をこのページでも決める（勉強ホームと同じ返事の形）', () => {
  const day = '2026-12-13';
  const ds = [
    { n: 1, m: 15, w: false, t: false },
    { n: 2, m: 15, w: false, t: false },
    { n: 3, m: 20, w: false, t: false },
  ];
  const sum = {
    day,
    items: [
      { k: 'd:k2020', l: '共テ 2020 本試 国語（大問別）', u: '大問', n: 3, t: 0, c: 1, ds },
      { k: 'r:chiri', l: '共テ 地理（解き直し）', u: '問', n: 40, t: 0, c: 1, ds: Array.from({ length: 40 }, (_, i) => ({ n: i + 1, m: 2, w: true, t: false })) },
    ],
    cat: [],
  };
  const ps = pickSum(sum);
  const offer = readOffer({ day, items: ['和文英訳 東大', '共テ 2020 本試 国語（大問別）', '共テ地理の解き直し', '共テ 物理の復習（苦手だけ）'], mins: [30, 0, 0, 0] });
  const mk = () => 'fX';

  it('案を読む（形が違うところは捨てる）', () => {
    expect(readOffer({ day, items: ['  a  b ', 'a b', 3, ''] })).toEqual({ day, items: ['a b'], mins: [null], note: '' });
    expect(readOffer({ day, items: [] })).toBeNull();
    expect(offerSig(offer).split('\n')[0]).toBe(day);
  });

  it('共通テストの行だけをここに出す（回の名前・科目が1つの解き直し・「共テ」の復習の文）', () => {
    expect(matchKyOffer('共テ地理の解き直し', ps)?.k).toBe('r:chiri');
    expect(matchKyOffer('共テ 物理の復習（苦手だけ）', ps)).toBeNull();
    expect(isKyOfferText('共テ 物理の復習（苦手だけ）', ps)).toBe(true);
    expect(isKyOfferText('和文英訳 東大', ps)).toBe(false);
    expect(kyOfferRows(offer, null, day, ps).map((r) => r.t)).toEqual(['共テ 2020 本試 国語（大問別）', '共テ地理の解き直し', '共テ 物理の復習（苦手だけ）']);
    expect(kyOfferRows(offer, null, '2026-12-14', ps)).toEqual([]);
  });

  it('時間を入れるとノルマが出る', () => {
    expect(kyOfferQuota(sum, ps.items[0], 30, day)).toBe('第1〜2問（2大問）');
    expect(kyOfferQuota(sum, ps.items[1], 20, day)).toBe('11問');
    expect(kyOfferQuota(sum, null, 20, day)).toBeNull();
  });

  it('決めると、勉強ホームと同じ形の項目と返事を書く。共テ以外の行が残るので fix にはしない', () => {
    const picks = [
      { t: '共テ 2020 本試 国語（大問別）', yes: true, mins: '30' },
      { t: '共テ地理の解き直し', yes: false, mins: '' },
      { t: '共テ 物理の復習（苦手だけ）', yes: true, mins: '20' },
    ];
    const w = todayDecide(null, offer, picks, day, ps, mk);
    expect(w.items).toEqual([
      { id: 'kt:d:k2020', k: 'kyotsu', key: 'd:k2020', label: '共テ 2020 本試 国語（大問別）', u: '大問', n: 3, mins: 30 },
      { id: 'fX2', k: 'free', t: '共テ 物理の復習（苦手だけ）', done: false },
    ]);
    expect(w.meta).toEqual({ 'kt:d:k2020': { p: 1 }, fX2: { m: 20, p: 2 } });
    expect(w.off).toEqual({ sig: offerSig(offer), took: ['共テ 2020 本試 国語（大問別）', '共テ 物理の復習（苦手だけ）'], no: ['共テ地理の解き直し'], skip: false, fix: false });
    // 答えた行はもう出ない。共テ以外の行は勉強ホームに残る
    const raw = { ...newTodayDoc(w.items, 1), meta: w.meta, off: w.off };
    expect(kyOfferRows(offer, raw, day, ps)).toEqual([]);
    expect(offerLeft(offer, day, readOff(raw))).toEqual(['和文英訳 東大']);
    // 同じ案にもう一度は書かない
    expect(todayDecide(raw, offer, picks, day, ps, mk)).toBeNull();
  });

  it('案が全部共テなら、全部答えたところで決めたことにする（全部×なら skip）', () => {
    const o2 = readOffer({ day, items: ['共テ 2020 本試 国語（大問別）', '共テ地理の解き直し'] });
    const w = todayDecide(null, o2, [{ t: o2.items[0], yes: false }, { t: o2.items[1], yes: false }], day, ps, mk);
    expect(w.off).toMatchObject({ fix: true, skip: true, took: [] });
    expect(w.items).toEqual([]);
  });

  it('もう入っている回は、入れた時間に入れ替える。勉強ホームで決めた後は書かない', () => {
    const raw = { items: [{ id: 'kt:d:k2020', k: 'kyotsu', key: 'd:k2020', label: 'x', u: '大問', n: 3, mins: 10 }], meta: {}, off: { sig: '', took: [], skip: false, fix: false } };
    const w = todayDecide(raw, offer, [{ t: '共テ 2020 本試 国語（大問別）', yes: true, mins: '40' }], day, ps, mk);
    expect(w.items).toHaveLength(1);
    expect(w.items[0].mins).toBe(40);
    const fixed = { ...raw, off: { sig: offerSig(offer), took: [], skip: false, fix: true } };
    expect(kyOfferRows(offer, fixed, day, ps)).toEqual([]);
    expect(todayDecide(fixed, offer, [{ t: '共テ地理の解き直し', yes: true }], day, ps, mk)).toBeNull();
  });
});

import { kyOwnRows, todayDecideKy, readKyOff } from '../src/today.js';

describe('共通テスト専用の毎朝の案（kyoffer。勉強ホームの案とは別）', () => {
  const day = '2026-12-13';
  const ds = [
    { n: 1, m: 15, w: false, t: false },
    { n: 2, m: 15, w: false, t: false },
    { n: 3, m: 20, w: false, t: false },
  ];
  const sum = {
    day,
    items: [
      { k: 'd:k2020', l: '共テ 2020 本試 国語（大問別）', u: '大問', n: 3, t: 0, c: 1, ds },
      { k: 'r:chiri', l: '共テ 地理（解き直し）', u: '問', n: 40, t: 0, c: 1, ds: Array.from({ length: 40 }, (_, i) => ({ n: i + 1, m: 2, w: true, t: false })) },
    ],
    cat: [],
  };
  const ps = pickSum(sum);
  const kyo = readOffer({ day, items: ['共テ 地理（解き直し）', '共テ 2020 本試 国語（大問別）', '共テ 2019 本試 数学（通し）'], mins: [20, 30, 60] });

  it('候補と合う行だけを、目安の分つきで出す（合わない行は出さない）', () => {
    expect(kyOwnRows(kyo, null, day, ps).map((r) => [r.t, r.m, r.it.k])).toEqual([
      ['共テ 地理（解き直し）', 20, 'r:chiri'],
      ['共テ 2020 本試 国語（大問別）', 30, 'd:k2020'],
    ]);
    expect(kyOwnRows(kyo, null, '2026-12-14', ps)).toEqual([]);
  });

  it('決めると共テの項目を足し、返事は koff に書く（勉強ホームの案の off は変えない）', () => {
    const raw = { items: [], meta: {}, off: { sig: 'x', took: ['a'], skip: false, fix: true } };
    const w = todayDecideKy(raw, kyo, [{ t: '共テ 地理（解き直し）', yes: false, mins: '20' }, { t: '共テ 2020 本試 国語（大問別）', yes: true, mins: '45' }], day, ps);
    expect(w.items).toEqual([{ id: 'kt:d:k2020', k: 'kyotsu', key: 'd:k2020', label: '共テ 2020 本試 国語（大問別）', u: '大問', n: 3, mins: 45 }]);
    expect(w.meta).toEqual({ 'kt:d:k2020': { p: 1 } });
    expect(w.koff).toEqual({ sig: offerSig(kyo), took: ['共テ 2020 本試 国語（大問別）'], no: ['共テ 地理（解き直し）'], skip: false, fix: true });
    expect(w.off).toBeUndefined();
    const after = { ...raw, items: w.items, meta: w.meta, koff: w.koff };
    expect(readKyOff(after).fix).toBe(true);
    expect(kyOwnRows(kyo, after, day, ps)).toEqual([]);
    expect(todayDecideKy(after, kyo, [{ t: '共テ 地理（解き直し）', yes: true }], day, ps)).toBeNull();
  });

  it('全部×なら skip。もう入っている回は時間を入れ替えるだけ', () => {
    const w = todayDecideKy(null, kyo, [{ t: '共テ 地理（解き直し）', yes: false }, { t: '共テ 2020 本試 国語（大問別）', yes: false }], day, ps);
    expect(w.koff).toMatchObject({ fix: true, skip: true, took: [] });
    const raw = { items: [{ id: 'kt:d:k2020', k: 'kyotsu', key: 'd:k2020', label: 'x', u: '大問', n: 3, mins: 10 }], meta: {} };
    const w2 = todayDecideKy(raw, kyo, [{ t: '共テ 2020 本試 国語（大問別）', yes: true, mins: '40' }], day, ps);
    expect(w2.items).toHaveLength(1);
    expect(w2.items[0].mins).toBe(40);
    expect(w2.koff.fix).toBe(false);
  });
});

import { readKyOffer, kyOwnState } from '../src/today.js';

describe('共テ専用の案：候補が変わっても行を消さない・様子を出す（2026-12-14）', () => {
  const day = '2026-12-14';
  const sum = { day, items: [{ k: 'd:k2021', l: '共テ 2021 本試 国語（大問別）', u: '大問', n: 3, t: 0, c: 1, ds: [] }], cat: [] };
  const ps = pickSum(sum);
  const raw = { day, items: ['共テ 2020 本試 国語（大問別）', '共テ 地理（解き直し）', '共テ 2021 本試 国語（大問別）'], mins: [40, 30, 20], its: [{ k: 'd:k2020', u: '大問', n: 3 }, null, { k: 'd:k2021', u: '大問', n: 3 }] };
  it('見出しを読み、名前が合わなくても案を作ったときの回で行を出す', () => {
    const kyo = readKyOffer(raw);
    expect(kyo.its).toEqual([{ k: 'd:k2020', u: '大問', n: 3 }, null, { k: 'd:k2021', u: '大問', n: 3 }]);
    const rows = kyOwnRows(kyo, null, day, ps);
    expect(rows.map((r) => [r.t, r.it.k, r.m])).toEqual([
      ['共テ 2020 本試 国語（大問別）', 'd:k2020', 40],
      ['共テ 2021 本試 国語（大問別）', 'd:k2021', 20],
    ]);
    const w = todayDecideKy(null, kyo, rows.map((r) => ({ t: r.t, yes: true, mins: String(r.m) })), day, ps);
    expect(w.items.map((e) => [e.id, e.label, e.mins])).toEqual([
      ['kt:d:k2020', '共テ 2020 本試 国語（大問別）', 40],
      ['kt:d:k2021', '共テ 2021 本試 国語（大問別）', 20],
    ]);
    expect(w.koff.fix).toBe(true);
  });
  it('様子：答えていない／全部×／決めた／合う行がない／その日の案がない', () => {
    const kyo = readKyOffer(raw);
    expect(kyOwnState(kyo, null, day, ps)).toBe('open');
    expect(kyOwnState(kyo, null, '2026-12-15', ps)).toBe('none');
    const sig = offerSig(kyo);
    expect(kyOwnState(kyo, { koff: { sig, took: [], no: [], skip: true, fix: true } }, day, ps)).toBe('skip');
    expect(kyOwnState(kyo, { koff: { sig, took: ['x'], no: [], skip: false, fix: true } }, day, ps)).toBe('done');
    const old = readKyOffer({ day, items: ['共テ 地理（解き直し）'] });
    expect(kyOwnState(old, null, day, ps)).toBe('nomatch');
  });
});
