/*
 * 勉強ホーム（暗記カードのサイト。同じオリジン）で入口の名前を変えたら、このページの題名（h1）とブラウザのタブの名前も
 * 同じにする（本人の希望・2026-12-11「揃えるなら揃えるようにしてほしい」。勉強ホームの src/lib/pageNameApply.ts と同じ）。
 * 名前は勉強ホームが保存したこの端末の写しから読む（どちらも勉強ホームの src/lib が書く）：
 *   anki-home               … { uid, … }。勉強ホームで確かめたログイン（src/main.js の説明）
 *   anki-home-layout:{uid}  … { names: { 入口の href: 名前 }, … }。このページの入口の href は ../kyotsu-kakomon/
 * Firebase は読み込まない（読み込むと src/main.js の準備と重なるおそれがあるので、ほかのファイルを import しない）。
 */
export const HREF = '../kyotsu-kakomon/';
export const ORIGINAL = '共通テスト過去問演習';
const NAME_MAX = 30;

function readJson(k) {
  try {
    return JSON.parse(localStorage.getItem(k) || 'null');
  } catch {
    return null;
  }
}

/** 勉強ホームで付けた名前。変えていなければ・分からなければ元の名前 */
export function homeName() {
  const login = readJson('anki-home');
  const uid = login && typeof login.uid === 'string' ? login.uid : '';
  if (!uid) return ORIGINAL;
  const layout = readJson('anki-home-layout:' + uid);
  const n = layout && layout.names && typeof layout.names === 'object' ? layout.names[HREF] : '';
  const t = typeof n === 'string' ? n.trim().slice(0, NAME_MAX) : '';
  return t || ORIGINAL;
}

function apply() {
  const name = homeName();
  for (const h of document.querySelectorAll('h1')) if (h.textContent !== name) h.textContent = name;
  if (document.title !== name) document.title = name;
}

if (typeof document !== 'undefined') {
  apply();
  // 戻る操作で残っていた画面が出たとき・ほかのタブ（勉強ホーム）で名前を変えたときも合わせる
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) apply();
  });
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === 'anki-home' || e.key.startsWith('anki-home-layout:')) apply();
  });
}
