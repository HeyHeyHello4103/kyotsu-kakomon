/*
  データの取り込み（解いた問・大問・通しの結果を、ほかのAIに渡す画像と文にする）。2026-12-29 尾田さんの希望
  （「共通テスト解いた後に取り込ませて分析したいやつ結構多い。メモとか含めて画像と回答取り込ませる」）。
  画像（冊子のページに自分の書き込みを重ねたもの）は app.js の aiPage が作る。ここは文と、画像に出すページを決めるだけで、画面にも保存にも触らない。
  記録の画面の「AIに渡す学習記録」（src/report.js）は全科目の数字、こちらは1問の中身。

  model = {
    kind: "d"（設問別）| "b"（大問別）| "t"（通し）,
    head: "物理 2024年 本試　第2問 問3" など,
    date: "YYYY-MM-DD", tries: 何回目（設問別・大問別）, got, max, el（ミリ秒）, tgt（目安のミリ秒）,
    imgs: [{ d: 大問の名前 }]（画像の順）,
    dais: [{ name, got, max }]（通しだけ）,
    qs: [{ lab, keys: [解答番号], mine: [自分の答え], ans: [正解], got, max, grounds: [{ t, m: "o" | "x" | "" }], point, memo }],
    prev: "12/20 0/5" など（前回までの得点。なければ ""）,
  }
*/

const fmtT = (ms) => {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  return Math.floor(s / 60) + "分" + (s % 60 ? (s % 60) + "秒" : "");
};
const cell = (s) => String(s == null ? "" : s).replace(/\|/g, "／").replace(/\n/g, " ");

/** 正解の書き方（"1|2" → 「1または2」、"-" → 「−」） */
export function ansText(a) {
  return String(a == null ? "" : a).split("|").map(sym).join("または");
}
export function sym(c) {
  return c === "-" ? "−" : c == null || c === "" ? "（なし）" : String(c);
}

/** 画像の並びを「1〜2枚目：第1問、3枚目：第3問」のように */
export function imgRanges(imgs) {
  const out = [];
  let i = 0;
  while (i < imgs.length) {
    let j = i;
    while (j + 1 < imgs.length && imgs[j + 1].d === imgs[i].d) j++;
    out.push((i === j ? i + 1 : i + 1 + "〜" + (j + 1)) + "枚目：" + imgs[i].d);
    i = j + 1;
  }
  return out.join("、");
}

/**
 * 画像に出すページ（冊子の並びのまま）。
 * 設問別：大問の最初のページからその問のページまでと、ほかに書き込みのあるページ。
 * 大問別：大問のページ全部。通し：all なら全部、でなければ点を落とした問のある大問のページ（全問正解なら全部）。
 * pages：[{ pi, d: 大問の番号 }]（冊子に出している順）、inked：書き込みのあるページ番号の配列
 */
export function pickPages(kind, pages, opt) {
  const o = opt || {};
  if (kind === "d") {
    const end = pages.findIndex((p) => p.pi === o.qpi);
    const inked = new Set(o.inked || []);
    return pages.filter((p, i) => (end < 0 ? true : i <= end) || inked.has(p.pi));
  }
  if (kind === "t" && !o.all) {
    const miss = new Set(o.missDais || []);
    if (miss.size) return pages.filter((p) => miss.has(p.d));
  }
  return pages.slice();
}

function resultPart(m, out) {
  out.push("", "## 結果");
  out.push("- 解いた日：" + m.date + (m.tries > 1 ? "（" + m.tries + "回目）" : ""));
  out.push("- 得点：" + m.got + "／" + m.max + "点");
  if (m.el) out.push("- かかった時間：" + fmtT(m.el) + (m.tgt ? "（目安 " + fmtT(m.tgt) + "）" : ""));
  if (m.prev) out.push("- これまでの得点：" + m.prev);
  if (m.kind === "t") {
    const miss = m.qs.filter((q) => q.got < q.max);
    out.push("- 点を落とした問：" + (miss.length ? miss.map((q) => q.lab).join("、") : "なし（全問正解）"));
  }
}

function daiPart(m, out) {
  if (!m.dais || !m.dais.length) return;
  out.push("", "## 大問ごとの得点", "", "| 大問 | 得点 | 配点 |", "|---|---|---|");
  for (const d of m.dais) out.push("| " + [cell(d.name), d.got, d.max].join(" | ") + " |");
}

function ansPart(m, out) {
  out.push("", "## 答え", "", "| 問 | 解答番号 | 自分の答え | 正解 | 得点 |", "|---|---|---|---|---|");
  for (const q of m.qs) {
    out.push("| " + [cell(q.lab), q.keys.map(cell).join("・"), q.mine.map(sym).join("・"), q.ans.map(ansText).join("・"), q.got + "／" + q.max + (q.got < q.max ? " ×" : "")].join(" | ") + " |");
  }
}

function groundPart(m, out) {
  const qs = m.qs.filter((q) => q.grounds && q.grounds.length);
  if (!qs.length) return;
  out.push("", "## 判断の根拠と、自分で付けた○×", "○＝この根拠で判断できた、×＝できなかった・怪しかった、印なし＝付けていない。");
  for (const q of qs) {
    if (qs.length > 1 || m.kind !== "d") out.push("", "### " + q.lab);
    for (const g of q.grounds) out.push("- " + (g.m === "o" ? "○" : g.m === "x" ? "×" : "　") + " " + cell(g.t));
    if (q.point) out.push("- 要点：" + cell(q.point));
  }
}

function memoPart(m, out) {
  const qs = m.qs.filter((q) => q.memo && q.memo.trim());
  if (!qs.length) return;
  out.push("", "## 自分のメモ");
  for (const q of qs) {
    if (qs.length > 1 || m.kind !== "d") out.push("", "### " + q.lab);
    out.push(q.memo.trim());
  }
}

/** AIに渡す文（Markdown） */
export function packText(m) {
  const out = [];
  out.push("# 共通テスト過去問の解答：" + m.head, "");
  out.push("共通テストの過去問を解いたときの記録です。");
  if (m.imgs && m.imgs.length) out.push("画像（" + imgRanges(m.imgs) + "）は問題冊子のページで、上に重ねた線や黄色のマーカーは解いているときの自分の書き込みです。");
  resultPart(m, out);
  daiPart(m, out);
  ansPart(m, out);
  groundPart(m, out);
  memoPart(m, out);
  out.push("", "## お願い");
  out.push(m.kind === "t"
    ? "点を落とした問を中心に、画像の書き込みから私の考え方を読み取って、どこでなぜ間違えたのか、時間の使い方も含めて次に何を練習すればよいか教えてください。"
    : "画像の書き込みから私の考え方を読み取って、どこでなぜ間違えたのか（正解していれば、もっと速く確実に解く方法）と、同じ型の問題で次に気をつけることを教えてください。");
  return out.join("\n") + "\n";
}

/** 画像のファイル名の頭（「物理_2024本試_第2問」など。ファイル名に使えない字は除く） */
export function fileStem(s) {
  return String(s || "").replace(/[\\/:*?"<>|\s　]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "kakomon";
}
