import { createReadStream, existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// 公開のたびに変わる版（GitHub Actions ではコミット）。本体に埋め込み、version.json にも書く（src/update.js）
const BUILD_ID = process.env.GITHUB_SHA ? process.env.GITHUB_SHA.slice(0, 12) : 'dev';
function versionFile() {
  return {
    name: 'kakomon-version',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) });
    },
  };
}
import { DATA_SITES } from './src/data-sites.js';

/**
 * 別のサイトに置いたデータ（src/data-sites.js）を、開発用のサーバー（npm run dev・npm run preview）では
 * 本体の隣のフォルダのクローン（../kyotsu-kakomon-data など。場所は環境変数 KAKOMON_DATA_ROOT でも変えられる）から出す。
 * 本番では GitHub Pages の /<リポジトリ名>/ がそのまま同じパスになる。
 */
function dataSites() {
  const root = process.env.KAKOMON_DATA_ROOT || '..';
  const serve = (server) => {
    for (const site of DATA_SITES) {
      const dir = resolve(root, site.repo);
      server.middlewares.use('/' + site.repo + '/', (req, res) => {
        let file = '';
        try {
          file = resolve(dir, '.' + decodeURIComponent((req.url || '/').split('?')[0]));
        } catch {
          // 読めないパスは下で「ない」として返す
        }
        if (!file.startsWith(dir + sep) || !existsSync(file) || !statSync(file).isFile()) {
          res.statusCode = 404;
          return res.end();
        }
        res.setHeader('Content-Type', 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    }
  };
  return { name: 'kakomon-data-sites', configureServer: serve, configurePreviewServer: serve };
}

// GitHub Pages ではリポジトリ名のサブパス（/kyotsu-kakomon/）で配信されるため、相対パスで出力する
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1500 },
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  // 見るだけモード（src/spectate.js）のあいだ Firestore に書かないよう、firebase/firestore を書き込みを包んだもの
  // （src/firestore-guard.js）に差し替える。中身は @firebase/firestore のまま
  resolve: {
    alias: [{ find: /^firebase\/firestore$/, replacement: fileURLToPath(new URL('./src/firestore-guard.js', import.meta.url)) }],
  },
  plugins: [dataSites(), versionFile()],
});
