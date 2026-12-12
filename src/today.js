/*
  勉強ホームの「今日やること」のうち、共通テストの項目をこのページでも見せる（本人の希望・2026-12-12
  「やることリストのうち共通テストの内容を共通テスト過去問演習の方にも追加して見れるようにして」）。
  ここは見せるだけ。リスト（users/{uid}/today/{学習日}）は勉強ホームが書き、ここは読むだけで書かない。

  勉強ホーム（暗記カードのリポジトリ）の src/today/logic.ts と同じ決まりで出す：
    - 学習日は朝4時区切り（src/lib/dates.ts の DAY_START_HOUR）
    - 共通テストの項目（k: 'kyotsu'、key は d:回のid・t:回のid・r:科目のコード）。mins は本人がホームで入れた時間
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
 * 画面の行。sub はホームの今日やることと同じ文（時間を入れていないときは「時間はホームで入れます」）。
 * open は押したときに開く所：{ s: 科目のコード, eid?: 回の id, dai?: 開く大問の番号, review?: 復習の画面 }
 */
export function todayRows(list, sum, day, subjOf) {
  return list.map((e) => {
    if (e.k === 'free') return { id: e.id, label: e.label, sub: '自分で書いた項目 ・ 済みはホームの丸で付けます', done: e.done, mins: e.mins, p: e.p, open: null };
    const st = kyotsuState(sum, e, day);
    const redo = isKyRedo(e.key);
    const what = redo ? '問題数' : '大問数';
    const sub = st.plan
      ? redo
        ? `今日の解き直しの上から${st.need}${e.u} ・ 今日 ${st.done}/${st.need} ${e.u}`
        : `${daiText(st.plan)}（${st.need}大問）・ 今日 ${st.done}/${st.need} 大問`
      : e.mins && st.noDs
        ? `${what}はまだ出せません ・ ${st.done}/${st.total} ${e.u}`
        : `ホームで時間を入れると${what}が出ます ・ ${st.done}/${st.total} ${e.u}`;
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
    return { id: e.id, label: e.label, sub, done: st.isDone, mins: e.mins, p: e.p, open };
  });
}
