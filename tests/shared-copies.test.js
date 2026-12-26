import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOG, NORM, SQRT, TRIG } from '../src/suhyo.js';

// 共通テスト過去問演習と勉強ホーム（anki-cards）で写して持っているもの（docs/DESIGN.md「両サイトで写して持っているもの」）。
// 勉強ホームの tests/shared-copies.test.ts も同じ値を確かめる。片方を変えたら、もう片方とこの値も同じに直す（2026-12-25 コードの点検の13）
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const SHARED = {
  passExact: ['anki-home', 'kk-login', 'kk:theme', 'wabun-cards-key', 'chiri-cards-key'],
  passPrefix: ['firebase:', 'firestore_', 'anki-member:', 'kk-gate:', 'kobun330-key:', 'ichimon-key:', 'listen-key:', 'listen-key2:', 'rashinban-key:'],
  themeKey: 'kk:theme',
  themeColors: { light: '#f6f5f2', dark: '#121211' },
  dayStartHour: 4,
  kke1Magic: [0x4b, 0x4b, 0x45, 0x31],
  suhyoSha256: '8d3a729c82506d8b909a9b34374c869269f6fdafca65784d65da7f5191a7fba2',
  // 共通の部品（ボタン・チップ・切り替え・窓・今日やることなど。2026-12-26 ボタンと部品の統一）。中身を変えたら両方の値を直す
  partsSha256: 'a1938d01cd655b4ae8e43c1df1795b8abeda627f8583206a28cfa136b27815cd',
};
const list = (src, name) => {
  const m = new RegExp('const ' + name + ' = (?:new Set\\()?\\[([^\\]]*)\\]').exec(src);
  if (!m) throw new Error(name + ' が見つかりません');
  return [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]);
};

describe('両サイトで写して持っているもの', () => {
  it('共通の部品（src/parts.css）は両サイトで一字一句同じ', () => {
    expect(createHash('sha256').update(read('src/parts.css')).digest('hex')).toBe(SHARED.partsSha256);
  });

  it('見るだけモードで端末の保存をそのまま通す名前（src/spectate.js）', () => {
    const s = read('src/spectate.js');
    expect(list(s, 'PASS_EXACT')).toEqual(SHARED.passExact);
    expect(list(s, 'PASS_PREFIX')).toEqual(SHARED.passPrefix);
  });

  it('表示の明るさの置き場と上の帯の色（src/theme.js・index.html の先頭）', () => {
    const s = read('src/theme.js');
    expect(s).toContain(`const KEY = '${SHARED.themeKey}';`);
    expect(s.toLowerCase()).toContain(`const colors = { light: '${SHARED.themeColors.light}', dark: '${SHARED.themeColors.dark}' };`);
    const head = read('index.html').toLowerCase();
    expect(head).toContain(`localstorage.getitem('${SHARED.themeKey}')`);
    expect(head).toContain(`dark ? '${SHARED.themeColors.dark}' : '${SHARED.themeColors.light}'`);
  });

  it('学習日の区切り（src/today.js）', () => {
    expect(read('src/today.js')).toContain(`export const DAY_START_HOUR = ${SHARED.dayStartHour};`);
  });

  it('暗号の形 KKE1（src/crypto.js）', () => {
    const m = /const MAGIC = \[([^\]]*)\]/.exec(read('src/crypto.js'));
    expect(m[1].split(',').map((x) => Number(x.trim()))).toEqual(SHARED.kke1Magic);
  });

  it('数表（src/suhyo.js）', () => {
    expect(createHash('sha256').update(JSON.stringify([NORM, TRIG, LOG, SQRT])).digest('hex')).toBe(SHARED.suhyoSha256);
  });
});

describe('表示の明るさ', () => {
  it('「端末に合わせる」もページの先頭と src/theme.js で決めて data-theme に書く（暗い色は CSS の1か所）', () => {
    expect(read('index.html')).toContain("document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');");
    expect(read('src/theme.js')).not.toContain("removeAttribute('data-theme')");
    expect(read('src/app.css')).not.toMatch(/prefers-color-scheme/);
  });
});
