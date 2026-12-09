/*
  解き直しの予定（記録 q の各問の rs = { due: "YYYY-MM-DD" }）を、答え合わせの結果と判断の根拠の○×から決める。

  ・答えが違った（満点でない）→ RS_DAYS 日後から解き直しに出す。
  ・答えが合っても、判断の根拠に×が1つでもある（△）→ 同じく RS_DAYS 日後から出す。
  ・答えも根拠も全部○になったら外す（ユーザーの希望・2026-12-09「根拠まで全部○になるまで復習に残す」）。
    以前（2026-12-06〜）は答えが合えば根拠に×があっても外していた。
  ・根拠の○×は答え合わせの後に付けるので、○×を押すたびにも決め直す（すでに予定があればその日のまま）。

  手で「解き直しに入れる・外す」を押した印（rsm）は、次の答え合わせで消して、この決まりに戻す。印があるあいだは○×を押しても変えない。
  （以前は印があるとその問の予定がずっと変わらず、正解しても解き直しから外れなかった。2026-12-06 に直した）
*/
export const RS_DAYS = 3;

/**
 * 答え合わせのあと・根拠の○×を押したあとの解き直しの予定。today・addDays は app.js の日付の関数。
 * nX は根拠の×の数、cur は今の予定（○×を押したときに渡す。あればその日のまま残す）
 */
export function nextRedo(got, max, today, addDays, nX = 0, cur = null) {
  return got < max || nX > 0 ? cur || { due: addDays(today, RS_DAYS) } : null;
}

/**
 * 画面で使う解き直しの予定。保存した予定があればそれ。
 * 2026-12-09 より前に答え合わせした「正解だが根拠に×がある」問は予定が保存されていないので、
 * 最後に解いた日の RS_DAYS 日後からの予定とみなす（手で外した問は除く）。
 */
export function effRedo(r, nX, today, addDays) {
  if (!r) return null;
  if (r.rs) return r.rs;
  if (r.rsm || !r.done || !r.sc || !r.sc.max || r.sc.got < r.sc.max || !(nX > 0)) return null;
  const h = r.hist && r.hist.length ? r.hist[r.hist.length - 1] : null;
  return { due: addDays((h && h.d) || today, RS_DAYS) };
}
