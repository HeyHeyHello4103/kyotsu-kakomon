// 記録の保存先。アーティファクトの db と同じ使い方（collection(名前).doc(id).get/set/delete、collection(名前).onSnapshot）
// ができるものを、Firestore の上に作る。
//
// 置き場所（暗記カードと同じプロジェクト。users/{uid} の下は本人だけが読み書きできる）：
//   users/{uid}/kakomon_q/{回のid}    設問ごとの記録。{ 設問id: JSONの文字列, … }
//   users/{uid}/kakomon_t/{回のid}    通し演習の結果。{ 結果のid: JSONの文字列, … }
//   users/{uid}/kakomon_dr/{回のid}   通し演習の途中。{ 範囲のキー: JSONの文字列, … }
//   users/{uid}/kakomon_ink/{キー}     書き込み。{ j: JSONの文字列, upd: 更新時刻 }
//
// q・t・dr は回ごとに1つのドキュメントにまとめる（開くたびの読み取りを、解いた問の数ではなく回の数で済ませる。
// 無料プランの読み取りは1日5万回まで）。中身を JSON の文字列にするのは、Firestore が配列の中の配列を保存できないため。
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, onSnapshot, setDoc } from 'firebase/firestore';

export const CHUNKED = ['q', 't', 'dr'];
const ALL = [...CHUNKED, 'ink'];

/** 記録のキー（c2024m-1-3 など）から、まとめるドキュメントの id（回の id）を決める */
export function chunkOf(id) {
  const head = String(id).split('-')[0];
  return safeId(head || '_');
}

/** Firestore のドキュメント id に使えない文字（/）や名前（. ..）を避ける */
export function safeId(id) {
  const s = String(id).replace(/\//g, '_');
  return s === '.' || s === '..' || /^__.*__$/.test(s) ? '_' + s : s;
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function parse(s) {
  try {
    const v = JSON.parse(s);
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
}

/** まとめたドキュメントの中身を、記録の一覧（id と中身）に広げる。同じ文字列は前に読んだものを使い回す */
export function flatten(chunks, memo = new Map()) {
  const out = [];
  for (const data of chunks) {
    for (const [id, s] of Object.entries(data || {})) {
      if (typeof s !== 'string') continue;
      let m = memo.get(id);
      if (!m || m.s !== s) {
        m = { s, v: parse(s) };
        memo.set(id, m);
      }
      if (m.v) out.push({ id, v: m.v });
    }
  }
  return out;
}

const snapDoc = (id, v) => ({ id, exists: !!v, data: () => v });

export function createDb(fs, uid) {
  const col = (name) => collection(fs, 'users', uid, 'kakomon_' + name);
  const ref = (name, id) => doc(col(name), CHUNKED.includes(name) ? chunkOf(id) : safeId(id));

  return {
    collection(name) {
      if (!ALL.includes(name)) throw new Error('知らない記録の種類です: ' + name);
      const chunked = CHUNKED.includes(name);
      return {
        doc(id) {
          id = String(id);
          return {
            async get() {
              const s = await getDoc(ref(name, id));
              const d = s.exists() ? s.data() : null;
              const v = d ? parse(chunked ? d[id] : d.j) : null;
              return snapDoc(id, v);
            },
            set(body) {
              const json = JSON.stringify(body);
              return chunked
                ? setDoc(ref(name, id), { [id]: json }, { merge: true })
                : setDoc(ref(name, id), { j: json, upd: +body?.upd || 0 });
            },
            delete() {
              return chunked ? setDoc(ref(name, id), { [id]: deleteField() }, { merge: true }) : deleteDoc(ref(name, id));
            },
          };
        },
        // fromCache：端末の写し（Firestore のキャッシュ）だけから作った一覧なら true。写しは欠けていることがあるので、
        // 使う側（src/app.js の connect）は、保存先で確かめた一覧（false）が届くまで、記録を書き換える処理を待つ。
        // 写しから保存先に変わったとき（中身が同じでも）にも知らせる。書き込み中の印だけが変わったときは知らせない
        onSnapshot(next, error) {
          const memo = new Map();
          let last = null;
          return onSnapshot(
            col(name),
            { includeMetadataChanges: true },
            (snap) => {
              const fromCache = snap.metadata.fromCache;
              if (last !== null && last === fromCache && snap.docChanges().length === 0) return;
              last = fromCache;
              const docs = chunked
                ? flatten(snap.docs.map((d) => d.data()), memo).map((x) => snapDoc(x.id, x.v))
                : snap.docs.map((d) => snapDoc(d.id, parse(d.data().j)));
              next({ docs, fromCache });
            },
            error,
          );
        },
      };
    },
  };
}

// ---------- 書き出しと取り込み ----------

/** 自分の記録をすべて書き出す（アーティファクトの「記録を書き出す」と同じ形） */
export async function exportAll(fs, uid) {
  const out = { v: 1, from: 'site', at: new Date().toISOString(), q: {}, t: {}, dr: {}, ink: {} };
  for (const name of ALL) {
    const snap = await getDocs(collection(fs, 'users', uid, 'kakomon_' + name));
    if (CHUNKED.includes(name)) for (const x of flatten(snap.docs.map((d) => d.data()))) out[name][x.id] = x.v;
    else
      for (const d of snap.docs) {
        const v = parse(d.data().j);
        if (v) out.ink[d.id] = v;
      }
  }
  return out;
}

/** 取り込むファイルを読んで、形を確かめる。おかしなところがあれば Error */
export function readExport(text) {
  let o;
  try {
    o = JSON.parse(String(text).replace(/^﻿/, ''));
  } catch {
    throw new Error('記録のファイルとして読めませんでした（JSON ではありません）');
  }
  if (!isObj(o) || !ALL.some((k) => isObj(o[k]))) throw new Error('記録のファイルではないようです（q・t・dr・ink がありません）');
  const res = {};
  for (const k of ALL) {
    res[k] = {};
    for (const [id, v] of Object.entries(isObj(o[k]) ? o[k] : {})) {
      if (!isObj(v) || !id || id.length > 200 || id.includes('/')) continue;
      res[k][id] = v;
    }
  }
  return res;
}

const stamp = (name, v) => +(name === 't' ? v.ts : v.upd) || 0;

/**
 * 取り込み。今ある記録より新しいもの（t は今ないもの）だけを書く。
 * 戻り値：種類ごとの { add: 書いた数, skip: 今のほうが新しいので書かなかった数 }
 */
export async function importAll(fs, uid, data) {
  const result = {};
  for (const name of ALL) {
    const items = Object.entries(data[name] || {});
    const r = (result[name] = { add: 0, skip: 0 });
    if (!items.length) continue;
    const chunked = CHUNKED.includes(name);
    const groups = new Map();
    for (const [id, v] of items) {
      const key = chunked ? chunkOf(id) : safeId(id);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push([id, v]);
    }
    for (const [key, list] of groups) {
      const dref = doc(fs, 'users', uid, 'kakomon_' + name, key);
      const cur = await getDoc(dref);
      const have = cur.exists() ? cur.data() : {};
      if (chunked) {
        const write = {};
        for (const [id, v] of list) {
          const old = typeof have[id] === 'string' ? parse(have[id]) : null;
          if (old && (name === 't' || stamp(name, old) >= stamp(name, v))) r.skip++;
          else {
            write[id] = JSON.stringify(v);
            r.add++;
          }
        }
        if (Object.keys(write).length) await setDoc(dref, write, { merge: true });
      } else {
        const [, v] = list[list.length - 1];
        const old = cur.exists() ? parse(have.j) : null;
        if (old && stamp(name, old) >= stamp(name, v)) r.skip++;
        else {
          await setDoc(dref, { j: JSON.stringify(v), upd: stamp(name, v) });
          r.add++;
        }
      }
    }
  }
  return result;
}
