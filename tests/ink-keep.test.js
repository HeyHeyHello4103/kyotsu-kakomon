// 書き込みを電波がないときも消さないための決まり（src/ink-keep.js と、それを使う src/app.js）。
// 2026-12-29：保存先を読めないと「書き込みはない」とみなして、前の書き込みを消したり上書きしたりしていた
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BASE_NONE, hasVer, joinInk, joinVer, mergeInk, minusInk } from '../src/ink-keep.js';

const st = (x, c = 'k') => ({ c, w: 3, p: [x, 10, x, 20] });
const pg = (...xs) => ({ 0: xs.map((x) => st(x)) });
const xs = (pages) => Object.fromEntries(Object.entries(pages).map(([k, a]) => [k, a.map((s) => s.p[0])]));

describe('線を足す・引く', () => {
  it('同じ線は1本にして、どちらの線も残す', () => {
    expect(xs(mergeInk(pg(1, 2), { 0: [st(2), st(3)], 1: [st(4)] }))).toEqual({ 0: [1, 2, 3], 1: [4] });
  });
  it('色が違えば別の線', () => {
    expect(mergeInk({ 0: [st(1, 'k')] }, { 0: [st(1, 'r')] })[0]).toHaveLength(2);
  });
  it('もとの書き込みは変えない・空でもよい', () => {
    const a = pg(1), b = pg(2);
    mergeInk(a, b);
    expect([xs(a), xs(b)]).toEqual([{ 0: [1] }, { 0: [2] }]);
    expect(mergeInk({}, {})).toEqual({});
    expect(xs(mergeInk({}, pg(1)))).toEqual({ 0: [1] });
  });
  it('しまった分を引くと、あとに書いた分だけになる', () => {
    expect(xs(minusInk({ 0: [st(1), st(2)], 1: [st(3)] }, { 0: [st(1)], 1: [st(3)] }))).toEqual({ 0: [2] });
    expect(minusInk(pg(1), pg(1))).toEqual({});
  });
});

describe('この端末の控え L と保存先 R を合わせる', () => {
  const L = (pages, upd, b) => ({ pages, upd, b });
  it('片方だけならそれ。両方なければ null', () => {
    expect(joinInk(null, null)).toBe(null);
    expect(joinInk(null, { pages: pg(1), upd: 5 })).toEqual({ pages: pg(1), upd: 5, v: {}, mine: false });
    expect(joinInk(L(pg(1), 5, BASE_NONE), null)).toEqual({ pages: pg(1), upd: 5, v: {}, mine: true });
  });
  it('読めないまま書いた分（b=BASE_NONE）は、保存先の前の書き込みと両方残す', () => {
    const j = joinInk(L(pg(9), 100, BASE_NONE), { pages: pg(1), upd: 5 });
    expect([xs(j.pages), j.mine, j.upd]).toEqual([{ 0: [1, 9] }, true, 100]);
    expect(xs(joinInk(L(pg(9), 100, BASE_NONE), { pages: pg(1) }).pages)).toEqual({ 0: [1, 9] });   // upd のない古い書き込みでも
  });
  it('もとにした版から保存先が変わっていなければ、控えのとおり（消した線は戻らない）', () => {
    const j = joinInk(L(pg(2), 100, 50), { pages: pg(1, 2), upd: 50 });
    expect([xs(j.pages), j.mine]).toEqual([{ 0: [2] }, true]);
  });
  it('そのあいだに別の端末で書いていたら、どちらが新しくても両方残す', () => {
    expect(xs(joinInk(L(pg(2), 100, 50), { pages: pg(1), upd: 70 }).pages)).toEqual({ 0: [1, 2] });
    expect(xs(joinInk(L(pg(2), 100, 50), { pages: pg(1), upd: 170 }).pages)).toEqual({ 0: [1, 2] });
  });
  it('同じ版ならもう保存できている', () => {
    expect(joinInk(L(pg(1), 100, 50), { pages: pg(1), upd: 100 }).mine).toBe(false);
  });
  it('b のない前からの控えは、今までどおり新しいほう', () => {
    expect(joinInk({ pages: pg(2), upd: 5 }, { pages: pg(1), upd: 9 })).toEqual({ pages: pg(1), upd: 9, v: {}, mine: false });
    expect(joinInk({ pages: pg(2), upd: 9 }, { pages: pg(1), upd: 5 })).toEqual({ pages: pg(2), upd: 9, v: {}, mine: true });
  });
});

describe('版（v）で、どちらが相手を含むかを見分ける', () => {
  const L = (pages, v, b = BASE_NONE) => ({ pages, upd: Math.max(...Object.values(v)), v, b });
  const R = (pages, v) => ({ pages, upd: Math.max(...Object.values(v)), v });
  it('版の比べ方・合わせ方', () => {
    expect([hasVer({ a: 5, b: 3 }, { a: 5 }), hasVer({ a: 4 }, { a: 5 }), hasVer(null, { a: 1 }), hasVer({ a: 1 }, null)]).toEqual([true, false, false, true]);
    expect(joinVer({ a: 5, b: 3 }, { b: 4, c: 1 })).toEqual({ a: 5, b: 4, c: 1 });
    expect(joinVer(null, null)).toEqual({});
  });
  it('閉じる直前の控えが残っていても、別の端末がそれを読んで消した・しまったあとなら戻さない', () => {
    expect(joinInk(L(pg(1, 2), { ipad: 100 }, 50), R(pg(2), { ipad: 100, pc: 300 }))).toEqual({ pages: pg(2), upd: 300, v: { ipad: 100, pc: 300 }, mine: false });
    expect(joinInk(L(pg(1), { ipad: 100 }, 50), R({}, { ipad: 100, pc: 300 })).pages).toEqual({});
  });
  it('控えを読まずに別の端末で書いた分とは、両方残す（時計がずれていても）', () => {
    const j = joinInk(L(pg(1), { ipad: 100 }, 50), R(pg(9), { pc: 60 }));
    expect([xs(j.pages), j.mine, j.v]).toEqual([{ 0: [9, 1] }, true, { ipad: 100, pc: 60 }]);
    expect(xs(joinInk(L(pg(1), { ipad: 100, pc: 40 }, 500), R(pg(9), { pc: 60 })).pages)).toEqual({ 0: [9, 1] });
  });
  it('保存先の分を読んでから書いた控えは、そのまま送る（消した線は戻らない）', () => {
    const j = joinInk(L(pg(2), { ipad: 100, pc: 60 }, 60), R(pg(1, 2), { pc: 60 }));
    expect([xs(j.pages), j.mine]).toEqual([{ 0: [2] }, true]);
  });
});

describe('src/app.js での使い方', () => {
  const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const body = (name) => {
    const i = app.indexOf('  function ' + name + '(');
    expect(i, name).toBeGreaterThan(0);
    return app.slice(i, app.indexOf('\n  }', i));
  };
  it('しまう前に、今のキーもしまう先も保存先から読めたことを確かめる（この順に）', () => {
    const f = body('settleHold');
    expect(f.indexOf('readInk(key, true)')).toBeGreaterThan(0);
    expect(f.indexOf('readInk(ak, true)')).toBeGreaterThan(f.indexOf('readInk(key, true)'));
    expect(body('stashInk')).toContain('readInk(key, true)');
  });
  it('書いた分は、送る前にこの端末に控える。保存先をまだ読めていなければ印（u）を付ける', () => {
    const f = body('saveInk');
    expect(f).toContain('if (!S.inkOk) body.u = 1;');
    expect(f.indexOf('cpSet("ktx:ink:" + key, body)')).toBeLessThan(f.indexOf('return sendInk(key)'));
  });
  it('保存先にも版（v）を書き、白紙にするときは消さずに白紙を書く', () => {
    expect(body('sendInk')).toContain('.set({ pages:c.pages, upd:c.upd, v:c.v || {} })');
    expect(body('clearInkDoc')).toContain('.set({ pages:{}, upd:e.upd, v:e.v })');
    expect(app).not.toContain('collection("ink").doc(key).delete()');
  });
  it('印のある控えは、保存先を読んで合わせてから送る', () => {
    expect(body('sendInk')).toContain('(L.u ? checkInk(key) : Promise.resolve())');
  });
  it('解き直し・通しをもう一度は、前の書き込みをしまい終わるまで別の控えに書く', () => {
    for (const f of ['freshStart', 'redoNow', 'startTimed']) expect(body(f)).toContain('startHold(');
    expect(body('saveHold')).toContain('cpSet("ktx:inkh:" + hd.key');
  });
  it('しまう先に別の書き込みがあれば、上書きする前に別の名前で残す（記録を消したあとの解き直し）', () => {
    expect(body('settleHold')).toContain('putAway(ak, put, v)');   /* put：しまう分（〔 〕ごとに解いたときに前の前の回に書いた分 add も合わせる。2026-12-30） */
    expect(body('stashInk')).toContain('putAway(archKey(key, tag), pages, old)');
    const f = body('putAway');
    expect(f.indexOf('keepInk(archKey(ak, "x" + (+old.upd || 0)), had)')).toBeGreaterThan(0);
    expect(f).toContain('ok ? keepInk(ak, pages) : false');
  });
  it('通しを新しく始めるときは、前の結果がなくても、今のキーに残っている書き込みをしまってから白紙にする', () => {
    const f = body('startTimed');
    expect(f).toContain('if (prev || nw) { noInk(); startHold(ss, ik, prev ? prev.id : "x" + Date.now(), 0, nw); } else loadInk(ik);');
    expect(f).toContain('if (dr.el === 0) saveDraft();');
  });
  it('保存待ちの記録は、画面を離れるときにこの端末にも置く', () => {
    expect(app).toContain('keepRecs(Object.keys(S.pending)); }');
  });
});
