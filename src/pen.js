/*
  冊子への書き込み：ペン（Apple Pencil など）を使う端末では、「書く」のとき指をスクロールにする
  （本人の希望・2026-12-25「共通テストもそうしてもらおう」。勉強ホームの過去問セットの書き込み＝anki-cards の src/kakoset/Ink.tsx・ink.ts と同じ動き）。

  - ペンを1回でも使った端末の「書く」は、指はスクロールと2本指の拡大。書けるのはペンとマウス
  - 指でも書きたいときは、その端末の「書く」のときだけ出る「指でも書く」を押す
  - 「読む」は、ペンでも指でも書かない（どちらでもスクロール）。本人の希望・2026-12-26「読むのときはアップルペンシル、指によらず読むになるようにして」
    （人によっては Apple Pencil だけで指が反応しないため。それまでは「読む」でもペンだけは書けた）

  この2つは端末ごとに localStorage に覚える。過去問セットと同じオリジンなので、同じキー（ks:pencil・ks:finger）を両方で使う
  （どちらかでペンを使えば、もう片方でもはじめから指はスクロールになる）。人ごとの頭（env.lsPrefix）は付けない。

  決まり（fingerScrolls・canDraw・penStillDown）と覚える名前は、勉強ホームと一字一句同じ src/ink-core.ts にある（2026-12-29 コードの共通化）。
  ここからも同じ名前で使える。
*/
export { PENCIL_KEY, FINGER_KEY, fingerScrolls, canDraw, PEN_STALE_MS, penStillDown } from "./ink-core.ts";

/** 端末に覚えた印を読む・覚える（使えないときは、開いているあいだだけ） */
export function readFlag(key){ try { return localStorage.getItem(key) === "true"; } catch (_) { return false; } }
export function saveFlag(key, on){ try { localStorage.setItem(key, String(!!on)); } catch (_) {} }
