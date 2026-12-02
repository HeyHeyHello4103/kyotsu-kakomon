import { describe, expect, it } from 'vitest';
import { decrypt, encUrl, importKey } from '../src/crypto.js';
import { decryptFile, encryptFile, keyBytes, newKey } from '../tools/enc-lib.mjs';

describe('暗号化と復号', () => {
  const b64 = newKey();
  const key = keyBytes(b64);

  it('Node で暗号化した画像をブラウザの方式で復号できる', async () => {
    const plain = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
    const enc = encryptFile(key, 'img/c2024m.webp', plain);
    expect(enc.subarray(0, 4).toString()).toBe('KKE1');
    expect(enc[4]).toBe(0);
    const out = await decrypt(await importKey(b64), enc);
    expect(Buffer.from(out).equals(plain)).toBe(true);
  });

  it('JSON は gzip してから暗号化し、復号すると元に戻る', async () => {
    const json = JSON.stringify({ exams: Array.from({ length: 200 }, (_, i) => ({ id: 'c' + i, pages: [i, i * 2] })) });
    const enc = encryptFile(key, 'data/q.json', Buffer.from(json));
    expect(enc[4]).toBe(1);
    expect(enc.length).toBeLessThan(json.length);
    const out = await decrypt(await importKey(b64), enc);
    expect(new TextDecoder().decode(out)).toBe(json);
    expect(decryptFile(key, enc).toString()).toBe(json);
  });

  it('同じ中身なら同じ暗号文、パスか中身が違えば違う暗号文になる', () => {
    const a = encryptFile(key, 'img/a.webp', Buffer.from('xyz'));
    expect(encryptFile(key, 'img/a.webp', Buffer.from('xyz')).equals(a)).toBe(true);
    expect(encryptFile(key, 'img/b.webp', Buffer.from('xyz')).equals(a)).toBe(false);
    expect(encryptFile(key, 'img/a.webp', Buffer.from('xyw')).equals(a)).toBe(false);
  });

  it('違う鍵や書き換えたファイルは復号できない', async () => {
    const enc = encryptFile(key, 'img/a.webp', Buffer.from('secret page'));
    await expect(decrypt(await importKey(newKey()), enc)).rejects.toThrow();
    const broken = Buffer.from(enc);
    broken[20] ^= 1;
    await expect(decrypt(await importKey(b64), broken)).rejects.toThrow();
    await expect(decrypt(await importKey(b64), Buffer.from('not encrypted at all, long enough text'))).rejects.toThrow(
      '暗号化したファイルではありません',
    );
  });

  it('鍵の形が違えば知らせる', async () => {
    await expect(importKey('abc')).rejects.toThrow('鍵の長さが違います');
    await expect(importKey('***')).rejects.toThrow('鍵の書き方が正しくありません');
  });

  it('読み込むパスを暗号化したファイルのパスに直す', () => {
    expect(encUrl('data/q.json')).toBe('enc/data/q.json.bin');
    expect(encUrl('img/c2024m.webp?b=123')).toBe('enc/img/c2024m.webp.bin?b=123');
    expect(encUrl('img/aw/c2024m.webp')).toBe('enc/img/aw/c2024m.webp.bin');
  });
});
