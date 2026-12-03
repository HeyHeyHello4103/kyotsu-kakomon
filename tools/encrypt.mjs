#!/usr/bin/env node
// 問題データ（data/・img/・audio/）を暗号化して public/enc/ に置く。
//
//   node tools/encrypt.mjs <元のフォルダ> [--new-key] [--prune]
//
// 元のフォルダ：アーティファクトと同じ並び（data/q.json、img/c2024m.webp など）。raw/ に置くと Git に入らない。
// 鍵：環境変数 KAKOMON_KEY か、ファイル .kakomon-key（どちらも Git に入れない）。
//     --new-key で、鍵がまだなければ作って .kakomon-key に書く。
//     鍵はサイトの「管理 → 鍵」でも確認できる（ログインした管理者だけ）。
// --prune：元のフォルダにないファイルを public/enc/ から消す。
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { decryptFile, encryptFile, keyBytes, newKey } from './enc-lib.mjs';

const args = process.argv.slice(2);
const src = args.find((a) => !a.startsWith('--'));
const OUT = 'public/enc';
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

let written = 0;
let same = 0;
const keep = new Set();
for (const rel of files) {
  const plain = readFileSync(join(src, rel));
  const enc = encryptFile(key, rel, plain);
  // 念のため、復号して元に戻ることを確かめてから書く
  if (!decryptFile(key, enc).equals(plain)) throw new Error(`復号して元に戻りません: ${rel}`);
  const out = join(OUT, rel + '.bin');
  keep.add(out.split(sep).join('/'));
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
