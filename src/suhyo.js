/*
  数学の問題冊子についている数表（正規分布表・三角比の表・常用対数表・平方根の表）。
  冊子の画像は回ごとに暗号化されていて切り抜けないので、表は値を計算して作った（mpmath で50桁まで計算し、小数第5位を四捨五入）。
  冊子の表と同じ並び・同じ値（正規分布表 z₀=1.96 → 0.4750、三角比 tan89° → 57.2900、常用対数 log 1.32 → 0.1206 などを冊子で確かめた。tests/suhyo.test.js）。
  表の値と名前は、勉強ホームと一字一句同じファイル src/suhyo-core.ts（勉強ホームでは src/lib/suhyoCore.ts。2026-12-29 コードの共通化）。
  ここからも同じ名前で使える。どの回にどの表を出すか（下の suhyoBooklet・suhyoFor）は、このサイトだけのもの。

  どの回にどの表がついているか（大学入試センターの問題冊子・解説で確かめた）：
    正規分布表 … 数学Ⅱ・B（ⅡBC）の全回（統計の大問のため）。センター試験（2015〜2020年）は u₀、共通テストは z₀。
                  2024年までは 0.0〜3.0 の行、2025年から（試作問題を含む）は 0.0〜3.5 の行。
    三角比の表 … 数学Ⅰ・A 2022本試（41ページ）・2022追試（33ページ）・2024本試（37ページ）・2025追試（12ページ）
    平方根の表 … 数学Ⅰ・A 2025追試（13ページ）
    常用対数表 … 数学Ⅱ・B 2023追試（38・39ページ）、数学Ⅱ・B・C 2025本試（12・13ページ）
  回の id は x<年><m|s|p>（数学ⅠA）・y<年><m|s|p>（数学ⅡBC）。
  画面では、ユーザーの希望（12/07）で数学のどの回にも4つの表をすべて出す（上は冊子についている表の記録。出す順に使う）。
*/

export { NORM, TRIG, LOG, SQRT, SUHYO_NAME, SUHYO_SHORT } from "./suhyo-core.ts";

/* 正規分布表のほかに、冊子についている表 */
const EXTRA = {
  x2022m: ["sankaku"], x2022s: ["sankaku"], x2024m: ["sankaku"], x2025s: ["sankaku", "heiho"],
  y2023s: ["log"], y2025m: ["log"],
};

/* 回の id → その回で出す表。[{ k, rows?, v?, b? }]
   ユーザーの希望（12/07）で、数学の回にはどの回も4つの表をすべて出す（冊子についているものとして扱う）。
   並びは、その回の冊子についている表（b:true、冊子に出てくる順）が先、ほかは 三角比・常用対数・正規分布・平方根 の順。 */
export function suhyoBooklet(id){
  var m = /^([xy])(\d{4})[msp]$/.exec(String(id || "")), out = [];
  if (!m) return out;
  (EXTRA[id] || []).forEach(function(k){ out.push(k); });
  if (m[1] === "y") out.push("norm");
  return out;
}
export function suhyoFor(id){
  var m = /^([xy])(\d{4})[msp]$/.exec(String(id || ""));
  if (!m) return [];
  var y = +m[2], bk = suhyoBooklet(id), ks = bk.concat(["sankaku", "log", "norm", "heiho"].filter(function(k){ return bk.indexOf(k) < 0; }));
  return ks.map(function(k){
    var t = { k: k };
    if (k === "norm") { t.rows = y >= 2025 ? 36 : 31; t.v = y >= 2021 ? "z₀" : "u₀"; }
    if (bk.indexOf(k) >= 0) t.b = true;
    return t;
  });
}
