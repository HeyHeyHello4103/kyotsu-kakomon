/*
  冊子への書き込み：ペン（Apple Pencil など）を使う端末では、「書く」のとき指をスクロールにする
  （本人の希望・2026-12-25「共通テストもそうしてもらおう」。勉強ホームの過去問セットの書き込み＝anki-cards の src/kakoset/Ink.tsx・ink.ts と同じ動き）。

  - ペンを1回でも使った端末の「書く」は、指はスクロールと2本指の拡大。書けるのはペンとマウス
  - 指でも書きたいときは、その端末の「書く」のときだけ出る「指でも書く」を押す

  この2つは端末ごとに localStorage に覚える。過去問セットと同じオリジンなので、同じキー（ks:pencil・ks:finger）を両方で使う
  （どちらかでペンを使えば、もう片方でもはじめから指はスクロールになる）。人ごとの頭（env.lsPrefix）は付けない。
*/
export const PENCIL_KEY = "ks:pencil";
export const FINGER_KEY = "ks:finger";

/** 「書く」のとき、指をスクロールにするか。pencil：この端末でペンを使ったことがある。finger：「指でも書く」を押してある */
export function fingerScrolls(mode, pencil, finger){ return mode === "write" && !!pencil && !finger; }

/** さわったもの（PointerEvent の pointerType）で線を書けるか。「読む」はペンだけ */
export function canDraw(kind, mode, pencil, finger){
  if (kind === "pen") return true;
  return mode === "write" && !(kind === "touch" && fingerScrolls(mode, pencil, finger));
}

/** 端末に覚えた印を読む・覚える（使えないときは、開いているあいだだけ） */
export function readFlag(key){ try { return localStorage.getItem(key) === "true"; } catch (_) { return false; } }
export function saveFlag(key, on){ try { localStorage.setItem(key, String(!!on)); } catch (_) {} }
