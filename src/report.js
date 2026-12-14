/*
  AIに渡す学習記録（記録の画面の「AIに渡す学習記録」）。
  ほかのAI（ChatGPT・Claude など）に貼れば読んで分かる Markdown の要約を作る。サイトに取り込むための書き出し（アカウントの窓の JSON）とは別のもの。
  2026-12-09 ユーザーの希望（「この教科何年分解いてて、この分野の正答率が何％、みたいな」）。

  app.js が記録から科目ごとの数を集めて（collect）、ここで文章にする（buildReport）。ここは画面にも保存にも触らない。
  model = {
    date: "YYYY-MM-DD",
    subjects: [{
      name: 科目名,
      unit: "問" | "大問"（解き直しを数える単位）,
      timed: { total: 通しの回の数, attempts: [{ label, date, got, max, el(ミリ秒), part: "" | "第2問" など }] }（新しい順）,
      drill: { kind: "設問別" | "大問別", exams: [{ label, y, total: 問の数, done: 解いた問, ok: 最新が正解の問, first: 初回で正解の問 }] },
      fields: [{ big, name, o, p, x, fo, total }]（o 正解・p 部分点・x 不正解。最新の結果で数える。fo は解いた問のうち初回で正解だった問）,
      ox: { pt: 答えは合ったが根拠に×がある問, byField: { 分野名: 根拠に×がある問の数 } },
      redo: { due: 今日の解き直し, later: あとの予定 },
    }],
    empty: [記録のない科目名],
  }
*/

const pct = (a, n) => (n ? Math.round((a / n) * 100) + "%" : "—");
const md = (s) => {
  const p = String(s || "").split("-");
  return p.length === 3 ? +p[1] + "/" + +p[2] : String(s || "");
};
const mins = (ms) => (ms > 0 ? Math.max(1, Math.round(ms / 60000)) + "分" : "—");
const cell = (s) => String(s == null ? "" : s).replace(/\|/g, "／").replace(/\n/g, " ");

/** 年の並びを「2015〜2021年」のように。続いていない年は「、」で区切る */
export function yearRange(ys) {
  const u = [...new Set(ys.map(Number).filter((y) => y > 0))].sort((a, b) => a - b);
  if (!u.length) return "";
  const parts = [];
  let s = u[0], p = u[0];
  for (const y of u.slice(1).concat([NaN])) {
    if (y === p + 1) { p = y; continue; }
    parts.push(s === p ? String(s) : s + "〜" + p);
    s = p = y;
  }
  return parts.join("、") + "年";
}

/** 科目に記録があるか */
export function hasRecord(sj) {
  return sj.timed.attempts.length > 0 || sj.drill.exams.some((e) => e.done > 0) || sj.redo.due + sj.redo.later > 0;
}

function timedPart(sj, out) {
  const at = sj.timed.attempts;
  if (!sj.timed.total) return;
  out.push("", "### 通し演習（時間を測って1回分・大問を解いたもの）");
  if (!at.length) { out.push("まだ解いていません（通しの回は " + sj.timed.total + "回分あります）。"); return; }
  const whole = at.filter((a) => !a.part);
  const labs = [...new Set(at.map((a) => a.label))];
  out.push("- 解いた回：" + labs.length + "回分 / " + sj.timed.total + "回分（" + labs.join("・") + "）");
  if (whole.length) out.push("- 1回分を通して解いた数：" + whole.length + "回（同じ回を解き直したものも数える）");
  out.push("", "| 回 | 範囲 | 解いた日 | 得点 | 得点率 | かかった時間 |", "|---|---|---|---|---|---|");
  for (const a of at.slice(0, 30)) out.push("| " + [cell(a.label), a.part ? cell(a.part) : "全体", md(a.date), a.got + " / " + a.max, pct(a.got, a.max), mins(a.el)].join(" | ") + " |");
  if (at.length > 30) out.push("", "（ほかに " + (at.length - 30) + "件。新しい30件だけ載せています）");
}

function drillPart(sj, out) {
  const ex = sj.drill.exams;
  if (!ex.length) return;
  const kind = sj.drill.kind;
  const started = ex.filter((e) => e.done > 0), full = ex.filter((e) => e.total > 0 && e.done >= e.total);
  const tot = ex.reduce((s, e) => s + e.total, 0), done = ex.reduce((s, e) => s + e.done, 0), ok = ex.reduce((s, e) => s + e.ok, 0);
  const first = ex.reduce((s, e) => s + (e.first || 0), 0);
  out.push("", "### " + kind + "（1" + (kind === "大問別" ? "大問" : "問") + "ずつ解いたもの）");
  if (!started.length) { out.push("まだ解いていません（" + ex.length + "回分あります）。"); return; }
  out.push("- 解いた回：" + started.length + "回分 / " + ex.length + "回分（" + yearRange(started.map((e) => e.y)) + "、本試・追試などは別に数える）");
  out.push("- 全問解き終えた回：" + full.length + "回分" + (full.length ? "（" + full.map((e) => e.label).join("・") + "）" : ""));
  out.push("- 解いた問：" + done + " / " + tot + "問、最新の結果が正解：" + ok + "問（" + pct(ok, done) + "）、初回で正解：" + first + "問（" + pct(first, done) + "）");
  out.push("", "| 回 | 解いた問 | 最新が正解 | 正答率 | 初回で正解 |", "|---|---|---|---|---|");
  for (const e of started) out.push("| " + [cell(e.label), e.done + " / " + e.total, e.ok, pct(e.ok, e.done), e.first || 0].join(" | ") + " |");
}

function fieldPart(sj, out) {
  const fs = sj.fields.filter((f) => f.o + f.p + f.x > 0);
  if (!fs.length) return;
  out.push("", "### 分野ごとの正答率（その分野の問の最新の結果。通し・" + sj.drill.kind + "の両方）");
  out.push("", "| 分野 | 正答率 | 正解 / 解いた問 | 部分点 | 不正解 | 初回の正答率 | その分野の全問数 |", "|---|---|---|---|---|---|---|");
  for (const f of fs) {
    const n = f.o + f.p + f.x;
    out.push("| " + [cell((f.big ? f.big + "：" : "") + f.name), pct(f.o, n), f.o + " / " + n, f.p, f.x, pct(f.fo || 0, n), f.total].join(" | ") + " |");
  }
  const weak = fs.filter((f) => f.o + f.p + f.x >= 5).sort((a, b) => a.o / (a.o + a.p + a.x) - b.o / (b.o + b.p + b.x)).slice(0, 3);
  if (weak.length) out.push("", "- 正答率の低い分野（解いた問が5問以上のもの）：" + weak.map((f) => f.name + "（" + pct(f.o, f.o + f.p + f.x) + "）").join("・"));
}

function oxPart(sj, out) {
  const ox = sj.ox;
  const by = Object.entries(ox.byField || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!ox.pt && !by.length) return;
  out.push("", "### 判断の根拠（答え合わせのあと、根拠ごとに自分で○×を付けたもの）");
  out.push("- 答えは合ったが根拠が怪しかった問（△）：" + ox.pt + "問");
  if (by.length) out.push("- 根拠に×がある問の多い分野：" + by.slice(0, 5).map(([k, n]) => k + "（" + n + "問）").join("・"));
}

export function buildReport(model) {
  const subs = model.subjects.filter(hasRecord);
  const out = [];
  out.push("# 学習記録（共通テスト過去問演習）" + model.date + " 時点", "");
  out.push("共通テスト・センター試験の過去問を解いて自動採点するサイトの記録です。");
  out.push("「通し演習」は1回分（国語・英語は大問1つずつ）を時間を測って解いたもの、「設問別・大問別」は1問（1大問）ずつ解いたものです。");
  out.push("正答率は、問ごとの最新の結果で数えています（部分点は正解に入れず、別に数えます）。");
  out.push("「初回」は、その問をはじめて解いたときの結果です（解き直して正解になった問は、最新では正解、初回では正解に入りません）。");
  out.push("", "## 全体");
  if (!subs.length) { out.push("- まだ記録がありません。"); return out.join("\n") + "\n"; }
  out.push("- 記録のある科目：" + subs.map((s) => s.name).join("・"));
  if (model.empty && model.empty.length) out.push("- まだ記録のない科目：" + model.empty.join("・"));
  const due = subs.filter((s) => s.redo.due + s.redo.later > 0);
  if (due.length) out.push("- 解き直しが残っているもの：" + due.map((s) => s.name + " 今日" + s.redo.due + s.unit + "・あとの予定" + s.redo.later + s.unit).join("、"));
  for (const sj of subs) {
    out.push("", "## " + sj.name);
    timedPart(sj, out);
    drillPart(sj, out);
    fieldPart(sj, out);
    oxPart(sj, out);
  }
  return out.join("\n") + "\n";
}
