// 表示の明るさ：light（はじめ）・dark・auto（端末の設定に合わせる）。この端末に覚えておく。
// しくみ（置き場 kk:theme・読み方・data-theme への書き方・ほかのタブへの付いていき方）は、勉強ホームと一字一句同じファイル
// src/theme-core.ts（勉強ホームの src/lib/themeCore.ts。2026-12-29 コードの共通化）。ここからも同じ名前で使える。
// ページを開いた直後の切り替えは index.html の先頭で同じことをしている（白黒がちらつかないように）。
import { getTheme, setTheme, watchTheme, THEME_CHANGED } from "./theme-core.ts";

export { getTheme, setTheme };

// 端末の明るさが変わったら（端末に合わせるとき）・ほかのタブ（勉強ホームなど）で選び直したら、こちらも合わせる
watchTheme();
// アカウントの窓のボタンの押された印も合わせる
window.addEventListener(THEME_CHANGED, () => {
  const t = getTheme();
  document.querySelectorAll("#themeSeg button[data-t]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === t)));
});
