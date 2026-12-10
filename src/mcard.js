// まちがいカード：×を付けた判断の根拠の「カードにする」（勉強ホームの docs/MACHIGAI.md）。
// 押すと、AI に下書きを頼む置き場 card_req/{自動のid}（だれでも読める。名前・メール・uid は入れない）と、
// 本人の users/{uid}/mcard/main の reqs に依頼を入れる。毎朝 AI が下書きを作り、勉強ホームの「まちがいカード」で確かめて追加する。
// 形は勉強ホーム（anki-cards）の src/machigai/ と同じ。変えると向こうで読めなくなるので変えない。
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';

const REQ_COL = 'card_req';
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** 依頼済みの根拠（"設問id|根拠の番号" の集まり）。開いたときに1回だけ読む */
const asked = new Set();
let loaded = null;
function load() {
  const u = auth.currentUser;
  if (!u) return Promise.resolve();
  if (!loaded)
    loaded = getDoc(doc(db, 'users', u.uid, 'mcard', 'main'))
      .then((s) => {
        const reqs = (s.exists() && s.data().reqs) || {};
        Object.values(reqs).forEach((r) => {
          if (r && r.kind === 'new' && r.st !== 'drop') asked.add(r.qid + '|' + r.g);
        });
        document.querySelectorAll('button[data-mcq]').forEach(paint);
      })
      .catch(() => {
        loaded = null;
      });
  return loaded;
}

function paint(b) {
  const done = asked.has(b.dataset.mcq + '|' + b.dataset.mci);
  b.disabled = done;
  b.textContent = done ? 'カードの下書きを頼みました' : 'カードにする';
}

/** ボタンを出すか。2026-12-10 持ち主の希望で止めている（下書き作りを再開するまで。勉強ホームの docs/MACHIGAI.md）。true に戻すと出る */
export const MC_ON = false;

/** 根拠1つ分のボタン（×を付けたときだけ見える。app.css の .mcb）。ctx：{ ref, h } */
export function mcBtnHtml(qid, i, ctx) {
  if (!MC_ON) return '';
  load();
  const done = asked.has(qid + '|' + i);
  return (
    '<button type="button" class="mcb" data-mcq="' + esc(qid) + '" data-mci="' + i + '" data-mcref="' + esc(ctx.ref) + '" data-mch="' + esc(ctx.h) + '"' +
    (done ? ' disabled>カードの下書きを頼みました' : '>カードにする') +
    '</button>'
  );
}

async function request(b) {
  const u = auth.currentUser;
  if (!u) return;
  const qid = b.dataset.mcq;
  const g = +b.dataset.mci;
  const ref = String(b.dataset.mcref || '').slice(0, 120);
  const t = (b.closest('.gi')?.querySelector('.gt')?.textContent || '').slice(0, 600);
  b.disabled = true;
  b.textContent = '頼んでいます…';
  try {
    const r = await addDoc(collection(db, REQ_COL), { kind: 'new', qid, g, ref, note: '', q: '', a: '', at: serverTimestamp() });
    await setDoc(
      doc(db, 'users', u.uid, 'mcard', 'main'),
      { reqs: { [r.id]: { kind: 'new', qid, g, ref, t, h: b.dataset.mch || '', at: Date.now(), st: 'wait' } } },
      { merge: true },
    );
    asked.add(qid + '|' + g);
    paint(b);
    toast('翌朝までに下書きができます。勉強ホームの「まちがいカード」で確かめて追加してください');
  } catch (e) {
    b.disabled = false;
    b.textContent = 'カードにする';
    toast(
      e && e.code === 'permission-denied'
        ? '頼めませんでした（受け付けの準備がまだです）'
        : '頼めませんでした。電波のよい所でもう一度押してください',
    );
  }
}

function toast(t) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('on'), 4000);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('button[data-mcq]');
  if (b && !b.disabled) request(b);
});
