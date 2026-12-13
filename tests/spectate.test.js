import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage, parseSpectate, passThrough, SPECTATE_KEY, SPECTATE_MAX_MS } from '../src/spectate.js';

// 見るだけモード（管理者が利用者の画面を見る。src/spectate.js・src/firestore-guard.js）。
// 印の形とキーは勉強ホーム（anki-cards の src/lib/spectate.ts）と同じ

describe('見るだけモードの印', () => {
  const now = 1_800_000_000_000;
  const ok = { uid: 'friend', name: '友人', email: 'f@example.com', by: 'admin', at: now - 1000 };
  it('キーの名前は勉強ホームと同じ', () => {
    expect(SPECTATE_KEY).toBe('anki-spectate');
  });
  it('そろっていればそのまま返す', () => {
    expect(parseSpectate(JSON.stringify(ok), now)).toEqual(ok);
  });
  it('足りない・自分自身・3時間たった印は使わない', () => {
    expect(parseSpectate(null, now)).toBeNull();
    expect(parseSpectate(JSON.stringify({ ...ok, by: '' }), now)).toBeNull();
    expect(parseSpectate(JSON.stringify({ ...ok, uid: 'admin' }), now)).toBeNull();
    expect(parseSpectate(JSON.stringify({ ...ok, at: now - SPECTATE_MAX_MS }), now)).toBeNull();
    expect(parseSpectate(JSON.stringify({ ...ok, at: now + 60_000 }), now)).toBeNull();
  });
});

describe('見るだけモードの端末の保存', () => {
  const fakeReal = () => {
    const m = new Map();
    return { m, s: { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } };
  };
  it('過去問演習の記録（kk:{uid}:…）・訂正の既読・名前の控えは本物に行かない', () => {
    for (const k of ['kk:u1:ktx:q', 'kk:u1:ktxbk', 'kk:u1:ktx:ink:q-1', 'kk-teisei-auto', 'kk-who:u1']) expect(passThrough(k)).toBe(false);
    for (const k of ['anki-home', 'kk-login', 'kk-gate:u1', 'anki-member:u1', 'kk:theme', 'firebase:authUser:x', 'firestore_clients_x']) expect(passThrough(k)).toBe(true);
  });
  it('記録は本物に書かず、本物の記録も見せない。key・length も中だけ', () => {
    const r = fakeReal();
    r.m.set('kk:admin:ktx:q', '管理者の記録');
    const ls = memoryStorage(r.s);
    expect(ls.getItem('kk:admin:ktx:q')).toBeNull();
    ls.setItem('kk:admin:ktx:q', '見る人の記録');
    expect(r.m.get('kk:admin:ktx:q')).toBe('管理者の記録');
    expect(ls.length).toBe(1);
    expect(ls.key(0)).toBe('kk:admin:ktx:q');
    expect(ls.key(1)).toBeNull();
    ls.setItem('kk-gate:admin', 'G');
    expect(r.m.get('kk-gate:admin')).toBe('G');
  });
});

describe('見るだけモードでは Firestore に書かない（src/firestore-guard.js）', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('@firebase/firestore');
    vi.doUnmock('../src/spectate.js');
  });
  async function load(spec) {
    const real = {
      setDoc: vi.fn(() => Promise.resolve('real')),
      updateDoc: vi.fn(() => Promise.resolve('real')),
      deleteDoc: vi.fn(() => Promise.resolve('real')),
      addDoc: vi.fn(() => Promise.resolve('real')),
      writeBatch: vi.fn(() => 'realBatch'),
      runTransaction: vi.fn(() => Promise.resolve('real')),
      getDoc: vi.fn(() => Promise.resolve('snap')),
      doc: vi.fn(() => 'newRef'),
      onSnapshot: vi.fn(),
    };
    vi.doMock('@firebase/firestore', () => real);
    vi.doMock('../src/spectate.js', () => ({ spectating: () => spec }));
    return { g: await import('../src/firestore-guard.js'), real };
  }
  it('ふだんは元の関数をそのまま呼ぶ', async () => {
    const { g, real } = await load(false);
    expect(await g.setDoc('ref', {})).toBe('real');
    expect(await g.deleteDoc('ref')).toBe('real');
    expect(await g.addDoc('col', {})).toBe('real');
    expect(g.writeBatch('db')).toBe('realBatch');
    expect(await g.runTransaction('db', async () => 1)).toBe('real');
    expect(g.onSnapshot).toBe(real.onSnapshot);
  });
  it('見るだけモードでは何も書かずに終わる（失敗にもしない）', async () => {
    const { g, real } = await load(true);
    await expect(g.setDoc('ref', {}, { merge: true })).resolves.toBeUndefined();
    await expect(g.updateDoc('ref', {})).resolves.toBeUndefined();
    await expect(g.deleteDoc('ref')).resolves.toBeUndefined();
    await expect(g.addDoc('col', {})).resolves.toBe('newRef');
    const b = g.writeBatch('db');
    b.set('r', {}).update('r', {}).delete('r');
    await expect(b.commit()).resolves.toBeUndefined();
    // 今日やることの書き込み（src/today-store.js の change）と同じ使い方
    const got = await g.runTransaction('db', async (tx) => {
      const s = await tx.get('ref');
      tx.set('ref', {});
      return s;
    });
    expect(got).toBe('snap');
    for (const f of ['setDoc', 'updateDoc', 'deleteDoc', 'addDoc', 'writeBatch', 'runTransaction']) expect(real[f]).not.toHaveBeenCalled();
  });
});

describe('どこからの書き込みも見張りを通る', () => {
  const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
  it('firebase/firestore を差し替えている（vite.config.js）', () => {
    expect(read('vite.config.js')).toContain("alias: [{ find: /^firebase\\/firestore$/, replacement: fileURLToPath(new URL('./src/firestore-guard.js', import.meta.url)) }]");
  });
  it('@firebase/firestore・firestore/lite を直接読み込むのは見張りだけ', () => {
    for (const n of readdirSync(new URL('../src/', import.meta.url))) {
      if (!n.endsWith('.js') || n === 'firestore-guard.js') continue;
      expect(read('src/' + n), n).not.toMatch(/from '@firebase\/firestore'|firebase\/firestore\/lite/);
    }
  });
  it('src/main.js はほかより先に見るだけモードを読み込む（端末の保存を先に差し替える）', () => {
    const first = read('src/main.js').split('\n').find((l) => l.startsWith('import '));
    expect(first).toBe("import { SPECTATE, showSpectateBar, stopSpectate } from './spectate.js';");
  });
});
