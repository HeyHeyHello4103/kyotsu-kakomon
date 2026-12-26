/*
  書き込み（手書き）を保存先に送れる大きさ（2026-12-26 ご友人の要望「上限を増やせないか」・尾田さんの了承）。
  保存先（Firestore）の1つのドキュメントは 1 MiB（1,048,576 バイト）まで（https://firebase.google.com/docs/firestore/storage-size）。
  書き込みは JSON の文字列にして1つのドキュメントに入れる（src/store.js の users/{uid}/kakomon_ink/{キー} の j）ので、
  その UTF-8 のバイト数に、ドキュメントの名前・j・upd・32 バイトの分（INK_EXTRA）を足して INK_MAX_BYTES までにする。
  それまでは JSON の文字数 240000（実際の上限の2割ほど）で止めていた。入りきらない書き込みは、src/app.js の saveInk がこの端末に残す。
  勉強ホームの過去問セット（anki-cards の src/kakoset/ink.ts）も同じ INK_MAX_BYTES。
*/
export const INK_MAX_BYTES = 1000000;
export const INK_EXTRA = 200;

/** 文字列の UTF-8 のバイト数 */
export function utf8Len(s){
  var n = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { var d = s.charCodeAt(i + 1); if (d >= 0xdc00 && d < 0xe000) { n += 4; i++; } else n += 3; }
    else n += 3;
  }
  return n;
}

/** 書き込み（{ pages, upd }）を保存先に入れたときの、ドキュメントのおおよその大きさ（多めに見る） */
export function inkBytes(body){ return utf8Len(JSON.stringify(body)) + INK_EXTRA; }

/** 保存先に送れる大きさか */
export function inkFits(body){ return inkBytes(body) <= INK_MAX_BYTES; }
