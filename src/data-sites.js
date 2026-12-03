// 重いデータの置き場（本体とは別の GitHub Pages のサイト）。
//
// GitHub Pages は1つのサイトが 1GB までなので、大きなデータは別のリポジトリに置いて、そのサイトから読む。
// どのサイトも heyheyhello4103.github.io の下（本体と同じオリジン）なので、ログインや端末に残る記録には関係しない。
//
//   prefix … このパスで始まるファイル（例 audio/l2026m.mp3）をこのサイトから読む
//   repo   … リポジトリ名。サイトは /<repo>/enc/<パス>.bin
//
// 読むとき：src/crypto.js の encUrl。開発用のサーバー（npm run dev・preview）では、vite.config.js が同じパスを隣のフォルダのクローンから出す
// 暗号化するとき：tools/encrypt.mjs が、このリポジトリのクローン（既定は本体の隣のフォルダ）の enc/ に書く
// 足すときは、リポジトリを作って GitHub Actions で公開する設定にし、ここに1行足す。
export const DATA_SITES = [
  { prefix: 'audio/', repo: 'kyotsu-kakomon-data' }, // 英語リスニングの音声（2026年12月に本体から移した）
];

/** パス（data/q.json など。? より後ろは除く）を置いているサイト。本体なら null */
export function dataSiteOf(path, sites = DATA_SITES) {
  return sites.find((s) => path.startsWith(s.prefix)) || null;
}
