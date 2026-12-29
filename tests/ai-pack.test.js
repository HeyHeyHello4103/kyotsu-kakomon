// データの取り込み（解いた結果をAIに渡す画像と文。src/ai-pack.js）
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { packText, pickPages, imgRanges, ansText, sym, fileStem } from '../src/ai-pack.js';

const PG = [{ pi: 4, d: 2 }, { pi: 5, d: 2 }, { pi: 6, d: 2 }];

describe('画像にするページ', () => {
  it('設問別：大問の最初からその問のページまでと、ほかに書き込みのあるページ', () => {
    expect(pickPages('d', PG, { qpi: 4, inked: [] }).map((p) => p.pi)).toEqual([4]);
    expect(pickPages('d', PG, { qpi: 5, inked: [] }).map((p) => p.pi)).toEqual([4, 5]);
    expect(pickPages('d', PG, { qpi: 4, inked: [6] }).map((p) => p.pi)).toEqual([4, 6]);
    expect(pickPages('d', PG, { qpi: 99, inked: [] }).map((p) => p.pi)).toEqual([4, 5, 6]);   // 問の位置がなければ全部
  });
  it('大問別：大問のページ全部', () => {
    expect(pickPages('b', PG).map((p) => p.pi)).toEqual([4, 5, 6]);
  });
  it('通し：点を落とした大問のページ。「全部」なら全部、全問正解なら全部', () => {
    const T = [{ pi: 0, d: 1 }, { pi: 1, d: 1 }, { pi: 2, d: 2 }, { pi: 3, d: 3 }];
    expect(pickPages('t', T, { missDais: [1, 3] }).map((p) => p.pi)).toEqual([0, 1, 3]);
    expect(pickPages('t', T, { all: true, missDais: [1] }).map((p) => p.pi)).toEqual([0, 1, 2, 3]);
    expect(pickPages('t', T, { missDais: [] }).map((p) => p.pi)).toEqual([0, 1, 2, 3]);
  });
});

describe('文の小道具', () => {
  it('画像の並び', () => {
    expect(imgRanges([{ d: '第1問' }, { d: '第1問' }, { d: '第3問' }])).toBe('1〜2枚目：第1問、3枚目：第3問');
    expect(imgRanges([{ d: '第2問' }])).toBe('1枚目：第2問');
  });
  it('答えの書き方', () => {
    expect(ansText('1|2')).toBe('1または2');
    expect(ansText('-')).toBe('−');
    expect(sym(undefined)).toBe('（なし）');
  });
  it('ファイル名に使えない字を除く', () => {
    expect(fileStem('2024年 本試　物理　第2問 問3')).toBe('2024年_本試_物理_第2問_問3');
    expect(fileStem('a/b:c')).toBe('a_b_c');
  });
});

describe('AIに渡す文', () => {
  const base = { kind: 'd', head: '2020年 本試　物理　第2問 問2', date: '2026-12-29', tries: 2, got: 0, max: 5, el: 273000, tgt: 360000, imgs: [{ d: '第2問' }], dais: [], prev: '12/20 5/5　12/29 0/5',
    qs: [{ lab: '第2問 問2', keys: ['6'], mine: ['1'], ans: ['3'], got: 0, max: 5, grounds: [{ t: '根拠A', m: 'o' }, { t: '根拠B', m: 'x' }, { t: '根拠C', m: '' }], point: '要点', memo: 'メモ' }] };
  it('設問別：結果・答え・根拠の○×・メモ・お願い', () => {
    const t = packText(base);
    expect(t).toContain('# 共通テスト過去問の解答：2020年 本試　物理　第2問 問2');
    expect(t).toContain('画像（1枚目：第2問）');
    expect(t).toContain('- 解いた日：2026-12-29（2回目）');
    expect(t).toContain('- かかった時間：4分33秒（目安 6分）');
    expect(t).toContain('- これまでの得点：12/20 5/5　12/29 0/5');
    expect(t).toContain('| 第2問 問2 | 6 | 1 | 3 | 0／5 × |');
    expect(t).toContain('- ○ 根拠A');
    expect(t).toContain('- × 根拠B');
    expect(t).toContain('- 要点：要点');
    expect(t).toContain('## 自分のメモ\nメモ');
    expect(t).toContain('## お願い');
    expect(t).not.toContain('## 大問ごとの得点');
  });
  it('通し：大問ごとの得点と点を落とした問。根拠・メモがなければ見出しも出さない', () => {
    const t = packText({ ...base, kind: 't', tries: undefined, prev: '', dais: [{ name: '第1問', got: 15, max: 20 }],
      qs: [{ lab: '第1問 問1', keys: ['1'], mine: ['2'], ans: ['2'], got: 5, max: 5, grounds: [], point: '', memo: '' }, { lab: '第1問 問2', keys: ['2'], mine: [undefined], ans: ['1|3'], got: 0, max: 5, grounds: [], point: '', memo: '' }] });
    expect(t).toContain('- 点を落とした問：第1問 問2');
    expect(t).toContain('| 第1問 | 15 | 20 |');
    expect(t).toContain('| 第1問 問2 | 2 | （なし） | 1または3 | 0／5 × |');
    expect(t).not.toContain('判断の根拠');
    expect(t).not.toContain('自分のメモ');
    expect(t).toContain('時間の使い方');
  });
  it('表を崩す字（| と改行）を置きかえる', () => {
    const t = packText({ ...base, qs: [{ ...base.qs[0], lab: 'a|b\nc' }] });
    expect(t).toContain('| a／b c |');
  });
});

describe('画面（src/app.js・index.html）', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  it('ボタンの名前は「データの取り込み」で、設問別・大問別・通しの結果に出す', () => {
    expect(app).toContain('id="aiPkBtn">データの取り込み</button>');
    expect(app).toContain('id="redoQ">解き直す</button></div>\' + aiPkBtn();');
    expect(app).toContain('id="bRedo">解き直す</button></div>\' + aiPkBtn();');
    expect(app).toContain('      h += aiPkBtn();\n');
    expect(html).toContain('<h2 id="aiPkT">データの取り込み</h2>');
  });
  it('画像も文もこの端末の中で作るだけで、どこにも送らない', () => {
    const blk = app.slice(app.indexOf('function aiPkPagesAll('), app.indexOf('["lBasis", "tBasis"]'));
    expect(blk).not.toMatch(/fetch\(|collection\(|dbSet\(|queueSave\(|lsSet\(/);
  });
});
