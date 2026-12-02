import { describe, expect, it } from 'vitest';
import { CODE_RE, defaultName, normalizeCode, randomCode } from '../src/invite.js';

describe('招待コード', () => {
  it('入力のゆれをそろえる', () => {
    expect(normalizeCode(' K7M4-X9PA-3RTW ')).toBe('k7m4-x9pa-3rtw');
    expect(normalizeCode('ｋ７ｍ４－ｘ９ｐａ')).toBe('k7m4-x9pa');
    expect(normalizeCode('haru　2027')).toBe('haru2027');
  });

  it('作ったコードはルールの形（英小文字・数字・ハイフン、6〜40文字）に合い、毎回ちがう', () => {
    const a = randomCode();
    expect(a).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(CODE_RE.test(a)).toBe(true);
    expect(a).not.toMatch(/[01ilo]/);
    expect(new Set(Array.from({ length: 50 }, randomCode)).size).toBe(50);
  });

  it('ルールで断られる形は、送る前にはじく', () => {
    expect(CODE_RE.test('abc')).toBe(false);
    expect(CODE_RE.test('a/b/c/d')).toBe(false);
    expect(CODE_RE.test('ABCDEFG')).toBe(false);
    expect(CODE_RE.test('a'.repeat(41))).toBe(false);
  });

  it('名前のはじめの値', () => {
    expect(defaultName({ displayName: '山田 花子', email: 'h@example.com' })).toBe('山田 花子');
    expect(defaultName({ displayName: null, email: 'hanako@example.com' })).toBe('hanako');
  });
});
