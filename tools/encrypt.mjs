#!/usr/bin/env node
// 問題データ（data/・img/・audio/）を暗号化して public/enc/ に置く。
//
//   node tools/encrypt.mjs <元のフォルダ> [--new-key] [--prune]
//
// 元のフォルダ：アーティファクトと同じ並び（data/q.json、img/c2024m.webp など）。raw/ に置くと Git に入らない。
// 鍵：環境変数 KAKOMON_KEY か、ファイル .kakomon-key（どちらも Git に入れない）。
//     --new-key で、鍵がまだなければ作って .kakomon-key に書く。
//     鍵はサイトの「管理 → 鍵」でも確認できる（ログインした管理者だけ）。
// --prune：元のフォルダにないファイルを public/enc/ から消す（本体の public/enc/ だけ。別のサイトのリポジトリは消さない）。
//
// 別のサイトに置くデータ（src/data-sites.js。今は audio/）は、本体ではなく、そのリポジトリのクローンの enc/ に書く。
// クローンの場所は、本体の隣のフォルダ（../kyotsu-kakomon-data）。別の場所なら環境変数 KAKOMON_DATA_ROOT に、
// クローンを入れたフォルダ（その下に kyotsu-kakomon-data/ がある）を書く。書いたら、そのリポジトリでもコミットして push する。
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { decryptFile, encryptFile, keyBytes, newKey } from './enc-lib.mjs';
import { dataSiteOf } from '../src/data-sites.js';

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--'));
const OUT = 'public/enc';
const DATA_ROOT = process.env.KAKOMON_DATA_ROOT || '..';
const KEY_FILE = '.kakomon-key';
if (!src) {
  console.error('使い方: node tools/encrypt.mjs <元のフォルダ> [--new-key] [--prune]');
  process.exit(1);
}

let b64 = process.env.KAKOMON_KEY || (existsSync(KEY_FILE) ? readFileSync(KEY_FILE, 'utf8').trim() : '');
if (!b64) {
  if (!args.includes('--new-key')) {
    console.error('鍵がありません。KAKOMON_KEY を設定するか、.kakomon-key に鍵を入れてください（初回は --new-key）');
    process.exit(1);
  }
  b64 = newKey();
  writeFileSync(KEY_FILE, b64 + '\n', { mode: 0o600 });
  console.log(`新しい鍵を ${KEY_FILE} に書きました`);
}
const key = keyBytes(b64);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const files = ['data', 'img', 'audio']
  .map((d) => join(src, d))
  .filter((d) => existsSync(d))
  .flatMap(walk)
  .map((p) => relative(src, p).split(sep).join('/'))
  .sort();
if (!files.length) {
  console.error(`${src} に data/ も img/ も audio/ もありません`);
  process.exit(1);
}

// 別のサイトに置くデータがあれば、そのリポジトリのクローンがあるか先に確かめる
const missing = [...new Set(files.map((rel) => dataSiteOf(rel)).filter(Boolean))].filter(
  (site) => !existsSync(join(DATA_ROOT, site.repo, '.git')),
);
if (missing.length) {
  for (const site of missing) {
    console.error(
      `${site.prefix} のファイルは別のリポジトリ ${site.repo} に置きます。` +
        `${join(DATA_ROOT, site.repo)} にクローンしてください（場所が違うなら KAKOMON_DATA_ROOT）`,
    );
  }
  process.exit(1);
}

let written = 0;
let same = 0;
let elsewhere = 0;
const keep = new Set();
for (const rel of files) {
  const plain = readFileSync(join(src, rel));
  const enc = encryptFile(key, rel, plain);
  // 念のため、復号して元に戻ることを確かめてから書く
  if (!decryptFile(key, enc).equals(plain)) throw new Error(`復号して元に戻りません: ${rel}`);
  const site = dataSiteOf(rel);
  if (site) elsewhere++;
  const out = site ? join(DATA_ROOT, site.repo, 'enc', rel + '.bin') : join(OUT, rel + '.bin');
  if (!site) keep.add(out.split(sep).join('/'));
  if (existsSync(out) && readFileSync(out).equals(enc)) {
    same++;
    continue;
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, enc);
  written++;
}

let removed = 0;
if (args.includes('--prune') && existsSync(OUT)) {
  for (const p of walk(OUT)) {
    if (!keep.has(p.split(sep).join('/'))) {
      rmSync(p);
      removed++;
    }
  }
}
console.log(`暗号化: ${files.length} ファイル（書き換え ${written}、変わらず ${same}${removed ? `、削除 ${removed}` : ''}）`);
if (elsewhere) console.log(`うち ${elsewhere} ファイルは別のサイトのリポジトリ（${DATA_ROOT}/…/enc/）に書いた。そちらもコミットして push する`);
