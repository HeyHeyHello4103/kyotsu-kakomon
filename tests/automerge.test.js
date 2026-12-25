import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { manualFiles } from '../.github/automerge-check.mjs';

const list = readFileSync(new URL('../.github/automerge-manual.txt', import.meta.url), 'utf8');

describe('自動マージ：手でマージするファイルの判定', () => {
  it('画面と問題データ・画像は自動でマージしてよい', () => {
    expect(
      manualFiles(['src/app.js', 'src/app.css', 'src/theme.js', 'index.html', 'public/enc/data/q.json.bin', 'public/enc/img/g2015m.webp.bin', 'README.md'], list),
    ).toEqual([]);
  });

  it('ログイン・記録の保存先・鍵・依存パッケージ・見張りのテスト・この仕組みは手でマージする', () => {
    const files = ['src/main.js', 'src/store.js', 'src/today-store.js', 'src/mcard.js', 'src/crypto.js', 'src/data-sites.js', 'tools/encrypt.mjs', 'package.json', 'tests/guard.test.js', '.github/workflows/deploy.yml'];
    expect(manualFiles(files, list)).toEqual(files);
  });
});
