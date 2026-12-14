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
*/

export const DAY_START_HOUR = 4;
const pad = (n) => String(n).padStart(2, '0');

/** 学習日（朝4時区切り）の YYYY-MM-DD */
export function studyDay(now) {
  const d = new Date(now);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const MINS_MAX = 480;
function cleanMins(v) {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : NaN;
  return n > 0 ? Math.min(n, MINS_MAX) : undefined;
}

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

/** 共通テスト側の cat の大問ごと（"番号:分:いつか解いた:今日解いた" を , でつないだ文） */
function readDaiStr(t) {
  const out = [];
  for (const p of String(t || '').split(',')) {
    const [n, m, w, td] = p.split(':').map(Number);
    if (!Number.isFinite(n)) continue;
    out.push({ n, m: Math.max(1, Math.round(Number.isFinite(m) ? m : 0)), w: w === 1, t: td === 1 });
  }
  return out.length ? out : null;
}

/** まとめ（buildHomeSum の結果）から、キーの項目を探す（items になければ cat から。cat だけの回は今日はまだ0） */
export function findSumItem(sum, key) {
  if (!sum) return null;
  const it = (sum.items || []).find((x) => x.k === key);
  if (it) return { n: it.n, t: it.t, ds: Array.isArray(it.ds) ? it.ds.map((d) => ({ n: d.n, m: d.m, w: !!d.w, t: !!d.t })) : null };
  for (const c of sum.cat || []) {
    const x = (c.ex || []).find((y) => y.k === key);
    if (x) return { n: x.n, t: 0, ds: x.d ? readDaiStr(x.d) : null };
  }
  return null;
}

/** 時間を入れたときに、目安の合計がその時間の1割増しまでなら入れる */
export const KY_SLACK = 1.1;

/** 入れた時間（分）に見合う大問（勉強ホームの kyotsuPlan と同じ） */
export function kyotsuPlan(ds, mins) {
  const byN = (a, b) => a.n - b.n;
  const order = [...ds.filter((d) => !d.w || d.t).sort(byN), ...ds.filter((d) => d.w && !d.t).sort(byN)];
  const out = [];
  let acc = 0;
  for (const d of order) {
    if (out.length && acc + d.m > mins * KY_SLACK) break;
    acc += d.m;
    out.push(d.n);
  }
  return out.sort((a, b) => a - b);
}

/** 大問の番号を「第1〜3問」「第1・3問」のように */
export function daiText(ns) {
  if (!ns.length) return '';
  const u = [...new Set(ns)].sort((a, b) => a - b);
  const contiguous = u.every((n, i) => i === 0 || n === u[i - 1] + 1);
  if (u.length === 1) return `第${u[0]}問`;
  return contiguous ? `第${u[0]}〜${u[u.length - 1]}問` : `第${u.join('・')}問`;
}

export const isKyRedo = (key) => String(key).startsWith('r:');

/** 共通テストの項目の進み（勉強ホームの kyotsuState と同じ） */
export function kyotsuState(sum, e, day) {
  const it = findSumItem(sum, e.key);
  const today = !!sum && sum.day === day;
  const ds = it && it.ds ? it.ds.map((d) => ({ ...d, t: today && d.t })) : null;
  if (e.mins && ds) {
    const plan = kyotsuPlan(ds, e.mins);
    const doneN = ds.filter((d) => d.t).length;
    return { plan, need: plan.length, done: Math.min(doneN, plan.length), isDone: doneN >= plan.length, total: ds.length, noDs: false, ds };
  }
  const total = (it && it.n) || e.n;
  const done = today && it ? Math.min(it.t, total) : 0;
  return { plan: null, need: total, done, isDone: total > 0 && done >= total, total, noDs: !ds, ds };
}

/** 時間の表示（ホームと同じ「1時間30分」「45分」） */
export function fmtMins(m) {
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h}時間${r}分` : `${h}時間`) : `${r}分`;
}

/**
 * 画面の行。sub はホームの今日やることと同じ文（時間を入れていないときは「時間を入れると〜が出ます」）。k は 'kyotsu' か 'free'。
 * open は押したときに開く所：{ s: 科目のコード, eid?: 回の id, dai?: 開く大問の番号, review?: 復習の画面 }
 */
export function todayRows(list, sum, day, subjOf) {
  return list.map((e) => {
    if (e.k === 'free') return { id: e.id, k: 'free', label: e.label, sub: '自分で書いた項目 ・ 済みはホームの丸で付けます', done: e.done, mins: e.mins, p: e.p, open: null };
    const st = kyotsuState(sum, e, day);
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

const FREE_MAX = 60;
export const kyotsuId = (key) => 'kt:' + key;
/** 勉強ホームの kyotsuEntry と同じ形 */
export const kyotsuEntry = (it) => ({ id: kyotsuId(it.k), k: 'kyotsu', key: it.k, label: it.l, u: it.u, n: it.n });

/** まとめ（buildHomeSum の結果）を、勉強ホームの readKyotsuSum と同じ形に（cat の回も items に。s 科目・g 解き方・y・e 回の名前・w 0/1/2） */
export function pickSum(sum) {
  if (!isObj(sum) || !Array.isArray(sum.items)) return null;
  const items = [];
  for (const x of sum.items) {
    if (!isObj(x) || typeof x.k !== 'string' || !x.k || typeof x.l !== 'string' || !x.l) continue;
    const it = { k: x.k, l: x.l.slice(0, FREE_MAX), u: x.u === '大問' ? '大問' : '問', n: Math.max(0, Math.round(num(x.n))), t: Math.max(0, Math.round(num(x.t))), c: x.c === 1 || x.c === true };
    if (isKyRedo(it.k)) {
      it.s = it.k.slice(2);
      it.g = 'r';
    }
    items.push(it);
  }
  const subj = [];
  const byK = new Map(items.map((it) => [it.k, it]));
  for (const c of Array.isArray(sum.cat) ? sum.cat : []) {
    if (!isObj(c) || typeof c.n !== 'string' || !c.n || !Array.isArray(c.ex)) continue;
    const code = typeof c.s === 'string' && c.s ? c.s : c.n;
    const unit = c.u === '大問' ? '大問' : '問';
    subj.push({ s: code, n: c.n.slice(0, FREE_MAX), u: unit });
    for (const x of c.ex) {
      if (!isObj(x) || typeof x.k !== 'string' || !x.k || typeof x.l !== 'string' || !x.l) continue;
      const g = x.g === 't' ? 't' : 'd';
      const add = { s: code, g, y: Math.round(num(x.y)), e: typeof x.e === 'string' && x.e ? x.e.slice(0, FREE_MAX) : String(x.y), w: x.w === 2 ? 2 : x.w === 1 ? 1 : 0 };
      const have = byK.get(x.k);
      if (have) {
        Object.assign(have, add);
        continue;
      }
      const it = { k: x.k, l: x.l.slice(0, FREE_MAX), u: g === 't' ? '大問' : unit, n: Math.max(0, Math.round(num(x.n))), t: 0, c: false, ...add };
      items.push(it);
      byK.set(it.k, it);
    }
  }
  return { day: sum.day, items, subj };
}

/**
 * 「＋ 追加」の科目ごと（勉強ホームの kyotsuBrowse と同じ）：
 * { s, n, pick: おすすめ（今日の解き直し・次の回。リストにない回だけ。解き直しが先）, modes: [{ g: 'd'|'t', tag, list: 新しい年度から（have: もう入っている） }] }
 * haveIds はその日のリストの項目の id
 */
export function kyotsuBrowse(ps, haveIds) {
  if (!ps) return [];
  const have = new Set(haveIds);
  const cands = ps.items.filter((it) => it.c && !have.has(kyotsuId(it.k)));
  const out = [];
  for (const sj of ps.subj) {
    const mine = ps.items.filter((it) => it.s === sj.s);
    const pick = cands.filter((it) => it.s === sj.s).sort((a, b) => (a.g === 'r' ? -1 : 0) - (b.g === 'r' ? -1 : 0));
    const modes = [];
    for (const g of ['d', 't']) {
      const list = mine
        .filter((it) => it.g === g)
        .sort((a, b) => (b.y ?? 0) - (a.y ?? 0) || (a.e ?? '').localeCompare(b.e ?? '', 'ja'))
        .map((it) => ({ ...it, have: have.has(kyotsuId(it.k)) }));
      if (list.length) modes.push({ g, tag: g === 't' ? '通し' : sj.u === '大問' ? '大問別' : '設問別', list });
    }
    if (pick.length || modes.length) out.push({ s: sj.s, n: sj.n, pick, modes });
  }
  return out;
}

/** 年度のボタンの見出し（勉強ホームの yearHead と同じ）。「2024 本試 地理B」→ ["2024 本試", "地理B"] */
export function yearHead(e) {
  const m = /^(\d{4}\s*\S+)\s+(.+)$/.exec(String(e).trim());
  return m ? [m[1], m[2]] : [String(e), ''];
}

/** おすすめのボタンの文（勉強ホームと同じ） */
export const pickText = (c) => (c.g === 'r' ? '解き直し' : `次の回 ${c.e ?? c.l}${c.g === 't' ? '（通し）' : ''}`);

/** 年度のボタンの小さい文（勉強ホームと同じ） */
export function yearSub(it) {
  return [yearHead(it.e ?? it.l)[1], it.have ? '入っています' : it.c ? '次の回' : it.w === 2 ? '解いた' : it.w === 1 ? '途中' : ''].filter(Boolean).join(' ・ ');
}

/**
 * 「＋ 追加」の科目を、このページの上の段と同じ教科にまとめる（本人の希望・2026-12-12「数学おしたら数一Aと２Bで選べるみたいなかんじで揃えて」）。
 * 教科の並び・科目の名前は index.html の #cat・#subj と同じ。知らない科目は、その科目だけの教科として後ろに足す。
 * browse は kyotsuBrowse の結果。返すのは [{ c, n, subs: [{ s, n }] }]（browse にある科目だけ。科目のない教科は出さない）
 */
export const KY_CATS = [
  { c: 'koku', n: '国語', subs: [['koku', '国語']] },
  { c: 'eng', n: '英語', subs: [['eigo', 'リーディング'], ['listen', 'リスニング']] },
  { c: 'math', n: '数学', subs: [['math1', '数学ⅠA'], ['math2', '数学ⅡBC']] },
  { c: 'sci', n: '理科', subs: [['phys', '物理'], ['chem', '化学'], ['bio', '生物']] },
  { c: 'soc', n: '社会', subs: [['chiri', '地理'], ['nihon', '日本史'], ['rinri', '倫理'], ['seikei', '政経']] },
  { c: 'info', n: '情報', subs: [['joho', '情報']] },
];
export function kyCatGroups(browse) {
  const has = new Map((Array.isArray(browse) ? browse : []).map((b) => [b.s, b]));
  const used = new Set();
  const out = [];
  for (const cat of KY_CATS) {
    const subs = cat.subs.filter(([s]) => has.has(s)).map(([s, n]) => (used.add(s), { s, n }));
    if (subs.length) out.push({ c: cat.c, n: cat.n, subs });
  }
  for (const b of has.values()) if (!used.has(b.s)) out.push({ c: 'x:' + b.s, n: b.n, subs: [{ s: b.s, n: b.n }] });
  return out;
}

/**
 * 年度のボタンを試験ごとにまとめる（勉強ホームの kyYearGroups と同じ。本人の希望・2026-12-12「本試追試の並びにして」「科目名いらないから年度だけでいい」）。
 * 本試 → 追試 → ほかの試験（試作問題など。出てきた順）→ その他（名前が「年度 試験 …」の形でないもの）。
 * ボタンは年度だけ。同じ試験に同じ年度が2つあるときだけ、見分けられるよう科目名を sub に残す。
 * i は元の list の番号（押したときに list[i] を足すため）
 */
export function kyYearGroups(list) {
  const groups = new Map();
  (Array.isArray(list) ? list : []).forEach((it, i) => {
    const name = String(it.e ?? it.l).trim();
    const m = /^(\d{4})\s*(\S+)(?:\s+(.+))?$/.exec(name);
    const tag = m ? m[2] : 'その他';
    const cell = m ? { it, i, year: m[1], sub: m[3] ?? '' } : { it, i, year: name, sub: '' };
    if (groups.has(tag)) groups.get(tag).push(cell);
    else groups.set(tag, [cell]);
  });
  const rank = (t) => (t === '本試' ? 0 : t === '追試' ? 1 : t === 'その他' ? 3 : 2);
  return [...groups]
    .map(([tag, cells]) => {
      const n = new Map();
      for (const c of cells) n.set(c.year, (n.get(c.year) ?? 0) + 1);
      return { tag, cells: cells.map((c) => (tag !== 'その他' && n.get(c.year) < 2 ? { ...c, sub: '' } : c)) };
    })
    .sort((a, b) => rank(a.tag) - rank(b.tag));
}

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

const OFFER_MAX = 8;
const normT = (t) => String(t).replace(/\s+/g, ' ').trim();
const strList = (v) => (Array.isArray(v) ? [...new Set(v.filter((t) => typeof t === 'string'))] : []);

/** users/{uid}/inbox/{合言葉} を読む（勉強ホームの readOffer と同じ。ログインなしで書ける場所なので、形が違うところは捨てる） */
export function readOffer(raw) {
  if (!isObj(raw) || typeof raw.day !== 'string' || !Array.isArray(raw.items)) return null;
  const rawMins = Array.isArray(raw.mins) ? raw.mins : [];
  const items = [];
  const mins = [];
  raw.items.forEach((t, i) => {
    if (typeof t !== 'string' || items.length >= OFFER_MAX) return;
    const s = normT(t).slice(0, FREE_MAX);
    if (!s || items.includes(s)) return;
    items.push(s);
    mins.push(cleanMins(rawMins[i]) ?? null);
  });
  if (!items.length) return null;
  const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 200) : '';
  return { day: raw.day, items, mins, note };
}

export const offerSig = (o) => o.day + '\n' + o.items.join('\n');

/** その日のリストの、案への返事 */
export function readOff(raw) {
  const o = isObj(raw) && isObj(raw.off) ? raw.off : {};
  return { sig: typeof o.sig === 'string' ? o.sig : '', took: strList(o.took), no: strList(o.no), skip: o.skip === true, fix: o.fix === true };
}

/** まだ答えていない案（勉強ホームの offerLeft と同じ） */
export function offerLeft(o, day, off) {
  if (!o || o.day !== day || off.fix) return [];
  if (off.sig !== offerSig(o)) return o.items;
  if (off.skip) return [];
  return o.items.filter((t) => !off.took.includes(t) && !off.no.includes(t));
}

/** 共通テストの回・解き直しの名前の形（src/home-sum.js が付ける「共テ … （設問別・大問別・通し・解き直し）」） */
const KY_LABEL = /^共テ .+（(設問別|大問別|通し|解き直し)）$/;

/** 案の文が共通テストの回・解き直しの名前と同じならその項目。「共テ地理の解き直し…」のような文は、科目が1つに決まればその科目の解き直し（勉強ホームの matchKyotsu・matchKyRedo） */
export function matchKyOffer(t, ps) {
  if (!ps) return null;
  const want = normT(t);
  const same = ps.items.find((it) => normT(it.l) === want);
  if (same) return same;
  const s = String(t).trim();
  if (!/^共テ/.test(s) || !/解き直し|復習/.test(s)) return null;
  const hit = ps.items.filter((it) => {
    if (!isKyRedo(it.k)) return false;
    const name = it.l.replace(/^共テ\s*/, '').replace(/（解き直し）$/, '');
    return name.split(/[，,・]/).some((p) => p.trim().length >= 2 && s.includes(p.trim().slice(0, 2)));
  });
  return hit.length === 1 ? hit[0] : null;
}

/** 共通テストの案の行か（勉強ホームの isKyOfferText と同じ） */
export function isKyOfferText(t, ps) {
  const s = String(t).trim();
  return !!matchKyOffer(s, ps) || KY_LABEL.test(s) || (/^共テ/.test(s) && /解き直し|復習/.test(s));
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
  const st = kyotsuState(sum, { key: it.k, n: it.n, u: it.u, mins }, day);
  if (!st.plan) return null;
  return isKyRedo(it.k) ? `${st.need}${it.u}` : `${daiText(st.plan)}（${st.need}大問）`;
}

/** 自分で書く項目の id（勉強ホームの newEntryId と同じ形） */
export function newFreeId(now = Date.now()) {
  return 'f' + now.toString(36) + Math.random().toString(36).slice(2, 6);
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
