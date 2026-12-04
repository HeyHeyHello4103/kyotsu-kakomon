// 表示の明るさ：light（はじめ）・dark・auto（端末の設定に合わせる）。この端末に覚えておく。
// ページを開いた直後の切り替えは index.html の先頭で同じことをしている（白黒がちらつかないように）。
const KEY = 'kk:theme';
const COLORS = { light: '#F6F5F2', dark: '#121211' };

export function getTheme() {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'dark' || t === 'auto' ? t : 'light';
  } catch {
    return 'light';
  }
}

export function setTheme(t) {
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* 保存できなくても、いま開いている間は切り替える */
  }
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t);
  else root.removeAttribute('data-theme');
  // ブラウザの上の帯の色。端末に合わせるときは、明るい・暗いそれぞれの色に戻す
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    const dark = t === 'dark' || (t === 'auto' && /dark/.test(m.media));
    m.content = dark ? COLORS.dark : COLORS.light;
  });
}
