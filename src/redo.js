/*
  解き直しの予定（記録 q の各問の rs = { due: "YYYY-MM-DD" }）を、答え合わせの結果から決める。

  ・間違えた（満点でない）→ RS_DAYS 日後から解き直しに出す。
  ・正解 → 解き直しの日が来ていれば外す。日が来る前の正解（間違えた直後に「解き直す」で解き直した、
    予定の一覧から先に解いた）では外さない。答えを見て間もない正解では、覚えたかどうかわからないため。
    このとき結果の欄に、いつもう一度出るかを書く（redoNote）。

  手で「解き直しに入れる・外す」を押した印（rsm）は、次の答え合わせで消して、この決まりに戻す。
  （以前は印があるとその問の予定がずっと変わらず、正解しても解き直しから外れなかった。2026-12-06 に直した）
*/
export const RS_DAYS = 3;

/** 答え合わせのあとの解き直しの予定。rs は今の予定（なければ null）、today・addDays は app.js の日付の関数 */
export function nextRedo(rs, got, max, today, addDays) {
  if (got < max) return { due: addDays(today, RS_DAYS) };
  return rs && rs.due <= today ? null : rs;
}

/** 正解したのに予定が残っているときの説明（残っていなければ ""）。md は "12/9" の形にする関数、what は「正解」「全問正解」 */
export function redoNote(rs, got, max, today, md, what = "正解") {
  if (!rs || got < max || rs.due <= today) return "";
  return what + "ですが、間違えてから日がたっていないので " + md(rs.due) + " にもう一度出ます（その日に正解すると解き直しから外れます）。";
}
