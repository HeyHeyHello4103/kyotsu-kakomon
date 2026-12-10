import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 見た目の決まり（docs/DESIGN.md）。勉強ホーム（anki-cards）の tests/design.test.ts も同じ値を確かめる
const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SIZES = ['11', '12', '13', '14', '15', '16', '17', '19', '22', '26'];
const RADII = ['0', '1', '2', '3', '4', '7', '10', '14', '999'];

describe('見た目の決まり（両サイト共通）', () => {
  it('文字の大きさは決まりの段だけ', () => {
    const sizes = [
      ...[...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]),
      ...[...css.matchAll(/\bfont:\s*(?:[a-z0-9]+\s+)*?([\d.]+)px/g)].map((m) => m[1]),
    ];
    expect(sizes.filter((v) => !SIZES.includes(v))).toEqual([]);
  });

  it('角丸は決まりの段だけ', () => {
    const vals = [...css.matchAll(/border-radius:\s*([^;}\n]+)/g)].flatMap((m) =>
      m[1].split(/\s+/).flatMap((t) => (/^[\d.]+px$/.test(t) ? [t.slice(0, -2)] : [])),
    );
    expect(vals.filter((v) => !RADII.includes(v))).toEqual([]);
  });

  it('基調の青は #2A78D6（ダーク #3987E5）で、見出しもゴシック、ウェブフォントは読み込まない', () => {
    expect(css).toContain('--accent:#2A78D6');
    expect(css).toContain('--accent:#3987E5');
    expect(css).not.toMatch(/--accent:#(2A56A6|82A9F2)/i);
    expect(css).not.toMatch(/h[12][^{]*\{[^}]*font-family:var\(--f-jp\)/);
    expect(html).not.toMatch(/fonts\.googleapis/);
  });
});
