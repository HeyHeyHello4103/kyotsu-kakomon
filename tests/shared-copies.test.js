import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOG, NORM, SQRT, TRIG } from '../src/suhyo.js';
import { DAY_START_HOUR } from '../src/dates.ts';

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
  // 一字一句同じファイル（2026-12-29 コードの共通化）。勉強ホームの src/lib/dates.ts・src/today/kyotsuCore.ts・src/lib/inkCore.ts・src/lib/zoomCore.ts・src/lib/themeCore.ts・src/lib/suhyoCore.ts
  datesSha256: 'd69b24a04c0646b003ff00b5b71acfa67f100c8ac1ac34d94b189c911ee52684',
  kyotsuCoreSha256: '65c6df063d3f65cd4af8ea72d83e115342f88cbe961c3e0b9fc1458fee3dc395',
  inkCoreSha256: '902bb2d632a33b7c938a0abeafad8de750c8fc9f2fda7ea60731385b801371ff',
  zoomCoreSha256: '7d967a71a5b3a050d68627373a45adc25fa08d658ca0ca2e6ab13d894f04326f',
  themeCoreSha256: '0fd699179dc3c83f4b51f5c8145e2a1a64573cdd10f155ab1782925cb3b95534',
  suhyoCoreSha256: '8bf3123901aff7baa945ef38d24179f819ef0c73e1fda689e7f15efcfd3b70fd',
  // 共通の部品（ボタン・チップ・切り替え・窓・今日やることなど。2026-12-26 ボタンと部品の統一）。中身を変えたら両方の値を直す
  partsSha256: 'f509ce46188cb2de32ad644d5f854f706ee0598b6d810157a02203d0fe3d7bd6',
  // 「ホームへ戻る」を押したときの動き（2026-12-31）。勉強ホームの src/lib/homeLink.ts と一字一句同じ
  homeLinkSha256: '7368fee3c82172d5fd6313e3370f608a8e5345f0e050519fe8203b8ed8daf9ab',
};
const list = (src, name) => {
  const m = new RegExp('const ' + name + ' = (?:new Set\\()?\\[([^\\]]*)\\]').exec(src);
  if (!m) throw new Error(name + ' が見つかりません');
  return [...m[1].matchAll(/'([^']*)'/g)].map((x) => x[1]);
};

describe('両サイトで写して持っているもの', () => {
  it('「ホームへ戻る」を押したときの動き（src/home-link.ts）は両サイトで一字一句同じ', () => {
    expect(createHash('sha256').update(read('src/home-link.ts')).digest('hex')).toBe(SHARED.homeLinkSha256);
  });

  it('共通の部品（src/parts.css）は両サイトで一字一句同じ', () => {
    expect(createHash('sha256').update(read('src/parts.css')).digest('hex')).toBe(SHARED.partsSha256);
  });

  it('見るだけモードで端末の保存をそのまま通す名前（src/spectate.js）', () => {
    const s = read('src/spectate.js');
    expect(list(s, 'PASS_EXACT')).toEqual(SHARED.passExact);
    expect(list(s, 'PASS_PREFIX')).toEqual(SHARED.passPrefix);
  });

  it('表示の明るさの置き場と上の帯の色（src/theme-core.ts・index.html の先頭）', () => {
    const s = read('src/theme-core.ts');
    expect(s).toContain(`export const THEME_KEY = '${SHARED.themeKey}';`);
    expect(s.toLowerCase()).toContain(`const colors = { light: '${SHARED.themeColors.light}', dark: '${SHARED.themeColors.dark}' };`);
    const head = read('index.html').toLowerCase();
    expect(head).toContain(`localstorage.getitem('${SHARED.themeKey}')`);
    expect(head).toContain(`dark ? '${SHARED.themeColors.dark}' : '${SHARED.themeColors.light}'`);
  });

  it('学習日の区切り（src/dates.ts。勉強ホームの src/lib/dates.ts と一字一句同じ）', () => {
    expect(DAY_START_HOUR).toBe(SHARED.dayStartHour);
    expect(createHash('sha256').update(readFileSync(new URL('../src/dates.ts', import.meta.url))).digest('hex')).toBe(SHARED.datesSha256);
  });

  it('今日やることの共通テストの決まり（src/kyotsu-core.ts。勉強ホームの src/today/kyotsuCore.ts と一字一句同じ）', () => {
    expect(createHash('sha256').update(readFileSync(new URL('../src/kyotsu-core.ts', import.meta.url))).digest('hex')).toBe(SHARED.kyotsuCoreSha256);
  });

  it('書き込みの道具の決まり（src/ink-core.ts。勉強ホームの src/lib/inkCore.ts と一字一句同じ）', () => {
    expect(createHash('sha256').update(readFileSync(new URL('../src/ink-core.ts', import.meta.url))).digest('hex')).toBe(SHARED.inkCoreSha256);
  });

  it('図の拡大（src/zoom-core.ts。勉強ホームの src/lib/zoomCore.ts と一字一句同じ）', () => {
    expect(createHash('sha256').update(readFileSync(new URL('../src/zoom-core.ts', import.meta.url))).digest('hex')).toBe(SHARED.zoomCoreSha256);
  });

  it('表示の明るさのしくみ（src/theme-core.ts。勉強ホームの src/lib/themeCore.ts と一字一句同じ）', () => {
    expect(createHash('sha256').update(readFileSync(new URL('../src/theme-core.ts', import.meta.url))).digest('hex')).toBe(SHARED.themeCoreSha256);
  });

  it('暗号の形 KKE1（src/crypto.js）', () => {
    const m = /const MAGIC = \[([^\]]*)\]/.exec(read('src/crypto.js'));
    expect(m[1].split(',').map((x) => Number(x.trim()))).toEqual(SHARED.kke1Magic);
  });

  it('数表の値と名前（src/suhyo-core.ts。勉強ホームの src/lib/suhyoCore.ts と一字一句同じ）', () => {
    expect(createHash('sha256').update(readFileSync(new URL('../src/suhyo-core.ts', import.meta.url))).digest('hex')).toBe(SHARED.suhyoCoreSha256);
  });

  it('数表（src/suhyo.js）', () => {
    expect(createHash('sha256').update(JSON.stringify([NORM, TRIG, LOG, SQRT])).digest('hex')).toBe(SHARED.suhyoSha256);
  });
});

describe('表示の明るさ', () => {
  it('「端末に合わせる」もページの先頭と src/theme-core.ts で決めて data-theme に書く（暗い色は CSS の1か所）', () => {
    expect(read('index.html')).toContain("document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');");
    expect(read('src/theme-core.ts')).not.toContain("removeAttribute('data-theme')");
    expect(read('src/app.css')).not.toMatch(/prefers-color-scheme/);
  });
});
