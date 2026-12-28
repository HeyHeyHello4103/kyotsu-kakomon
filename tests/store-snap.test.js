// 記録の一覧の知らせ方（src/store.js の onSnapshot。2026-12-28）：端末の写しか保存先かを渡し、写し→保存先に変わったときも知らせる
import { describe, expect, it, vi } from 'vitest';

const calls = [];
vi.mock('firebase/firestore', () => ({
  collection: (...a) => ({ path: a.slice(1).join('/') }),
  doc: () => ({}),
  getDoc: async () => ({ exists: () => false }),
  getDocs: async () => ({ docs: [] }),
  setDoc: async () => {},
  deleteDoc: async () => {},
  deleteField: () => null,
  onSnapshot: (ref, opts, cb, err) => {
    calls.push({ ref, opts, cb, err });
    return () => {};
  },
}));

const { createDb } = await import('../src/store.js');

const snap = (fromCache, changes, docs) => ({ metadata: { fromCache }, docChanges: () => changes, docs: docs.map((d) => ({ id: 'c1', data: () => d })) });

describe('記録の一覧の知らせ方', () => {
  it('写しか保存先か（fromCache）を渡し、書き込み中の印だけの変化は知らせない', () => {
    const got = [];
    createDb({}, 'u1').collection('q').onSnapshot((s) => got.push(s));
    const c = calls[calls.length - 1];
    expect(c.ref.path).toBe('users/u1/kakomon_q');
    expect(c.opts).toEqual({ includeMetadataChanges: true });
    const d = [{ 'c1-1-1': '{"upd":1}' }];
    c.cb(snap(true, [{ type: 'added' }], d)); // 端末の写し
    c.cb(snap(false, [], d)); // 保存先で確かめた（中身は同じ）
    c.cb(snap(false, [], d)); // 書き込み中の印だけが変わった
    c.cb(snap(false, [{ type: 'modified' }], [{ 'c1-1-1': '{"upd":2}' }])); // 中身が変わった
    expect(got.map((s) => s.fromCache)).toEqual([true, false, false]);
    expect(got[0].docs[0].id).toBe('c1-1-1');
    expect(got[2].docs[0].data().upd).toBe(2);
  });

  it('はじめの知らせは、写しの空の一覧でも渡す（空を記録として使うかは src/app.js が決める）', () => {
    const got = [];
    createDb({}, 'u1').collection('t').onSnapshot((s) => got.push(s));
    calls[calls.length - 1].cb(snap(true, [], []));
    expect(got).toEqual([{ docs: [], fromCache: true }]);
  });
});
