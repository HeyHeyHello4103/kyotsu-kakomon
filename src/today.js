/*
  勉強ホームの「今日やること」のうち、共通テストの項目をこのページでも見せる（本人の希望・2026-12-12
  「やることリストのうち共通テストの内容を共通テスト過去問演習の方にも追加して見れるようにして」）。
  リストは users/{uid}/today/{学習日}（勉強ホームと同じ所）。共通テストの項目は、このページからも足す・時間を入れる・外すができる（下の「このページから今日のリストに足す」）。

  勉強ホーム（暗記カードのリポジトリ）の src/today/logic.ts と同じ決まりで出す：
    - 学習日は朝4時区切り（src/lib/dates.ts の DAY_START_HOUR）
    - 共通テストの項目（k: 'kyotsu'、key は d:回のid・t:回のid・r:科目のコード）。mins は本人が入れた時間（ホームでもこのページでも）
    - 時間に見合う大問（kyotsuPlan）・「第1〜3問」（daiText）・済み（kyotsuState）
    - 進みは、このページが記録から作るまとめ（src/home-sum.js の buildHomeSum）。まとめの日付が学習日でなければ、今日はまだ0
  自分で書いた項目のうち「共テ」「共通テスト」で始まるもの（例「共テ国語・物理の解き直し」）も出す。済みにするのはホームの丸。

  共通テストの決まり（まとめの読み方・時間に見合う大問・済み・「＋ 追加」の並び・案の読み方）は、勉強ホームと同じファイル src/kyotsu-core.ts
  （勉強ホームの src/today/kyotsuCore.ts と一字一句同じ）。学習日は勉強ホームの src/lib/dates.ts と同じファイル src/dates.ts
  （日本時間・朝4時区切り。前はこのページだけ端末の時刻で数えていたので、日本時間でない端末では今日のリストが別の日になっていた。2026-12-29）。
*/

import { DAY_START_HOUR, dayKey } from './dates.ts';
import {
  FREE_MAX,
  KY_CATS,
  KY_LABEL,
  KY_SLACK,
  MINS_MAX,
  cleanMins,
  daiText,
  fmtMins,
  isKyOfferText as kyOfferText,
  isKyRedo,
  kyCatGroups,
  kyotsuBrowse,
  kyotsuEntry,
  kyotsuId,
  kyotsuPlan,
  kyotsuState as kyState,
  kyQuota,
  kyYearGroups,
  matchKyRedo,
  matchKyotsu,
  newEntryId,
  offerLeft,
  offerSig,
  readKyotsuSum,
  readOffer,
  yearHead,
} from './kyotsu-core.ts';

export { DAY_START_HOUR, KY_CATS, KY_LABEL, KY_SLACK, daiText, fmtMins, isKyRedo, kyCatGroups, kyotsuBrowse, kyotsuEntry, kyotsuId, kyotsuPlan, kyYearGroups, offerLeft, offerSig, readOffer, yearHead };

/** 学習日（日本時間・朝4時区切り）の YYYY-MM-DD（勉強ホームの dayKey と同じ） */
export const studyDay = (now) => dayKey(now);

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

export const isKyFree = (t) => /^(共テ|共通テスト)/.test(String(t || '').trim());

/** その日のリストのうち、共通テストの項目と「共テ」で始まる自分で書いた項目。p は朝に決めた順番、m は目安の分 */
export function readTodayKy(raw) {
  const out = [];
  if (!isObj(raw)) return out;
  const meta = isObj(raw.meta) ? raw.meta : {};
  const seen = new Set();
  (Array.isArray(raw.items) ? raw.items : []).forEach((e, i) => {
    if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen.has(e.id)) return;
    const m = isObj(meta[e.id]) ? meta[e.id] : {};
    const p = typeof m.p === 'number' && Number.isInteger(m.p) && m.p >= 1 && m.p <= 99 ? m.p : undefined;
    if (e.k === 'kyotsu' && typeof e.key === 'string' && e.key) {
      seen.add(e.id);
      out.push({ id: e.id, k: 'kyotsu', key: e.key, label: typeof e.label === 'string' ? e.label : e.key, u: e.u === '大問' ? '大問' : '問', n: Math.max(0, Math.round(num(e.n))), mins: cleanMins(e.mins), p, i });
    } else if (e.k === 'free' && typeof e.t === 'string' && isKyFree(e.t)) {
      seen.add(e.id);
      out.push({ id: e.id, k: 'free', label: e.t.trim().slice(0, 60), done: e.done === true, mins: cleanMins(m.m), p, i });
    }
  });
  // ホームと同じ並び：朝に決めた順番の行を先に。共通テストの回は自分で書いた項目より前（ホームの行の並び）
  const rank = (x) => (x.k === 'kyotsu' ? 0 : 1);
  return out.sort((a, b) => (a.p ?? 1000) - (b.p ?? 1000) || rank(a) - rank(b) || a.i - b.i);
}

/**
 * 共通テストの項目の進み（勉強ホームの kyotsuState と同じ。src/kyotsu-core.ts）。
 * sum はこのページが記録から作るまとめ（buildHomeSum の結果）そのまま。読み方は勉強ホームと同じ readKyotsuSum
 */
export function kyotsuState(sum, e, day) {
  return kyState(readKyotsuSum(sum), e, day);
}

/**
 * 画面の行。sub はホームの今日やることと同じ文（時間を入れていないときは「時間を入れると〜が出ます」）。k は 'kyotsu' か 'free'。
 * open は押したときに開く所：{ s: 科目のコード, eid?: 回の id, dai?: 開く大問の番号, review?: 復習の画面 }
 */
export function todayRows(list, sum, day, subjOf) {
  const ks = readKyotsuSum(sum);
  return list.map((e) => {
    if (e.k === 'free') return { id: e.id, k: 'free', label: e.label, sub: '済みはホームの丸で付けます', done: e.done, mins: e.mins, p: e.p, open: null };
    const st = kyState(ks, e, day);
    const redo = isKyRedo(e.key);
    const what = redo ? '問題数' : '大問数';
    const sub = st.plan
      ? redo
        ? `今日の解き直しの上から${st.need}${e.u} ・ 今日 ${st.done}/${st.need} ${e.u}`
        : `${daiText(st.plan)}（${st.need}大問）・ 今日 ${st.done}/${st.need} 大問`
      : e.mins && st.noDs
        ? `${what}はまだ出せません ・ ${st.done}/${st.total} ${e.u}`
        : `時間を入れると${what}が出ます ・ ${st.done}/${st.total} ${e.u}`;
    let open = null;
    if (redo) open = { s: e.key.slice(2), review: true };
    else {
      const eid = e.key.slice(2);
      const s = subjOf(eid);
      if (s) {
        open = { s, eid, timed: e.key.startsWith('t:') };
        // 開く大問：ノルマのうち今日まだ解いていない最初の大問（ノルマがなければ、今日まだ解いていない最初の大問）
        const pool = st.ds ? (st.plan ? st.ds.filter((d) => st.plan.includes(d.n)) : st.ds) : [];
        const next = pool.filter((d) => !d.t).sort((a, b) => a.n - b.n)[0] || pool[0];
        if (next) open.dai = next.n;
      }
    }
    return { id: e.id, k: 'kyotsu', label: e.label, sub, done: st.isDone, mins: e.mins, p: e.p, open };
  });
}

/* ---------- このページから今日のリストに足す（本人の希望・2026-12-12「共通テストのほうでも今日やることリストを追加できるようにできんかな」） ----------
  勉強ホームの「＋ 追加」の共通テストと同じ選び方（科目 → おすすめ・年度から選ぶ）と、同じ形の項目を同じ所（users/{uid}/today/{学習日} の items）に書く。
  勉強ホーム（src/today/logic.ts）の readKyotsuSum・kyotsuBrowse・kyotsuEntry・yearHead と同じ決まり。
  書くのは items（足す・時間・外す）と、外すときの meta のその行だけ。ほかの欄（hide・show・off・snap など）はそのまま残す。
  まだその日のリストがなければ、勉強ホームの「空の日」と同じ形で作る（勉強ホームを使っていない人も、あとでホームを開けば同じリストが出る）。 */

/** まとめ（buildHomeSum の結果）を、勉強ホームの readKyotsuSum で読む（cat の回も items に。s 科目・g 解き方・y・e 回の名前・w 0/1/2） */
export const pickSum = (sum) => readKyotsuSum(sum);

/** おすすめのボタンの文（勉強ホームと同じ） */
export const pickText = (c) => (c.g === 'r' ? '解き直し' : `次の回 ${c.e ?? c.l}${c.g === 't' ? '（通し）' : ''}`);

/** 年度のボタンの小さい文（状態だけ。科目名は kyYearGroups の sub で同じ年度が2つのときだけ） */
export const yearState = (it) => (it.have ? '入っています' : it.c ? '次の回' : it.w === 2 ? '解いた' : it.w === 1 ? '途中' : '');

/** 時間の入力（全角の数字も。3けたまで。勉強ホームの KyTime と同じ） */
export const minsDigits = (v) => String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[^0-9]/g, '').slice(0, 3);
/** 入れた分（1〜480）。それ以外は undefined */
export function minsOk(v) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 1 && n <= MINS_MAX ? n : undefined;
}

/** その日のリストがないときに作る形（勉強ホームの空の日と同じ欄） */
export function newTodayDoc(items, at) {
  return { items, hide: [], show: [], off: { sig: '', took: [], skip: false, fix: false }, meta: {}, snap: [], at };
}

const rawItems = (raw) => (isObj(raw) && Array.isArray(raw.items) ? raw.items : []);

/** 足す：もう入っていれば null（何も書かない）。そうでなければ書く欄 { items } */
export function todayAdd(raw, entry) {
  const items = rawItems(raw);
  if (items.some((e) => isObj(e) && e.id === entry.id)) return null;
  return { items: [...items, entry] };
}

/** 共通テストの項目の時間（分）を入れる・変える。mins が undefined なら外す。その項目がなければ null */
export function todaySetMins(raw, id, mins) {
  const items = rawItems(raw);
  const i = items.findIndex((e) => isObj(e) && e.id === id && e.k === 'kyotsu');
  if (i < 0) return null;
  const e = { ...items[i] };
  const m = cleanMins(mins);
  if (m) e.mins = m;
  else delete e.mins;
  return { items: items.map((x, j) => (j === i ? e : x)) };
}

/** 共通テストの項目を外す（勉強ホームの × と同じく meta のその行も消す）。その項目がなければ null */
export function todayRemove(raw, id) {
  const items = rawItems(raw);
  if (!items.some((e) => isObj(e) && e.id === id && e.k === 'kyotsu')) return null;
  const meta = isObj(raw.meta) ? { ...raw.meta } : {};
  delete meta[id];
  return { items: items.filter((e) => !(isObj(e) && e.id === id)), meta };
}

/* ---------- 毎朝の Claude の案を、このページでも選んで決める（本人の希望・2026-12-13「共テ側でも決められるように」
  「こっちにちゃんと共通テストの内容は全部出て時間決定したりするのもこっちでできるようにして」） ----------
  案は users/{uid}/inbox/{合言葉}（合言葉は users/{uid}/home/offer の code）。勉強ホーム（src/today/logic.ts の readOffer・offerSig・offerLeft・
  isKyOfferText・matchKyotsu・matchKyRedo と、TodayList.tsx の decideOffer）と同じ決まりで、案のうち共通テストの行だけをここに出す。
  ○×と時間を選んで「決める」と、ホームで決めたときと同じ形の項目を同じリストに書く。返事はその日のリストの off に書く：
    sig 答えた案の中身・took ○にした案・no ×にした案・skip 全部×・fix 案の全部に答えた（勉強ホームで決めたときも fix）。
  ここで答えた行は勉強ホームの案から消え、勉強ホームで決めたあとはここにも出ない（二重にならない）。
  案に共通テスト以外の行があれば、それは勉強ホームで決める（ここで共テの行だけ答えても fix にはしない）。 */

const normT = (t) => String(t).replace(/\s+/g, ' ').trim();
const strList = (v) => (Array.isArray(v) ? [...new Set(v.filter((t) => typeof t === 'string'))] : []);

/** その日のリストの、案への返事 */
export function readOff(raw) {
  const o = isObj(raw) && isObj(raw.off) ? raw.off : {};
  return { sig: typeof o.sig === 'string' ? o.sig : '', took: strList(o.took), no: strList(o.no), skip: o.skip === true, fix: o.fix === true };
}

/** 案の文が共通テストの回・解き直しの名前と同じならその項目。「共テ地理の解き直し…」のような文は、科目が1つに決まればその科目の解き直し（勉強ホームの matchKyotsu・matchKyRedo） */
export function matchKyOffer(t, ps) {
  if (!ps) return null;
  return matchKyotsu(t, ps) || matchKyRedo(t, ps);
}

/** 共通テストの案の行か（勉強ホームの isKyOfferText と同じ） */
export function isKyOfferText(t, ps) {
  return kyOfferText(t, ps);
}

/** このページに出す案の行：まだ答えていない共通テストの行。{ t: 文, it: 回・解き直しの項目（なければ null） } */
export function kyOfferRows(offer, raw, day, ps) {
  return offerLeft(offer, day, readOff(raw))
    .filter((t) => isKyOfferText(t, ps))
    .map((t) => ({ t, it: matchKyOffer(t, ps) }));
}

/** 案の行に入れた時間のノルマの文（回は「第1〜3問（3大問）」、解き直しは「16問」）。大問ごとの記録がなければ null（勉強ホームの kyQuota） */
export function kyOfferQuota(sum, it, mins, day) {
  if (!it || !mins) return null;
  return kyQuota(readKyotsuSum(sum), it, mins, day);
}

/** 自分で書く項目の id（勉強ホームの newEntryId と同じ形） */
export function newFreeId(now = Date.now()) {
  return newEntryId(now);
}

/**
 * 案を決める。picks は [{ t, yes, mins }]（ここに出した行への○×と、入れた時間）。書く欄 { items, meta, off } か、書かないなら null。
 * 勉強ホームの decideOffer と同じ形の項目にする：回・解き直しは共通テストの項目（時間は項目の mins）、それ以外の共テの文は自分で書く項目（時間は meta の m）。
 * 順番（meta の p）は、○にした案（前に答えた分も）を案の順に 1, 2, 3…。案がもう変わっていた・勉強ホームで決めた後なら null
 */
export function todayDecide(raw, offer, picks, day, ps, mkId = newFreeId) {
  if (!offer || offer.day !== day) return null;
  const sig = offerSig(offer);
  const prev = readOff(raw);
  if (prev.fix && prev.sig === sig) return null;
  const left = new Set(offerLeft(offer, day, prev));
  const ans = (Array.isArray(picks) ? picks : []).filter((x) => x && left.has(x.t));
  if (!ans.length) return null;
  const same = prev.sig === sig && !prev.fix;
  const took = [...new Set([...(same ? prev.took : []), ...ans.filter((x) => x.yes).map((x) => x.t)])];
  const no = [...new Set([...(same ? prev.no : []), ...ans.filter((x) => !x.yes).map((x) => x.t)])];
  const order = offer.items.filter((t) => took.includes(t));
  const pOf = (t) => order.indexOf(t) + 1;
  let items = [...rawItems(raw)];
  const meta = isObj(raw) && isObj(raw.meta) ? { ...raw.meta } : {};
  const keyOf = (t) => {
    const it = matchKyOffer(t, ps);
    if (it) return kyotsuId(it.k);
    const f = items.find((e) => isObj(e) && e.k === 'free' && e.t === t);
    return f ? f.id : null;
  };
  ans.forEach((x, i) => {
    if (!x.yes) return;
    const km = minsOk(x.mins);
    const it = matchKyOffer(x.t, ps);
    let id;
    if (it) {
      const en = kyotsuEntry(it);
      id = en.id;
      const at = items.findIndex((e) => isObj(e) && e.id === id);
      if (at < 0) items.push(km ? { ...en, mins: km } : en);
      else if (km && items[at].k === 'kyotsu') items[at] = { ...items[at], mins: km };
      meta[id] = { p: pOf(x.t) };
    } else {
      const f = items.find((e) => isObj(e) && e.k === 'free' && e.t === x.t);
      id = f ? f.id : mkId() + i;
      if (!f) items.push({ id, k: 'free', t: x.t, done: false });
      meta[id] = km ? { m: km, p: pOf(x.t) } : { p: pOf(x.t) };
    }
  });
  // 前に○にした案の順番も、案の順に付け直す
  for (const t of took) {
    if (ans.some((x) => x.t === t)) continue;
    const id = keyOf(t);
    if (id && isObj(meta[id])) meta[id] = { ...meta[id], p: pOf(t) };
  }
  const fix = offer.items.every((t) => took.includes(t) || no.includes(t));
  return { items, meta, off: { sig, took, no, skip: fix && took.length === 0, fix } };
}

/*
  共通テスト専用の毎朝の案（users/{uid}/kyoffer/today。2026-12-13〜。本人の希望「ホームとは関係なく、共通テストのとこだけで完結させたい」）。
  毎朝5:30にサーバー（勉強ホームの tools/claude-offer）が、共テの候補の名前そのままの行と目安の分を書く（勉強ホームの案には共テの行を入れない）。
  ○×の返事は今日のリストの koff に書く（勉強ホームの案の off とは別。形は off と同じ { sig, took, no, skip, fix }）。
  決めた行は共通テストの項目として今日のリストに入る（勉強ホームの今日やることにも出る）。
*/

/** 共テ専用の案の返事（今日のリストの koff） */
export function readKyOff(raw) {
  return readOff(isObj(raw) ? { off: raw.koff } : null);
}

/**
 * 共テ専用の案を読む（readOffer と同じ決まりに、行ごとの回・解き直しの見出し its を足す）。
 * its[i] は案を作ったときの候補 { k, u, n }（2026-12-14〜。ない古い案もある）
 */
export function readKyOffer(raw) {
  const o = readOffer(raw);
  if (!o) return null;
  const src = isObj(raw) && Array.isArray(raw.items) ? raw.items.map((t) => (typeof t === 'string' ? normT(t).slice(0, FREE_MAX) : null)) : [];
  const rawIts = isObj(raw) && Array.isArray(raw.its) ? raw.its : [];
  o.its = o.items.map((t) => {
    const x = rawIts[src.indexOf(t)];
    return isObj(x) && typeof x.k === 'string' && x.k ? { k: x.k, u: x.u === '大問' ? '大問' : '問', n: Math.max(0, Math.round(num(x.n))) } : null;
  });
  return o;
}

/**
 * 共テ専用の案の行を、いまの候補の回・解き直しに当てる（決める対象）。{ t, it, m: 目安の分（なければ null） }
 * 名前が同じ候補 → 案を作ったときと同じ回（its の k）→ 案を作ったときの見出しのまま、の順で探す。
 * 朝に案を作った後でその回を解き進めて候補が変わっても、行を消さないため
 */
function kyOwnAll(kyo, ps) {
  if (!kyo) return [];
  const list = ps && Array.isArray(ps.items) ? ps.items : [];
  const out = [];
  kyo.items.forEach((t, i) => {
    const want = normT(t);
    const meta = Array.isArray(kyo.its) ? kyo.its[i] : null;
    const it = list.find((x) => normT(x.l) === want) || (meta && list.find((x) => x.k === meta.k)) || (meta ? { k: meta.k, l: t, u: meta.u, n: meta.n } : null);
    if (it) out.push({ t, it, m: kyo.mins[i] ?? null });
  });
  return out;
}

/** 共テ専用の案の今の様子：'none'（その日の案がない）／'open'（答えていない行がある）／'skip'（全部×）／'done'（決めた）／'nomatch'（候補と合う行がない） */
export function kyOwnState(kyo, raw, day, ps) {
  if (!kyo || kyo.day !== day) return 'none';
  const off = readKyOff(raw);
  if (off.fix && off.sig === offerSig(kyo)) return off.skip ? 'skip' : 'done';
  if (!kyOwnAll(kyo, ps).length) return 'nomatch';
  return kyOwnRows(kyo, raw, day, ps).length ? 'open' : 'done';
}

/** このページに出す共テ専用の案の行（まだ答えていないもの） */
export function kyOwnRows(kyo, raw, day, ps) {
  if (!kyo || kyo.day !== day) return [];
  const left = new Set(offerLeft(kyo, day, readKyOff(raw)));
  return kyOwnAll(kyo, ps).filter((r) => left.has(r.t));
}

/**
 * 共テ専用の案を決める。picks は [{ t, yes, mins }]（今出ている行）。返すのは { items, meta, koff }、変えることがなければ null。
 * ○の行は共通テストの項目として足す（時間が入っていればその分）。並び（meta の p）は案の順
 */
export function todayDecideKy(raw, kyo, picks, day, ps) {
  if (!kyo || kyo.day !== day) return null;
  const sig = offerSig(kyo);
  const prev = readKyOff(raw);
  if (prev.fix && prev.sig === sig) return null;
  const all = kyOwnAll(kyo, ps);
  const left = new Set(offerLeft(kyo, day, prev));
  const ans = (Array.isArray(picks) ? picks : []).filter((x) => x && left.has(x.t) && all.some((r) => r.t === x.t));
  if (!ans.length) return null;
  const same = prev.sig === sig && !prev.fix;
  const took = [...new Set([...(same ? prev.took : []), ...ans.filter((x) => x.yes).map((x) => x.t)])];
  const no = [...new Set([...(same ? prev.no : []), ...ans.filter((x) => !x.yes).map((x) => x.t)])];
  const order = kyo.items.filter((t) => took.includes(t));
  const pOf = (t) => order.indexOf(t) + 1;
  const items = [...rawItems(raw)];
  const meta = isObj(raw) && isObj(raw.meta) ? { ...raw.meta } : {};
  for (const r of all) {
    if (!took.includes(r.t)) continue;
    const id = kyotsuId(r.it.k);
    const x = ans.find((a) => a.t === r.t);
    const km = x ? minsOk(x.mins) : null;
    const at = items.findIndex((e) => isObj(e) && e.id === id);
    if (x) {
      const en = kyotsuEntry(r.it);
      if (at < 0) items.push(km ? { ...en, mins: km } : en);
      else if (km && items[at].k === 'kyotsu') items[at] = { ...items[at], mins: km };
    }
    if (x || isObj(meta[id])) meta[id] = { ...(isObj(meta[id]) ? meta[id] : {}), p: pOf(r.t) };
  }
  const fix = all.every((r) => took.includes(r.t) || no.includes(r.t));
  return { items, meta, koff: { sig, took, no, skip: fix && took.length === 0, fix } };
}
