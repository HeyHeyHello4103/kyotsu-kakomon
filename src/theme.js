// 表示の明るさ：light（はじめ）・dark・auto（端末の設定に合わせる）。この端末に覚えておく。
// 置き場 kk:theme は勉強ホーム（暗記カード・受験の羅針盤も）と共通。同じサイトの中なので、どちらで選んでも両方に効く。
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
  applyTheme(t);
}

// ほかのタブ（勉強ホームなど）で選び直したら、こちらも合わせる（アカウントの窓のボタンの押された印も）
window.addEventListener('storage', (e) => {
  if (e.key !== KEY && e.key !== null) return;
  const t = getTheme();
  applyTheme(t);
  document.querySelectorAll('#themeSeg button[data-t]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t)));
});

const darkQuery = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null);

/** 実際に使う明るさ（auto は端末の設定で決める。勉強ホームの src/lib/theme.ts の resolveTheme と同じ） */
export const resolveTheme = (t, deviceDark) => (t === 'auto' ? (deviceDark ? 'dark' : 'light') : t === 'dark' ? 'dark' : 'light');

// 端末に合わせるときは、端末の明るさが変わったら付いていく
darkQuery()?.addEventListener?.('change', () => {
  if (getTheme() === 'auto') applyTheme('auto');
});

/* 「端末に合わせる」も light か dark に決めて data-theme に書く（勉強ホームと同じ。2026-12-25。
   前は data-theme を外して CSS の @media で切り替えていて、暗い色を2か所に書いていた） */
function applyTheme(t) {
  const mode = resolveTheme(t, !!darkQuery()?.matches);
  document.documentElement.setAttribute('data-theme', mode);
  // ブラウザの上の帯の色
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.content = COLORS[mode];
  });
}
