// 暗号化した問題データを読み込んで復号する（形は tools/enc-lib.mjs を参照）
import { gunzipSync } from 'fflate';
import { DATA_SITES, dataSiteOf } from './data-sites.js';

const MAGIC = [0x4b, 0x4b, 0x45, 0x31]; // "KKE1"
const FLAG_GZIP = 1;

export function b64ToBytes(s) {
  const bin = atob(String(s).trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function importKey(b64) {
  let raw;
  try {
    raw = b64ToBytes(b64);
  } catch {
    throw new Error('鍵の書き方が正しくありません');
  }
  if (raw.length !== 32) throw new Error('鍵の長さが違います（44文字）');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
}

/** 復号した中身を、ちょうどの長さの ArrayBuffer で返す */
export async function decrypt(key, data) {
  const u = new Uint8Array(data);
  if (u.length < 33 || MAGIC.some((b, i) => u[i] !== b)) throw new Error('暗号化したファイルではありません');
  const flags = u[4];
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(5, 17) }, key, u.subarray(17));
  if (!(flags & FLAG_GZIP)) return plain;
  const g = gunzipSync(new Uint8Array(plain));
  return g.byteOffset === 0 && g.byteLength === g.buffer.byteLength ? g.buffer : g.slice().buffer;
}

/**
 * data/q.json?x=1 → enc/data/q.json.bin?x=1
 * 別のサイトに置いたもの（src/data-sites.js。例 audio/l2026m.mp3）→ /kyotsu-kakomon-data/enc/audio/l2026m.mp3.bin
 * （開発用のサーバーでは、vite.config.js が /kyotsu-kakomon-data/ を隣のフォルダのクローンから出す）
 */
export function encUrl(path, sites = DATA_SITES) {
  const i = path.indexOf('?');
  const p = i < 0 ? path : path.slice(0, i);
  const site = dataSiteOf(p, sites);
  return (site ? '/' + site.repo + '/' : '') + 'enc/' + p + '.bin' + (i < 0 ? '' : path.slice(i));
}

let currentKey = null;
export function setKey(key) {
  currentKey = key;
}

/**
 * fetch と同じように使える読み込み。暗号化したファイルを取ってきて復号し、
 * ok・status・json()・arrayBuffer()・text() を持つものを返す。
 */
export async function fetchPlain(path, init, key = currentKey) {
  const res = await fetch(encUrl(path), init);
  if (!res.ok) {
    const fail = () => Promise.reject(new Error(String(res.status)));
    return { ok: false, status: res.status, json: fail, arrayBuffer: fail, text: fail };
  }
  if (!key) throw new Error('鍵がありません');
  const buf = await decrypt(key, await res.arrayBuffer());
  const text = () => new TextDecoder().decode(buf);
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => buf,
    text: async () => text(),
    json: async () => JSON.parse(text()),
  };
}
