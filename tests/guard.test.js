// 記録が読めなくなる変更を防ぐ見張り（docs/AUTOMERGE.md）。
// ここに並べたのは、保存した記録・書き込みのキーと座標の基準そのもの。変えると、今までの記録や書き込みが読めなくなる。
// どうしても変えるときは、古いキーの記録を新しいキーへ移す処理を先に入れてから、このファイルも直す（このファイルの変更は自動ではマージされない）。
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('src/app.js');
const main = read('src/main.js');
const store = read('src/store.js');

describe('記録のキーを変えていない', () => {
  it.each([
    // 書き込みの座標の基準
    'var PW = 2000;',
    // この端末に保存するキー（本体と控え）
    'var LSP = env.lsPrefix || "";',
    'lsSet("ktx:q", S.rec); lsSet("ktx:t", S.att); lsSet("ktx:dr", S.dr);',
    'lsSet("ktxbk", { v:1, at:Date.now(), q:S.rec, t:S.att, dr:S.dr });',
    'lsSet("ktx:ink:" + key, body)',
    'lsSet("ktxbk:ink:" + key, body)',
    // 書き込みのキー（設問別・大問別・通し）
    'loadInk("q-" + qid)',
    'loadInk("b-" + eid + "-" + n)',
    'function inkKeyT(e, dais){ return "t-" + e.id + (e.per ? "-" + dais.join("") : ""); }',
    // 通しの記録の範囲のキー
    'function scopeKey(eid, dais){ return eid + "-" + dais.join(""); }',
    // 保存先の名前
    'S.db.collection("ink").doc(key)',
  ])('src/app.js に「%s」がある', (s) => {
    expect(app).toContain(s);
  });

  it('この端末に保存するキーの頭（ログインした人ごと）', () => {
    expect(main).toContain("lsPrefix: 'kk:' + user.uid + ':'");
  });

  it('アカウントの保存先（users/{uid}/kakomon_q・_t・_dr・_ink）', () => {
    expect(store).toContain("collection(fs, 'users', uid, 'kakomon_' + name)");
    expect(store).toContain("export const CHUNKED = ['q', 't', 'dr'];");
    expect(store).toContain("const ALL = [...CHUNKED, 'ink'];");
  });
});
