import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { homeName, ORIGINAL } from '../src/pagename.js';

// 勉強ホームで変えた入口の名前を、このページの題名とタブにも出す（src/pagename.js）
describe('勉強ホームで付けた名前', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (store) => vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null });

  it('勉強ホームで付けた名前があればそれを、なければ元の名前を返す', () => {
    stub({
      'anki-home': JSON.stringify({ uid: 'u1', email: 'a@b', name: 'A', isAdmin: false }),
      'anki-home-layout:u1': JSON.stringify({ order: [], names: { '../kyotsu-kakomon/': ' 共テ ' }, at: 1 }),
    });
    expect(homeName()).toBe('共テ');
    stub({ 'anki-home': JSON.stringify({ uid: 'u2', email: 'a@b' }), 'anki-home-layout:u1': '{"names":{"../kyotsu-kakomon/":"x"}}' });
    expect(homeName()).toBe(ORIGINAL);
    stub({});
    expect(homeName()).toBe(ORIGINAL);
    stub({ 'anki-home': '{壊れた', 'anki-home-layout:u1': 'null' });
    expect(homeName()).toBe(ORIGINAL);
  });

  it('ほかのファイルを読み込まない（Firebase の準備と重ならない）・index.html から読む', () => {
    const src = readFileSync(new URL('../src/pagename.js', import.meta.url), 'utf8');
    expect(src).not.toMatch(/^\s*import\s/m);
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(html).toContain('<script type="module" src="/src/pagename.js"></script>');
    expect(html).toContain(`<title>${ORIGINAL}</title>`);
  });
});
