/*
  冊子で a・b や (1)(2) に分かれている問を、1問ずつの問に分けた（2027-01-01。ご友人の声「有機6問くらいが復習1問分として鎮座」）。
  それまでは冊子の a〜d がまとめて1つの問（たとえば 2022本試 化学 第5問 問2＝解答番号26〜33）になっていて、
  全部と根拠の全部が○になるまで解き直しから外れなかった。分けたのは化学・生物・日本史・倫理の185問（→ 424問）。

  data/q.json の小問：id は元の問の id に a・b…（(1)(2) の科目も a・b…）、s は冊子の見出し（a・1 など）、sl は短い形（2a・2(1)）、
  pa は元の問の id、gi は元の問の根拠（data/kk の g）の何番目を持つか。根拠・目安の時間・種類・読み替えは小問ごとに分けてある。

  記録（q）：元の問の記録は消さずに残し（画面には出ない）、そこから小問ごとの記録を作る（splitRec）。
  ・マーク・答え合わせ済みか・回数・メモはそのまま。点は今のマークで小問ごとに採点し直す。根拠の○×は gi で小問へ移す。
  ・解き直しの予定：小問が正解で根拠に×がなければ外す。ほかは元の問の予定のまま（手で入れた・外した印 rsm があれば元の問のまま）。
  ・これまでの結果（hist）と初回（f）：元の問が満点・0点の回はそのまま分かる。最後の答え合わせは今のマーク、通しから写した回は
    その通しのマークで採点し直す。ほかの回（部分点）は小問ごとの内訳が残っていないので、元の問の点を配点で割った値にして、
    u に元の問の点 [点, 満点] を残す（画面の「これまで」は元の問の点で出す）。一覧のマスの合計は分ける前と同じになる。
  作った記録は、保存先の一覧が届いてから保存し、元の問の記録に sx（分けた時の元の記録の upd）を付ける（splitPlan の決まり）。
*/
import { nextRedo, effRedo, RS_DAYS } from './redo.js';

const r3 = (x) => Math.round(x * 1000) / 1000;

/**
 * 元の問の記録 R から、小問ごとの記録を作る。parts は小問 [{ id, k, gi, max }]（max は配点）。
 * o.score(part)：今のマーク（同じ大問のほかの問のマークも入れたもの）での点 { got, max }。
 * o.att(h)：通しから写した回 h のマーク（その通しの全部のマーク）。見つからなければ null。o.scoreWith(part, P)：P での点。
 * o.today・o.addDays：日付。返り値は { 小問id: 記録 }（cleanRec と同じ形に sp を足したもの）
 */
export function splitRec(R, parts, o) {
  const M = parts.reduce((s, p) => s + p.max, 0) || 1;
  const n = R.hist.length;
  const last = n ? R.hist[n - 1] : null;
  const curOk = !!(R.done && R.sc && last && last.a === R.a && last.got === R.sc.got && last.max === R.sc.max);
  const pX = Object.keys(R.ox || {}).filter((k) => R.ox[k] === 'x').length;
  const cur = R.rs || effRedo(R, pX, o.today, o.addDays);
  const out = {};
  parts.forEach((p) => {
    const sc = R.done && R.sc ? o.score(p) : null;
    const ox = {};
    p.gi.forEach((g, j) => {
      const v = R.ox && R.ox[g];
      if (v === 'o' || v === 'x') ox[j] = v;
    });
    const nX = Object.keys(ox).filter((k) => ox[k] === 'x').length;
    /* 元の問の結果 h（got/max）の、この小問の分 */
    const part = (h, i) => {
      if (i === n - 1 && curOk && sc) return { got: sc.got, max: sc.max };
      if (h.max > 0 && h.got >= h.max) return { got: p.max, max: p.max };
      if (h.max > 0 && h.got <= 0) return { got: 0, max: p.max };
      if (h.src === 't') {
        const P = o.att(h);
        if (P) {
          const s = o.scoreWith(p, P);
          return { got: s.got, max: s.max };
        }
      }
      return { got: h.max > 0 ? r3((h.got * p.max) / h.max) : 0, max: p.max, u: [h.got, h.max] };
    };
    const hist = R.hist.map((h, i) => {
      const x = part(h, i);
      const e = { a: h.a, d: h.d, got: x.got, max: x.max, src: h.src };
      if (h.el > 0) e.el = Math.round((h.el * p.max) / M);
      if (x.u) e.u = x.u;
      return e;
    });
    let f = null;
    if (R.f) {
      const h0 = R.hist[0];
      const x = h0 && h0.d === R.f.d && h0.got === R.f.got && h0.max === R.f.max ? hist[0] : part({ got: R.f.got, max: R.f.max, src: 'd' }, -1);
      f = { d: R.f.d, got: x.got, max: x.max };
    }
    let rs;
    if (R.rsm) rs = R.rs ? { ...R.rs } : null;
    else if (sc) rs = nextRedo(sc.got, sc.max, o.today, o.addDays, nX, cur ? { ...cur } : null);
    else rs = R.rs ? { ...R.rs } : null;
    if (rs && !rs.due) rs = { due: o.addDays(o.today, RS_DAYS) };
    const pick = {};
    p.k.forEach((k) => {
      if (R.pick[k] != null) pick[k] = R.pick[k];
    });
    out[p.id] = {
      a: R.a, pick, lp: null, done: !!R.done, sc, hist, f, rs, rsm: !!R.rsm, wr: !!R.wr || !!rs, memo: R.memo || '', ox,
      el: R.el > 0 ? Math.round((R.el * p.max) / M) : 0, upd: R.upd || 0, sp: R.upd || 0,
    };
  });
  return out;
}

/**
 * 元の問 pa の記録から、どの小問の記録を作る（作り直す）か。m は記録の一覧、ids は小問の id。
 * ・元の問の記録がない、または分け終えている（sx があり、そのあと元の記録が変わっていない）なら作らない。
 *   分け終えたあとに無い小問は、利用者が記録を消した問なので作り直さない。
 * ・分け終えていなければ、無い小問と、作ったあと触っていない（upd＝sp）のに元の記録の方が新しい小問を作る
 *   （古い版のページで元の問を解いたとき。sx は古い版が保存すると消える）。
 */
export function splitPlan(m, pa, ids) {
  const R = m[pa];
  if (!R) return [];
  if (R.sx && (R.upd || 0) <= R.sx) return [];
  return ids.filter((id) => {
    const r = m[id];
    return !r || (!!r.sp && r.upd === r.sp && (R.upd || 0) > r.sp);
  });
}

/** 画面の「これまで」などに出す結果の文。分ける前のまとめた問の回は、元の問の点（u）で出す */
export function histText(h, whole) {
  return h.u ? h.u[0] + '/' + h.u[1] + (whole ? '（' + whole + '）' : '') : h.got + '/' + h.max;
}
