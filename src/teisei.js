// 訂正の報告：問題・正解・判断の根拠などの誤りを、利用者がサイトから送る（docs/TEISEI.md）。
// 送った報告は Firestore の kakomon_teisei/{自動のid} に入る（名前・メール・uid は入れない）。
// 管理者は「アカウント」の窓の「届いた訂正」で一覧を見て、済みにする・消す・AIに渡す文をコピーする。
// 「訂正を反映して」と頼まれた AI は、docs/TEISEI.md の手順で一覧を読み、データを直す。
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from './firebase.js';
import { COL, KIND_NAME, KINDS, MAXTEXT, autoDoneIds, formatForAI, makeReport, when } from './teisei-core.js';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- 送る窓 ---------- */
let dlg = null;
let cur = null;
const $ = (id) => document.getElementById(id);

function build() {
  dlg = document.createElement('div');
  dlg.className = 'modal';
  dlg.id = 'tsDlg';
  dlg.hidden = true;
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-labelledby', 'tsT');
  dlg.innerHTML = `<div class="box acct ts">
    <div class="acct-h"><h2 id="tsT">訂正を送る</h2><button type="button" class="tb" id="tsClose">閉じる</button></div>
    <p class="note" id="tsWhere"></p>
    <label class="tsl"><span>設問</span><select id="tsQ"></select></label>
    <label class="tsl"><span>どこが違うか</span><select id="tsKind">${KINDS.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
    <label class="tsl"><span>内容</span><textarea id="tsText" rows="5" maxlength="${MAXTEXT}" placeholder="例：問3の正解は③ではなく④だと思います。理由は…"></textarea></label>
    <p class="note">回・大問・設問・開いていたページは自動で付きます。名前やメールは送られません。送った文は、サイトを直すときに読めるよう管理者とAIが読む置き場に入るので、個人のことは書かないでください。</p>
    <div class="acts"><span class="sp"></span><button type="button" class="btn" id="tsSend">送る</button></div>
    <p class="note tsmsg" id="tsMsg" role="status"></p>
  </div>`;
  document.body.appendChild(dlg);
  $('tsClose').addEventListener('click', close);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dlg.hidden) close();
  });
  $('tsSend').addEventListener('click', send);
}

function msg(t, ok = false) {
  $('tsMsg').textContent = t;
  $('tsMsg').classList.toggle('okm', ok);
}

function close() {
  dlg.hidden = true;
  const b = $('tsBtn');
  if (b) b.focus();
}

/** 訂正の窓を開く。ctx：{ eid, exam, subj, d, pg, qs:[{ id, d, ref }], cur } */
export function openTeisei(ctx) {
  if (!ctx) return;
  if (!dlg) build();
  cur = ctx;
  $('tsWhere').textContent = ctx.exam + (ctx.d ? `　第${ctx.d}問` : '');
  const opts = ctx.qs.map((q) => `<option value="${esc(q.id)}">${esc(q.ref.replace(ctx.exam, '').trim())}</option>`);
  opts.push('<option value="">設問を決めない（大問・回の全体、その他）</option>');
  $('tsQ').innerHTML = opts.join('');
  $('tsQ').value = ctx.cur && ctx.qs.some((q) => q.id === ctx.cur) ? ctx.cur : ctx.qs.length ? ctx.qs[0].id : '';
  msg('');
  $('tsSend').disabled = false;
  dlg.hidden = false;
  $('tsText').focus();
}

async function send() {
  let r;
  try {
    r = makeReport(cur, { qid: $('tsQ').value, kind: $('tsKind').value, text: $('tsText').value });
  } catch (e) {
    return msg(e.message);
  }
  $('tsSend').disabled = true;
  msg('送っています…');
  try {
    await addDoc(collection(db, COL), { ...r, at: serverTimestamp() });
    $('tsText').value = '';
    msg('送りました。ありがとうございます。', true);
  } catch (e) {
    msg(
      e && e.code === 'permission-denied'
        ? '送れませんでした（受け付けの準備がまだか、内容が長すぎます）。'
        : '送れませんでした。電波のよい所でもう一度押してください。',
    );
  } finally {
    $('tsSend').disabled = false;
  }
}

/* ---------- 届いた訂正（管理者）。「アカウント」の窓の中に足す ---------- */
async function isAdmin() {
  const u = auth.currentUser;
  if (!u || !u.email) return false;
  try {
    const m = await getDoc(doc(db, 'members', u.email.toLowerCase()));
    return m.exists() && m.data().role === 'admin';
  } catch {
    return false;
  }
}

/* ---------- 反映した報告を自動で済みにする（管理者がサイトを開いたとき。docs/TEISEI.md） ----------
 * AI が直した報告の id は public/teisei-done.json に入れて公開する。管理者の端末がそれを読み、
 * 未処理のまま残っているものを済みにする（済みにできるのはルールで管理者だけなので、管理者の端末で行う）。
 * 一度自動で済みにした id は端末に覚え、管理者が「未処理に戻す」を押したものは二度と自動では済みにしない。 */
const SEEN_KEY = 'kk-teisei-auto';
async function autoDone() {
  let done = [];
  try {
    const res = await fetch(new URL('teisei-done.json', document.baseURI), { cache: 'no-store' });
    if (!res.ok) return;
    done = await res.json();
  } catch {
    return;
  }
  if (!Array.isArray(done) || !done.length) return;
  let seen = [];
  try {
    seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
  } catch {
    seen = [];
  }
  const snap = await getDocs(query(collection(db, COL), where('st', '==', 'new')));
  const ids = autoDoneIds(snap.docs.map((d) => ({ id: d.id, ...d.data() })), done, seen);
  for (const id of ids) {
    try {
      await updateDoc(doc(db, COL, id), { st: 'done' });
      seen.push(id);
    } catch {
      // 済みにできなかったものは、次に開いたときにもう一度
    }
  }
  if (ids.length) localStorage.setItem(SEEN_KEY, JSON.stringify(seen.slice(-500)));
}

let setupDone = false;
export async function setupTeisei() {
  if (setupDone) return;
  setupDone = true;
  if (!(await isAdmin())) return;
  autoDone().catch(() => {});
  const box = document.querySelector('#acct .box');
  if (!box) return;
  const sec = document.createElement('section');
  sec.className = 'acct-sec';
  sec.id = 'acctTs';
  sec.innerHTML = `<details id="tsAdm"><summary><h3>届いた訂正（管理者）</h3></summary>
    <p class="note">利用者が冊子の画面の「訂正」から送ったものです。AIに「訂正を反映して」と頼むと、まだ済みにしていないものを読んで直します。AIが直したものは、管理者がサイトを開いたときに自動で済みになります。</p>
    <div class="acts"><button type="button" class="tb" id="tsReload">読み直す</button><button type="button" class="tb" id="tsCopy">AIに渡す文をコピー</button></div>
    <p class="note" id="tsAMsg" role="status"></p>
    <ul class="tslist" id="tsList"></ul></details>`;
  const last = box.querySelector(':scope > .acts:last-child');
  box.insertBefore(sec, last);
  let items = [];
  const amsg = (t) => {
    $('tsAMsg').textContent = t;
  };
  const render = () => {
    const n = items.filter((r) => r.st !== 'done').length;
    amsg(items.length ? `未処理 ${n}件・全部で ${items.length}件` : 'まだ届いていません');
    $('tsList').innerHTML = items
      .map(
        (r) => `<li class="${r.st === 'done' ? 'done' : ''}" data-id="${esc(r.id)}">
        <div class="tsh"><b>${esc(r.ref)}</b><span>${esc(KIND_NAME[r.kind] || r.kind)}・${esc(when(r))}${r.st === 'done' ? '・済み' : ''}</span></div>
        <p>${esc(r.text)}</p>
        <div class="acts"><button type="button" class="tb" data-a="st">${r.st === 'done' ? '未処理に戻す' : '済みにする'}</button><button type="button" class="tb" data-a="del">消す</button></div></li>`,
      )
      .join('');
  };
  const load = async () => {
    amsg('読み込んでいます…');
    try {
      const snap = await getDocs(query(collection(db, COL), orderBy('at', 'desc'), limit(200)));
      items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    } catch {
      amsg('読み込めませんでした（受け付けの準備がまだかもしれません。docs/TEISEI.md）');
    }
  };
  $('tsAdm').addEventListener('toggle', () => {
    if ($('tsAdm').open) load();
  });
  $('tsReload').addEventListener('click', load);
  $('tsCopy').addEventListener('click', async () => {
    const text = formatForAI(items.filter((r) => r.st !== 'done'));
    try {
      await navigator.clipboard.writeText(text);
      amsg('コピーしました。AIとの会話に貼り付けてください');
    } catch {
      amsg('コピーできませんでした');
    }
  });
  let armDel = null;
  $('tsList').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const li = b.closest('li');
    const r = items.find((x) => x.id === li.dataset.id);
    if (!r) return;
    try {
      if (b.dataset.a === 'st') {
        const st = r.st === 'done' ? 'new' : 'done';
        await updateDoc(doc(db, COL, r.id), { st });
        r.st = st;
      } else {
        if (armDel !== r.id) {
          armDel = r.id;
          b.textContent = '本当に消す';
          return;
        }
        await deleteDoc(doc(db, COL, r.id));
        items = items.filter((x) => x.id !== r.id);
      }
      armDel = null;
      render();
    } catch {
      amsg('変えられませんでした');
    }
  });
}
