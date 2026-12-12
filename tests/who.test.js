import { describe, expect, it } from 'vitest';
import { whoFields } from '../src/who.js';

describe('管理者の一覧に出す名前とメール', () => {
  it('名簿の名前を使い、メールは小文字にする', () => {
    expect(whoFields({ email: 'Taro@Example.com', displayName: 'T' }, { name: ' 山田太郎 ' })).toEqual({ email: 'taro@example.com', name: '山田太郎' });
  });
  it('名簿に名前がなければ表示名、それもなければメールの @ の前', () => {
    expect(whoFields({ email: 'a@b.jp', displayName: 'あい' }, { role: 'member' })).toEqual({ email: 'a@b.jp', name: 'あい' });
    expect(whoFields({ email: 'hanako@b.jp' }, null)).toEqual({ email: 'hanako@b.jp', name: 'hanako' });
  });
  it('名前は40文字まで', () => {
    expect(whoFields({ email: 'a@b.jp' }, { name: 'あ'.repeat(50) }).name).toHaveLength(40);
  });
});
