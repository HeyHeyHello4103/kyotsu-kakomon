/*
  解き直しの予定（記録 q の各問の rs = { due: "YYYY-MM-DD" }）を、答え合わせの結果と判断の根拠の○×から決める。

  ・答えが違った（満点でない）→ RS_DAYS 日後から解き直しに出す。
  ・答えが合っても、判断の根拠に×が1つでもある（△）→ 同じく RS_DAYS 日後から出す。
  ・答えも根拠も全部○になったら外す（ユーザーの希望・2026-12-09「根拠まで全部○になるまで復習に残す」）。
    以前（2026-12-06〜）は答えが合えば根拠に×があっても外していた。
  ・根拠の○×は答え合わせの後に付けるので、○×を押すたびにも決め直す（すでに予定があればその日のまま）。

  手で「解き直しに入れる・外す」を押した印（rsm）は、次の答え合わせで消して、この決まりに戻す。印があるあいだは○×を押しても変えない。
  （以前は印があるとその問の予定がずっと変わらず、正解しても解き直しから外れなかった。2026-12-06 に直した）

  解き直して正解した問（2026-12-10 ユーザーの希望「未復習のほかにも、一度復習して正解した問も一覧に」）：
  ・一度でも解き直しに入った問（記録の wr。入った時に付ける）で、いまは解き直しになく、最後の答え合わせが正解で、根拠に×がない問。
    手で「解き直しから外す」を押した問（rsm）は、解き直して正解したわけではないので入れない（次の答え合わせで rsm が消えれば入る）。
  ・wr ができる前の記録は、最後より前の答え合わせに不正解があれば解き直しに入っていたとみなす
    （答えが違えば必ず解き直しに入る決まりのため。正解だが根拠に×があった前の回は記録に残っていないので数えられない）。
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

/** 一度でも解き直しに入ったことがあるか（wr の印、または最後より前の答え合わせに不正解がある） */
export function wasRedo(r) {
  if (!r) return false;
  if (r.wr) return true;
  const h = r.hist || [];
  return h.slice(0, -1).some((x) => x.got < x.max);
}

/*
  初回の結果（2026-12-14 利用者の声「復習して正解になった問は、もともと合っていた問と同じ扱い？初回正解率は見られる？」）：
  記録の画面の「最新が正解」・分野ごとの正答率は最新の結果で数えるので、解き直して正解になった問も正解に入る。
  それとは別に、はじめて答え合わせしたときの結果（記録 q の各問の f = { d, got, max }）で「初回で正解」を数える。
  ・f は最初の答え合わせで付け、あとの解き直しでは変えない（hist は新しい12回分しか残さないので、古い結果が押し出されても初回が分かるように）。
  ・f ができる前の記録は、hist のいちばん古い結果を初回とみなす（12回より多く解き直した問だけは、本当の初回が残っていない）。
    そういう記録も、次に答え合わせしたときに、その時点の hist のいちばん古い結果を f に写す。
*/

/** 初回の答え合わせの結果 { d, got, max }。なければ null */
export function firstResult(r) {
  if (!r) return null;
  if (r.f) return r.f;
  const h = r.hist && r.hist.length ? r.hist[0] : null;
  return h ? { d: h.d || "", got: h.got, max: h.max } : null;
}

/** 答え合わせのとき、hist に今回の結果 h を足す前に呼ぶ。まだ初回の結果がなければ付ける（あれば変えない） */
export function noteFirst(r, h) {
  if (!r || r.f) return;
  const f = firstResult(r) || (h ? { d: h.d || "", got: h.got, max: h.max } : null);
  if (f) r.f = f;
}

/**
 * 解き直したことがあるか：一度解き直しに入り（wasRedo）、答え合わせが2回以上ある。
 * 解き直しに入った印 wr は、正解した問の根拠に×を付けたときにも付き、あとで○に直しても残る。
 * そのため wr だけで見ると、1回しか解いていない問も「解き直して正解」になっていた
 * （2026-12-16 尾田さん「解き直してないやつでも解き直して正解って出とるときない？」）。
 */
export function didRedo(r) {
  return wasRedo(r) && (r.hist || []).length >= 2;
}

/**
 * 解き直して正解した問か。一度解き直しに入って解き直し（didRedo）、いまは解き直しになく（rs は effRedo の結果）、
 * 最後の答え合わせが正解で、答え合わせ済みなら根拠に×がない。nX は根拠の×の数。
 */
export function clearedRedo(r, nX, rs) {
  if (!r || rs || r.rsm || !didRedo(r)) return false;
  const h = r.hist && r.hist.length ? r.hist[r.hist.length - 1] : null;
  if (!h || !h.max || h.got < h.max) return false;
  return !(r.done && nX > 0);
}

/*
  通しの結果を設問別・大問別の記録（q）にも写す（2026-12-22 利用者の声「通しって解きなおし演習に入らなくないすか」、
  尾田さん「通しと設問別をおんなじ記録で管理しといて復習できるように」）。通しの得点（記録 t）はそのまま。
  ・写した結果は、設問別で答え合わせした1回と同じ形（pick・done・sc と hist。hist の src は "t"）。根拠の○×はまだ付いていない。
  ・解き直しの予定も設問別と同じ決まり（nextRedo）：点を落とした問は RS_DAYS 日後から。合っていた問は、
    設問別で開いて「前回の結果を見る」から根拠の○×を付け、×があれば解き直しに入る。
  ・設問別・大問別で解いた・解いている回があるときは、回数を1つ進めてから写す（tryNo）。書き込みは app.js が先にしまう。
*/

/** 設問別・大問別で今の回を使っているか（答え合わせ済み、またはマークの途中）。使っていなければ、回数を進めずに写せる */
export function busyRec(r) {
  return !!r && (!!r.done || Object.keys(r.pick || {}).length > 0);
}

/**
 * 記録 r に通しの結果を写す。P はその問の解答番号だけのマーク、sc は qScore の結果 { got, max }、day は通しを解いた日。
 * tryNo を渡すと回数をその値にする（回数を進めるとき・大問別で大問の回数をそろえるとき）。
 */
export function applyTimed(r, P, sc, day, addDays, tryNo) {
  if (tryNo) r.a = tryNo;
  r.pick = { ...P };
  r.done = true;
  r.sc = { got: sc.got, max: sc.max };
  r.ox = {};
  const h = { a: r.a, d: day, got: sc.got, max: sc.max, src: "t" };
  noteFirst(r, h);
  r.hist.push(h);
  if (r.hist.length > 12) r.hist = r.hist.slice(-12);
  r.rs = nextRedo(sc.got, sc.max, day, addDays, 0);
  r.rsm = false;
  if (!r.wr && (r.rs || wasRedo(r))) r.wr = true;
  return r;
}

/** 回数を進めて写す前（書き込みをしまう前）に、点を落とした問だけ先に解き直しへ入れておく（しまえなかったときもこのまま） */
export function markTimedMiss(r, sc, day, addDays) {
  if (sc.got >= sc.max) return false;
  if (!r.rs) r.rs = { due: addDays(day, RS_DAYS) };
  r.rsm = false;
  r.wr = true;
  return true;
}

/** 設問別・大問別で解いた結果（通しから写したものを除く）。勉強ホームのまとめ・AIに渡す学習記録の「設問別で解いた」に使う */
export function drillHist(r) {
  return ((r && r.hist) || []).filter((h) => h.src !== "t");
}

/*
  大問ごと開く科目（国語・英語・数学・情報・リスニングと、公共，政治・経済の通しの回）の解き直しは、解き直しの問だけを解く
  （2026-12-23 尾田さん「通しで間違えたとこの解き直し演習を、その間違えた問題がある大問丸ごと解き直すんじゃなくて間違えた問題だけ解き直すように」）。
  ・答え合わせ済みの大問を白紙で開いたとき、大問の一部の問が解き直しに入っていれば、その問だけをマークの欄に出す（redoOnly）。
    欄の上の「大問ぜんぶ解く」で大問の全部に切り替えられる（白紙のあいだだけ）。
  ・最初にマークするか書き込んだら、その問だけ回数を進めて（大問の回数＋1にそろえる）マーク・結果を消す。ほかの問の記録はそのまま。
  ・答え合わせ済みの問とまだの問が両方ある大問は解き直しの途中（redoLeft）：まだの問だけを出し、答え合わせもその問だけ。
  ・答え合わせのあとの結果の欄は、最後の回に解いた問（lastTry）を出し、ほかの問はたたむ。
  以前は、大問の1問だけが解き直しに入っていても、大問の全部を白紙から解き直していた。
*/

/** 白紙で開いた大問で、解き直しの問だけを出すときの問（解き直しの問が大問の一部のときだけ。ほかは null）。inRedo(id) は解き直しに入っているか */
export function redoOnly(qs, inRedo) {
  const o = qs.filter(inRedo);
  return o.length && o.length < qs.length ? o : null;
}

/** 解き直しの途中なら、まだ答え合わせしていない問（live(id) は点のある問か）。答え合わせ済みの問とまだの問が両方ないときは null */
export function redoLeft(qs, recOf, live) {
  const done = (id) => {
    const r = recOf(id);
    return !!r && !!r.done;
  };
  const nd = qs.filter((id) => !done(id) && live(id));
  return nd.length && qs.some(done) ? nd : null;
}

/** 最後の回に解いた問：答え合わせ済みで、回数 a がいちばん大きい問 */
export function lastTry(qs, recOf) {
  let a = 0;
  qs.forEach((id) => {
    const r = recOf(id);
    if (r && r.done && r.a > a) a = r.a;
  });
  return qs.filter((id) => {
    const r = recOf(id);
    return !!r && !!r.done && r.a === a;
  });
}

/*
  通しの結果を消すときは、その通しから写した分も外す（2026-12-28 利用者の声「ふざけて採点して戻ったら消せなくなった」。
  以前は通しの結果だけを消し、写した結果と解き直しの予定は残していた）。
  ・採点して写すとき、写す前の記録の控えを通しの結果に残す（bk。問ごとに snapTimed の形、記録がなかった問は 0）。
  ・消すときは、写した1回（hist の src "t"・通しの日・同じ得点）を hist から外す（undoTimed）。
    写したあと答え合わせしていなければ、マーク・結果・根拠の○×・解き直しの予定を写す前に戻す。
    控えのない前の通し（2026-12-28 より前に採点）は、写す前のマーク・○×が残っていないので、「解き直す」を押したあとの白紙にする。
    写したあとに答え合わせしていれば、その結果はそのままにして、写した1回だけを外す。
  ・設問別・大問別で解いた結果（src "d"）・メモは変えない。回数を進めて写した問の書き込みは、app.js がしまった所から今のキーへ戻す。
*/

/** 写す前の記録の控え。記録がなければ 0 */
export function snapTimed(r) {
  if (!r) return 0;
  return {
    a: r.a, pick: { ...(r.pick || {}) }, done: !!r.done, sc: r.sc ? { got: r.sc.got, max: r.sc.max } : null, ox: { ...(r.ox || {}) },
    rs: r.rs ? { ...r.rs } : null, rsm: !!r.rsm, wr: !!r.wr, f: r.f ? { ...r.f } : null,
  };
}

/** hist の中で、通し（解いた日 day）から写した1回の位置。sc はその問の通しの得点、skip は後ろから飛ばす数（同じ日・同じ得点の新しい通しの分）。なければ -1 */
export function timedAt(r, day, sc, skip = 0) {
  const H = (r && r.hist) || [];
  for (let i = H.length - 1; i >= 0; i--) {
    const h = H[i];
    if (h.src === "t" && h.d === day && h.got === sc.got && h.max === sc.max && skip-- <= 0) return i;
  }
  return -1;
}

/** 写した結果が今のマーク・結果のままか（写したあと答え合わせも「解き直す」もしていない） */
export function timedLive(r, day, sc) {
  const i = timedAt(r, day, sc);
  if (i < 0 || i !== r.hist.length - 1) return false;
  const h = r.hist[i];
  return !!r.done && r.a === h.a && !!r.sc && r.sc.got === h.got && r.sc.max === h.max;
}

/**
 * 通しの結果を消すとき、その通しから写した分を記録 r から外す。
 * b：控え（snapTimed の形。記録がなかった問は 0、控えのない前の通しは undefined）。day・sc：通しを解いた日とその問の通しの得点。
 * o.back：控えの回数に戻してよいか（回数を進めて写した問は、しまった書き込みを今のキーへ戻せたときだけ。app.js が決める）。
 * o.keep：同じ大問をあとの通しからも写している（今のマーク・結果はそちらのもの）。写した1回を外すだけにする。o.skip は timedAt へ。
 * 返り値："del"（記録ごと消してよい）・true（変えた）・false（変えない）
 */
export function undoTimed(r, b, day, sc, addDays, o = {}) {
  if (!r) return false;
  const i = timedAt(r, day, sc, o.skip || 0);
  if (i < 0) {
    /* まだ写しておらず、点を落とした問を先に解き直しへ入れただけ（markTimedMiss。書き込みをしまえなかった・しまう前に消した）：
       そのあと解いていなければ（回数・答え合わせ・得点が控えのまま）、予定と印を控えに戻す */
    const due = b && (b.rs ? b.rs.due : addDays(day, RS_DAYS));
    const same = b && r.a === b.a && !!r.done === b.done && (r.sc ? r.sc.got : null) === (b.sc ? b.sc.got : null);
    if (o.keep || !same || !(sc.got < sc.max) || r.rsm || !r.rs || r.rs.due !== due) return false;
    r.rs = b.rs ? { ...b.rs } : null;
    r.rsm = b.rsm;
    r.wr = b.wr;
    return true;
  }
  const h = r.hist[i], last = i === r.hist.length - 1 && !o.keep, live = last && timedLive(r, day, sc);
  r.hist = r.hist.slice(0, i).concat(r.hist.slice(i + 1));
  if (r.f && i === 0 && !(b && b.f) && r.f.d === h.d && r.f.got === h.got && r.f.max === h.max) r.f = null; /* 写した結果が初回になっていた */
  if (!last) return true; /* 写したあとに答え合わせした（またはあとの通しから写した）：今の結果はそのまま */
  if (live && b && (o.back !== false || b.a === r.a)) {
    r.a = b.a;
    r.pick = { ...b.pick };
    r.done = b.done;
    r.sc = b.sc ? { ...b.sc } : null;
    r.ox = { ...b.ox };
    r.rs = b.rs ? { ...b.rs } : null;
    r.rsm = b.rsm;
    r.wr = b.wr;
    if (b.f) r.f = { ...b.f };
    return true;
  }
  if (live) {
    /* 写す前のマーク・○×がない（または書き込みを戻せない）：「解き直す」を押したあとの白紙にする */
    r.pick = {};
    r.done = false;
    r.sc = null;
    r.ox = {};
  }
  /* 解き直しの予定は写す前に戻す（写したあと手で入れた・外したときはそのまま）。控えがなければ残った最後の結果から決め直す */
  if (!r.rsm) {
    const p = r.hist[r.hist.length - 1];
    r.rs = b ? (b.rs ? { ...b.rs } : null) : p && p.got < p.max ? { due: addDays(p.d, RS_DAYS) } : null;
    r.wr = b ? b.wr : !!r.rs || r.hist.some((x) => x.got < x.max);
  }
  /* 写す前に記録がなかった（b が 0）か、回数が 1 のまま（しまった書き込みがない）で、結果もメモも残っていなければ記録ごと消す */
  if (!r.hist.length && (b === 0 || r.a === 1) && !r.done && !Object.keys(r.pick).length && !(r.memo || "").trim()) return "del";
  return true;
}
