/*
  国語の「本文」「設問」の切り替え（2026-12-12 ユーザーの希望「問題文だけ切り出して見たい。本文を読みながらスクロールするのがだるい」）。
  1つの大問の冊子のページ（pis：表示の順、右から）を、本文のページと設問のページに分ける。
  縦書きなので、最初の設問（いちばん前のページの、いちばん右の問）の列 x より右が本文、左が設問。
  そのページは本文の側では右だけ、設問の側では左だけを出す（境目 b＝x＋PAD。ページの幅に対する割合）。
  問の印に x がないとき・問1がページの右端にあるときは、そのページをまるごと設問にする。
  さらに、境目より右に字がまったく無いページ（設問が新しいページから始まる回）も、画像を見てまるごと設問にする（inkRight）。
*/
export const KV_PAD = 0.03;      /* 問1の列の中心から、境目までの幅（列の幅は約0.025） */
export const KV_EDGE = 0.9;      /* 境目がここより右なら、そのページはまるごと設問 */

/* pis：表示するページの並び。marks：[{ pi, x }]（その大問の問の印）。
   分けられないとき（問が無い・本文が無い）は null。
   返す形：{ hon:[本文で出すページ], q:[設問で出すページ], mid:境目のページ, b:境目（null なら mid はまるごと設問） } */
export function kvSplit(pis, marks){
  if (!Array.isArray(pis) || !pis.length || !Array.isArray(marks)) return null;
  var si = -1, cx = null;
  marks.forEach(function(m){
    if (!m) return;
    var i = pis.indexOf(m.pi); if (i < 0) return;
    var x = typeof m.x === "number" && isFinite(m.x) && m.x >= 0 && m.x <= 1 ? m.x : null;
    if (si < 0 || i < si) { si = i; cx = x; }
    else if (i === si && cx !== null && (x === null || x > cx)) cx = x;   /* 同じページなら右（前）の問。x の無い問があれば、そのページはまるごと設問 */
  });
  if (si < 0) return null;
  var mid = pis[si], b = cx === null ? null : cx + KV_PAD;
  if (b !== null && b >= KV_EDGE) b = null;
  var hon = pis.slice(0, si), q = pis.slice(si);
  if (b !== null) hon.push(mid);
  if (!hon.length) return null;
  return { hon:hon, q:q, mid:mid, b:b };
}

/* view（"all"・"hon"・"q"）のときの、ページ k の出し方。
   null：出さない。{ cut:"" }：まるごと。{ cut:"l", keep }：右だけ keep の割合（左を隠す）。{ cut:"r", keep }：左だけ keep の割合（右を隠す） */
export function kvShow(sp, view, k){
  if (!sp || view === "all") return { cut:"", keep:1 };
  var list = view === "hon" ? sp.hon : sp.q;
  if (list.indexOf(k) < 0) return null;
  if (k !== sp.mid || sp.b === null) return { cut:"", keep:1 };
  return view === "hon" ? { cut:"l", keep:1 - sp.b } : { cut:"r", keep:sp.b };
}

/* ページの画像の、境目 b より右に字があるか。px：RGBA の並び（幅 w・高さ h）。
   上下の端（柱・ページ番号）と右の余白は見ない。暗い点が少しでもまとまってあれば字があるとみなす */
export function inkRight(px, w, h, b){
  var x0 = Math.ceil(w * (b + 0.01)), x1 = Math.floor(w * 0.96), y0 = Math.floor(h * 0.07), y1 = Math.ceil(h * 0.93), n = 0;
  if (x1 <= x0) return false;
  for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
    var i = (y * w + x) * 4, a = px[i + 3];
    if (a > 128 && px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114 < 140) { n++; if (n >= 12) return true; }
  }
  return false;
}
