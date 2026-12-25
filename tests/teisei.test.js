import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { KINDS, MAXTEXT, formatForAI, makeReport } from '../src/teisei-core.js';
import { fromRest, pending } from '../tools/teisei.mjs';

const ctx = {
  eid: 'p2019m',
  exam: '2019年 本試験　物理（センター）',
  subj: 'phys',
  d: 2,
  pg: 7,
  qs: [
    { id: 'p2019m-2-1', d: 2, ref: '2019年 本試験　物理（センター）　第2問 問1' },
    { id: 'p2019m-2-2', d: 2, ref: '2019年 本試験　物理（センター）　第2問 問2' },
  ],
  cur: 'p2019m-2-2',
};

describe('訂正の報告', () => {
  it('回・大問・設問・ページを付けて、ルールで許す項目だけにする', () => {
    const r = makeReport(ctx, { qid: 'p2019m-2-2', kind: 'ans', text: '  正解は③では？ ' });
    expect(r).toEqual({
      eid: 'p2019m',
      exam: '2019年 本試験　物理（センター）',
      subj: 'phys',
      d: 2,
      qid: 'p2019m-2-2',
      ref: '2019年 本試験　物理（センター）　第2問 問2',
      kind: 'ans',
      text: '正解は③では？',
      pg: 7,
      st: 'new',
    });
    // firestore.rules（勉強ホームのリポジトリ）の kakomon_teisei の項目と同じ。at は送るときに足す
    expect(Object.keys(r).sort()).toEqual(['d', 'eid', 'exam', 'kind', 'pg', 'qid', 'ref', 'st', 'subj', 'text']);
  });

  it('設問を決めないときは大問まで', () => {
    const r = makeReport(ctx, { qid: '', kind: 'img', text: '7ページが白い' });
    expect(r.qid).toBe('');
    expect(r.ref).toBe('2019年 本試験　物理（センター）　第2問');
    const t = makeReport({ ...ctx, d: 0 }, { qid: '', kind: 'other', text: 'x' });
    expect(t.d).toBe(0);
    expect(t.ref).toBe('2019年 本試験　物理（センター）');
  });

  it('空・長すぎ・知らない種類・ない設問は送らない', () => {
    expect(() => makeReport(ctx, { qid: '', kind: 'ans', text: '  ' })).toThrow();
    expect(() => makeReport(ctx, { qid: '', kind: 'ans', text: 'あ'.repeat(MAXTEXT + 1) })).toThrow();
    expect(() => makeReport(ctx, { qid: '', kind: 'zzz', text: 'a' })).toThrow();
    expect(() => makeReport(ctx, { qid: 'c2020m-1-1', kind: 'ans', text: 'a' })).toThrow();
  });

  it('種類はルールの一覧と同じ', () => {
    expect(KINDS.map((k) => k[0])).toEqual(['ans', 'kk', 'img', 'tag', 'rev', 'other']);
  });

  it('AIに渡す文に id・場所・種類・本文が入る', () => {
    const t = formatForAI([{ id: 'abc', ...makeReport(ctx, { qid: 'p2019m-2-1', kind: 'kk', text: '1行目\n2行目' }) }]);
    expect(t).toContain('[abc]');
    expect(t).toContain('設問 p2019m-2-1');
    expect(t).toContain('ページ 7');
    expect(t).toContain('判断の根拠（解説）');
    expect(t).toContain('    2行目');
    expect(formatForAI([])).toBe('未処理の訂正はありません。');
  });
});

describe('AIが読む道具（tools/teisei.mjs）', () => {
  const rest = {
    documents: [
      {
        name: 'projects/x/databases/(default)/documents/kakomon_teisei/AAA',
        fields: {
          eid: { stringValue: 'p2019m' },
          d: { integerValue: '2' },
          pg: { integerValue: '-1' },
          text: { stringValue: 'x' },
          st: { stringValue: 'new' },
          at: { timestampValue: '2026-12-08T12:00:00Z' },
        },
      },
      {
        name: 'projects/x/databases/(default)/documents/kakomon_teisei/BBB',
        fields: { st: { stringValue: 'done' }, at: { timestampValue: '2026-12-07T12:00:00Z' } },
      },
      {
        name: 'projects/x/databases/(default)/documents/kakomon_teisei/CCC',
        fields: { st: { stringValue: 'new' }, at: { timestampValue: '2026-12-06T12:00:00Z' } },
      },
    ],
  };
  it('Firestore の REST の形を報告の形にし、済み・反映の記録にある id を除く', () => {
    const list = fromRest(rest);
    expect(list[0]).toMatchObject({ id: 'AAA', eid: 'p2019m', d: 2, pg: -1, text: 'x' });
    expect(list[0].at).toBeInstanceOf(Date);
    const log = '| 2026-12-08 | CCC | 直した |';
    expect(pending(list, log).map((r) => r.id)).toEqual(['AAA']);
  });

  it('docs/TEISEI.md に反映の記録の表がある', () => {
    const doc = readFileSync(new URL('../docs/TEISEI.md', import.meta.url), 'utf8');
    expect(doc).toContain('## 反映の記録');
  });
});

import { autoDoneIds } from '../src/teisei-core.js';

/** docs/TEISEI.md の「反映の記録」の表から id を取り出す（public/teisei-done.json と食い違わないか確かめる。前は src/teisei-core.js にあった） */
function logIds(md) {
  const log = String(md).split('## 反映の記録')[1] || '';
  return log
    .split('\n')
    .map((l) => l.split('|').map((c) => c.trim()))
    .filter((c) => c.length > 3 && /^[A-Za-z0-9]{10,40}$/.test(c[2]))
    .map((c) => c[2]);
}

describe('反映した報告を自動で済みにする', () => {
  const items = [
    { id: 'aaaaaaaaaa', st: 'new' },
    { id: 'bbbbbbbbbb', st: 'done' },
    { id: 'cccccccccc', st: 'new' },
    { id: 'dddddddddd', st: 'new' },
  ];
  it('未処理で、反映済みの一覧にあり、まだ自動で済みにしていないものだけ', () => {
    expect(autoDoneIds(items, ['aaaaaaaaaa', 'bbbbbbbbbb', 'dddddddddd'], ['dddddddddd'])).toEqual(['aaaaaaaaaa']);
    expect(autoDoneIds(items, [])).toEqual([]);
  });
  it('docs/TEISEI.md の反映の記録の id は、すべて public/teisei-done.json にある', () => {
    const md = readFileSync(new URL('../docs/TEISEI.md', import.meta.url), 'utf8');
    const done = JSON.parse(readFileSync(new URL('../public/teisei-done.json', import.meta.url), 'utf8'));
    const ids = logIds(md);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.filter((id) => !done.includes(id))).toEqual([]);
  });
});
