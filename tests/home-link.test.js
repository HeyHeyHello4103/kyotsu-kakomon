import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// 「ホームへ戻る」（動きは src/home-link.ts。勉強ホームの src/lib/homeLink.ts と一字一句同じで、tests/shared-copies が見張る。
// 動きそのもののテストは勉強ホームの tests/home-link.test.ts）
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

describe('ホームへ戻る', () => {
  it('ボタンは勉強ホームへのリンクで、動きは src/home-link-page.js が付ける（ページに直に処理を書かない）', () => {
    const html = read('index.html');
    expect(html).toContain('<a class="home" href="../anki-cards/">');
    expect(html).toContain('<script type="module" src="/src/home-link-page.js"></script>');
    expect(html).not.toMatch(/history\.back/);
    expect(read('src/home-link-page.js')).toMatch(/import \{ wireHomeLinks \} from '\.\/home-link\.ts';\s+wireHomeLinks\(\);/);
  });
});
