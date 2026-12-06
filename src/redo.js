/*
  解き直しの予定（記録 q の各問の rs = { due: "YYYY-MM-DD" }）を、答え合わせの結果から決める。

  ・間違えた（満点でない）→ RS_DAYS 日後から解き直しに出す。
  ・正解 → いつ解いても解き直しから外す（ユーザーの希望・2026-12-06。間違えた直後に「解き直す」で正解した場合も外す）。

  手で「解き直しに入れる・外す」を押した印（rsm）は、次の答え合わせで消して、この決まりに戻す。
  （以前は印があるとその問の予定がずっと変わらず、正解しても解き直しから外れなかった。2026-12-06 に直した）
*/
export const RS_DAYS = 3;

/** 答え合わせのあとの解き直しの予定。today・addDays は app.js の日付の関数 */
export function nextRedo(got, max, today, addDays) {
  return got < max ? { due: addDays(today, RS_DAYS) } : null;
}
