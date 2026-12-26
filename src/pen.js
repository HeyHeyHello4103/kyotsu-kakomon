/*
  冊子への書き込み：ペン（Apple Pencil など）を使う端末では、「書く」のとき指をスクロールにする
  （本人の希望・2026-12-25「共通テストもそうしてもらおう」。勉強ホームの過去問セットの書き込み＝anki-cards の src/kakoset/Ink.tsx・ink.ts と同じ動き）。

  - ペンを1回でも使った端末の「書く」は、指はスクロールと2本指の拡大。書けるのはペンとマウス
  - 指でも書きたいときは、その端末の「書く」のときだけ出る「指でも書く」を押す
  - 「読む」は、ペンでも指でも書かない（どちらでもスクロール）。本人の希望・2026-12-26「読むのときはアップルペンシル、指によらず読むになるようにして」
    （人によっては Apple Pencil だけで指が反応しないため。それまでは「読む」でもペンだけは書けた）

  この2つは端末ごとに localStorage に覚える。過去問セットと同じオリジンなので、同じキー（ks:pencil・ks:finger）を両方で使う
  （どちらかでペンを使えば、もう片方でもはじめから指はスクロールになる）。人ごとの頭（env.lsPrefix）は付けない。
*/
export const PENCIL_KEY = "ks:pencil";
export const FINGER_KEY = "ks:finger";

/** 「書く」のとき、指をスクロールにするか。pencil：この端末でペンを使ったことがある。finger：「指でも書く」を押してある */
export function fingerScrolls(mode, pencil, finger){ return mode === "write" && !!pencil && !finger; }

/** さわったもの（PointerEvent の pointerType）で線を書けるか。「読む」は何でも書かない */
export function canDraw(kind, mode, pencil, finger){
  if (mode !== "write") return false;
  return kind === "pen" || !(kind === "touch" && fingerScrolls(mode, pencil, finger));
}

/*
  ペンを離したのを取りこぼしたとき（ご友人の報告・2026-12-26「読むなのにスクロール出来なくなった」）。
  ブラウザが「ペンを離した」の知らせ（pointerup・pointercancel）を落とすと、ペンで書いている途中のままになり、
  手のひらよけで指のスクロールを止め続けていた（開き直すまで直らない）。指が触れたときに、ペンがもう画面にないとわかれば途中の印を外す。
*/
export const PEN_STALE_MS = 1500;
/**
 * 指が触れたとき、ペンがまだ画面に触れているか。touches：触れている点の一覧（TouchEvent.touches）。
 * touchType（iPad の Safari だけにある。ペンは "stylus"）がわかれば、一覧にペンがあるかで決める。
 * わからないブラウザでは、ペンの最後の動き（penAt）から PEN_STALE_MS のあいだだけ触れているとみなす。
 */
export function penStillDown(touches, penAt, now){
  let known = false;
  for (const t of touches) {
    if (t.touchType === "stylus") return true;
    if (typeof t.touchType === "string") known = true;
  }
  return !known && now - penAt < PEN_STALE_MS;
}

/** 端末に覚えた印を読む・覚える（使えないときは、開いているあいだだけ） */
export function readFlag(key){ try { return localStorage.getItem(key) === "true"; } catch (_) { return false; } }
export function saveFlag(key, on){ try { localStorage.setItem(key, String(!!on)); } catch (_) {} }
