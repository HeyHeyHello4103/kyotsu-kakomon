/*
  勉強ホームの「今日やること」に渡す、共通テスト過去問の進み具合のまとめ（本人の希望・2026-12-11）。
  勉強ホーム（暗記カードのサイト。src/today/）がこれを読んで、「＋ 追加」の候補（次の回）と、入れた回の「済み」の印に使う。
  保存先は users/{uid}/kakomon_home/sum（src/main.js の saveHome）。ここは画面にも保存にも触らない。

  入力（app.js の homeSumModel が記録から作る）：
    { day: "YYYY-MM-DD",
      subjects: [{ name: 科目名, kind: "設問別" | "大問別",
        drill: [{ id, label, y, total: 問の数, done: 解いた問, today: 今日解いた問, last: 最後に解いた日, dais }],
        timed: [{ id, label, y, total: 大問の数, done: 1回分を解き終えたか, today: 今日解いた大問の数, last, dais }] }] }
      redo は今日の解き直し [{ n: 問の順の番号, m: 目安の分, w: false, t: 今日解き直したか }]（大問別の科目は大問ごと）。code は科目のコード
      dais は大問ごとの [{ n: 番号, m: 目安の分, w: いつか解いたか, t: 今日解いたか }]（設問別は大問の問をすべて解いたら解いた扱い）
  出力：
    { v: 1, day, items: [{ k: キー（d:回のid・t:回のid）, l: 名前, u: "問" | "大問", n: 全体の数, t: 今日の数, c: 1（候補）| 0, ds?: 大問ごと [{ n, m, w, t }] }] }
    items は、科目ごとの今日の解き直し（k: r:科目のコード、名前「共テ 科目（解き直し）」、c:1）と、科目と解き方ごとの「次の回」（c:1）と、今日解いた回（c:0）。
    解き直しの n・t は、今日の解き直し（予定日が今日までの問と今日解き直した問）の数と、そのうち今日解き直した数。記録のない科目・解き方は候補を出さない。
    cat は「＋ 追加」で科目と年度から選ぶための、すべての回の一覧（本人の希望・2026-12-11）。科目ごとに
      { s: 科目のコード, n: 科目名（括弧を外す）, u: 設問別・大問別の単位, ex: [{ k, l: items と同じ名前, e: 回の名前（例「2024 本試」）, y, g: "d" | "t", n: 全体の数, w: 0 まだ・1 途中・2 解いた, d?: 大問ごと "番号:目安の分:いつか解いたか:今日解いたか" を , でつないだ文 }] }
      Firestore は配列の中に配列を入れられないので、大問ごとは文にして小さくする。
*/

/**
 * 次の回（過去問セットの次の年度と同じ決め方。勉強ホームの src/today/logic.ts の kakoCandidates）。
 * list は古い順。解いた回（worked）のうちいちばん新しい回の次から、まだ解いていない最初の回。その先がなければ、その前でいちばん近い回。
 * 解いた回がなければ、いちばん最近解いた回（途中の回）。記録がなければ null。
 */
export function pickNext(list) {
  let anchor = -1;
  list.forEach((x, i) => {
    if (x.worked) anchor = i;
  });
  if (anchor >= 0) {
    for (let i = anchor + 1; i < list.length; i++) if (!list[i].worked) return i;
    for (let i = anchor - 1; i >= 0; i--) if (!list[i].worked) return i;
    return null;
  }
  let best = null;
  list.forEach((x, i) => {
    if (x.last && (best === null || x.last >= list[best].last)) best = i;
  });
  return best;
}

const byYear = (a, b) => a.y - b.y;

/* 回の名前（例「2024 本試 地理B」）に科目名が入っていれば科目名は重ねない。長い名前で候補が横にはみ出さないように。
   科目名の括弧書き（例「政治・経済（公共，政治・経済を含む）」の括弧の中）は比べるときも付けるときも外す。 */
export function withSubject(name, label) {
  const short = String(name || '').replace(/[（(].*$/, '').trim();
  if (!short || String(label).includes(short)) return label;
  return short + ' ' + label;
}

/* 大問ごと：n 番号・m 目安の分・w いつか解いた（1/0）・t 今日解いた（1/0）。勉強ホームが「入れた時間に見合う大問数」を出すのに使う */
export function daiList(dais) {
  if (!Array.isArray(dais) || !dais.length) return null;
  return dais.map((d) => ({ n: Number(d.n) || 0, m: Math.max(1, Math.round(Number(d.m) || 0)), w: d.w ? 1 : 0, t: d.t ? 1 : 0 }));
}

/* 大問ごとを小さな文に（cat 用）。例 "1:12:1:0,2:10:0:0" */
export function daiStr(dais) {
  const ds = daiList(dais);
  return ds ? ds.map((d) => d.n + ':' + d.m + ':' + d.w + ':' + d.t).join(',') : '';
}

export function buildHomeSum(model) {
  const items = [];
  const cat = [];
  const seen = new Set();
  const push = (it) => {
    if (seen.has(it.k)) {
      if (it.c) items.find((x) => x.k === it.k).c = 1;
      return;
    }
    seen.add(it.k);
    items.push(it);
  };
  for (const sj of model.subjects || []) {
    const short = String(sj.name || '').replace(/[（(].*$/, '').trim() || String(sj.name || '');
    const rd = daiList(sj.redo);
    if (rd && sj.code) {
      push({ k: 'r:' + sj.code, l: '共テ ' + short + '（解き直し）', u: sj.kind === '大問別' ? '大問' : '問', n: rd.length, t: rd.filter((d) => d.t).length, c: 1, ds: rd });
    }
    const groups = [
      { g: 'd', u: '問', tag: sj.kind, list: (sj.drill || []).map((e) => ({ ...e, worked: e.total > 0 && e.done * 2 > e.total })) },
      { g: 't', u: '大問', tag: '通し', list: (sj.timed || []).map((e) => ({ ...e, worked: !!e.done })) },
    ];
    const ex = [];
    for (const { g, u, tag, list } of groups) {
      const L = [...list].sort(byYear);
      for (const e of L) {
        const x = { k: g + ':' + e.id, l: '共テ ' + withSubject(sj.name, e.label) + '（' + tag + '）', e: String(e.label), y: e.y, g, n: e.total, w: e.worked ? 2 : e.last || (g === 'd' && e.done > 0) ? 1 : 0 };
        const dd = daiStr(e.dais);
        if (dd) x.d = dd;
        ex.push(x);
      }
      const item = (e, c) => {
        const it = { k: g + ':' + e.id, l: '共テ ' + withSubject(sj.name, e.label) + '（' + tag + '）', u, n: e.total, t: e.today || 0, c };
        const ds = daiList(e.dais);
        if (ds) it.ds = ds;
        return it;
      };
      const i = L.some((e) => e.last) ? pickNext(L) : null;
      if (i !== null) push(item(L[i], 1));
      for (const e of L) if (e.today > 0) push(item(e, 0));
    }
    if (ex.length || rd) cat.push({ s: sj.code || '', n: short, u: sj.kind === '大問別' ? '大問' : '問', ex });
  }
  return { v: 1, day: model.day, items, cat };
}
