import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 見た目の決まり（docs/DESIGN.md）。勉強ホーム（anki-cards）の tests/design.test.ts も同じ値を確かめる
const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
const parts = readFileSync(new URL('../src/parts.css', import.meta.url), 'utf8');   // 勉強ホームと共通の部品
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const SIZES = ['11', '12', '13', '14', '15', '16', '17', '19', '22', '26'];
const RADII = ['0', '1', '2', '3', '4', '7', '10', '14', '999'];

describe('見た目の決まり（両サイト共通）', () => {
  it.each([['src/app.css', css], ['src/parts.css', parts]])('%s：文字の大きさは決まりの段だけ', (_, css) => {
    const sizes = [
      ...[...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((m) => m[1]),
      ...[...css.matchAll(/\bfont:\s*(?:[a-z0-9]+\s+)*?([\d.]+)px/g)].map((m) => m[1]),
    ];
    expect(sizes.filter((v) => !SIZES.includes(v))).toEqual([]);
  });

  it.each([['src/app.css', css], ['src/parts.css', parts]])('%s：角丸は決まりの段だけ', (_, css) => {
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

describe('一覧の表の列の幅', () => {
  const js = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

  it('大問の列は、点数や時間の長さによらず同じ幅（table-layout:fixed と colgroup）', () => {
    expect(css).toMatch(/table\.grid\{[^}]*table-layout:fixed/);
    // 4つの一覧（通し・大問ごとの時間・設問別・大問別）のどれも、列の幅を先に決めてから描く
    expect(js.match(/eraTable\("[td]Grid", R, [^)]+\)/g)).toHaveLength(4);
    expect(js.match(/\$\("[td]Grid"\)\.innerHTML = T\.cols \+/g)).toHaveLength(4);
    expect(js).not.toMatch(/\$\("[td]Grid"\)\.innerHTML = "<thead>/);
  });
});

describe('一覧の表のマス（2026-12-28 尾田さんの希望）', () => {
  const js = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');

  it('絞り込み中も、当てはまる問の並び（問1・3・5）をマスに出さない', () => {
    expect(js).not.toMatch(/ids\.map\([^;]*\)\.join\("・"\) : sc\.all/);
    // 設問別・大問別のどちらも、点数の下の一言は daiSub が決める
    expect(js.match(/daiSub\(d, sc, mid, rvc\) \+ "<\/button>/g)).toHaveLength(2);
    expect(css).not.toMatch(/table\.grid\.flt/);
  });

  it('途中の大問は黄色1色（得点率の色を使わない）で、凡例にもある', () => {
    expect(js).toMatch(/sc\.all \? shade\(sc\.got, sc\.max\) : \(rvc \? "" : "empty"\) \+ \(mid \? " mid" : ""\)/);
    expect(css).toMatch(/\.cell\.mid,\.legend i\.mid\{background:var\(--ylbg\)\}/);
    expect(js).toContain('<i class="mid" aria-hidden="true"></i>途中');
  });
});
