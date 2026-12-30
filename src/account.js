// 右上の「アカウント」の窓：表示、記録の取り込み・書き出し、招待コードと鍵（管理者）、ログアウト
import { getDoc, waitForPendingWrites } from 'firebase/firestore';
import { db, signOutAll } from './firebase.js';
import { esc } from './gate.js';
import { createInvite, listInvites, normalizeCode, randomCode, stopInvite } from './invite.js';
import { exportAll, importAll, readExport } from './store.js';
import { getTheme, setTheme } from './theme.js';

const NAMES = { q: '設問の記録', t: '通しの結果', dr: '通しの途中', ink: '書き込み' };

export function summary(result) {
  const parts = Object.entries(result)
    .filter(([, r]) => r.add || r.skip)
    .map(([k, r]) => `${NAMES[k]} ${r.add}件${r.skip ? `（今のほうが新しい ${r.skip}件はそのまま）` : ''}`);
  return parts.length ? parts.join('、') : '取り込む記録はありませんでした';
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function setupAccount({ user, member, keyDoc, spectate = null }) {
  const $ = (id) => document.getElementById(id);
  const dlg = $('acct');
  let onOpen = () => {};
  const open = () => {
    dlg.hidden = false;
    $('acctClose').focus({ preventScroll: true });
    onOpen();
  };
  const close = () => {
    dlg.hidden = true;
    $('acctBtn').focus();
  };
  $('acctWho').textContent = spectate
    ? `${spectate.name}さんの画面を見るだけで開いています（ここで操作しても保存されません）。ログインは ${user.email}（管理者）です`
    : `${user.email}${member.role === 'admin' ? '（管理者）' : ''} でログイン中`;   // 勉強ホームの「○○ でログイン中」と同じ言い方（2026-12-17）
  // 見るだけモード（src/spectate.js）：書き込む操作（取り込み・招待コード・鍵）は出さない。書き出しは見る人の記録を書き出す
  const recUid = spectate ? spectate.uid : user.uid;
  if (spectate) $('impGo').closest('section').hidden = true;
  $('acctBtn').addEventListener('click', open);
  $('acctClose').addEventListener('click', close);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dlg.hidden) close();
  });

  // 表示の明るさ
  const pressTheme = (t) =>
    $('themeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t)));
  pressTheme(getTheme());
  $('themeSeg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-t]');
    if (!b) return;
    setTheme(b.dataset.t);
    pressTheme(b.dataset.t);
  });

  // 取り込み
  const impMsg = (t, kind = '') => {
    $('impMsg').textContent = t;
    $('impMsg').className = 'note ' + kind;
  };
  $('impFile').addEventListener('change', async () => {
    const f = $('impFile').files[0];
    if (!f) return;
    $('impText').value = await f.text();
    $('impFile').value = '';
    impMsg(`${f.name} を読み込みました。「取り込む」を押してください`);
  });
  $('impGo').addEventListener('click', async () => {
    let data;
    try {
      data = readExport($('impText').value);
    } catch (e) {
      return impMsg(e.message, 'ngm');
    }
    $('impGo').disabled = true;
    impMsg('取り込んでいます…');
    try {
      const r = await importAll(db, user.uid, data);
      impMsg('取り込みました：' + summary(r), 'okm');
      $('impText').value = '';
    } catch (e) {
      impMsg(`取り込めませんでした（${e.code || e.message}）`, 'ngm');
    } finally {
      $('impGo').disabled = false;
    }
  });

  // 書き出し
  $('expGo').addEventListener('click', async () => {
    $('expGo').disabled = true;
    try {
      const data = await exportAll(db, recUid);
      const d = new Date();
      const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
      download(`kakomon-${ymd}.json`, JSON.stringify(data));
    } catch (e) {
      alert(`書き出せませんでした（${e.code || e.message}）`);
    } finally {
      $('expGo').disabled = false;
    }
  });

  // 招待コード（管理者）。窓を開いたときに読み直す
  if (member.role === 'admin' && !spectate) {
    $('acctInv').hidden = false;
    const invMsg = (t, kind = '') => {
      $('invMsg').textContent = t;
      $('invMsg').className = 'note ' + kind;
    };
    const siteUrl = () => location.href.split('#')[0];
    const sendText = (code) =>
      `共通テスト過去問演習：${siteUrl()}\nログインして「利用登録が必要です」と出たら、招待コード「${code}」を入れてください。`;
    const render = (list) => {
      $('invList').innerHTML = list.length
        ? list
            .map(
              (x) =>
                `<li><div class="invc"><code>${esc(x.code)}</code><span class="invmeta">${esc(x.note || 'メモなし')}・<span class="nw">登録 ${x.used}人</span></span></div>` +
                `<span class="invacts"><button type="button" class="btn small" data-copy="${esc(x.code)}">送る文をコピー</button>` +
                `<button type="button" class="btn small danger" data-stop="${esc(x.code)}">止める</button></span></li>`,
            )
            .join('')
        : '<li class="note">使える招待コードはありません</li>';
    };
    const refresh = async () => {
      try {
        render(await listInvites(db));
      } catch (e) {
        invMsg(`招待コードを読めませんでした（${e.code || e.message}）`, 'ngm');
      }
    };
    onOpen = () => {
      if (!$('invCode').value) $('invCode').value = randomCode();
      refresh();
    };
    $('invMake').addEventListener('click', async () => {
      const code = normalizeCode($('invCode').value);
      $('invMake').disabled = true;
      try {
        await createInvite(db, code, $('invNote').value, user.email);
        invMsg(`招待コード「${code}」を作りました。「送る文をコピー」で友人に送れます`, 'okm');
        $('invCode').value = randomCode();
        $('invNote').value = '';
        await refresh();
      } catch (e) {
        invMsg(e.code ? `作れませんでした（${e.code}）` : e.message, 'ngm');
      } finally {
        $('invMake').disabled = false;
      }
    });
    $('invList').addEventListener('click', async (e) => {
      const cp = e.target.closest('[data-copy]');
      const st = e.target.closest('[data-stop]');
      if (cp) {
        const text = sendText(cp.dataset.copy);
        try {
          await navigator.clipboard.writeText(text);
          invMsg('送る文をコピーしました', 'okm');
        } catch {
          prompt('この文をコピーして送ってください', text);
        }
      } else if (st) {
        if (!confirm(`招待コード「${st.dataset.stop}」を止めますか？\n止めても、このコードで登録済みの人はそのまま使えます。`)) return;
        try {
          await stopInvite(db, st.dataset.stop);
          invMsg(`「${st.dataset.stop}」を止めました`, 'okm');
          await refresh();
        } catch (err) {
          invMsg(`止められませんでした（${err.code || err.message}）`, 'ngm');
        }
      }
    });
  }

  // 鍵（管理者）
  if (member.role === 'admin' && !spectate) {
    $('acctAdmin').hidden = false;
    $('keyShow').addEventListener('click', async () => {
      const el = $('keyVal');
      if (!el.hidden) {
        el.hidden = true;
        $('keyShow').textContent = '鍵を表示';
        return;
      }
      try {
        const s = await getDoc(keyDoc());
        el.textContent = (s.exists() && s.data().key) || '（登録されていません）';
      } catch (e) {
        el.textContent = `読めませんでした（${e.code || e.message}）`;
      }
      el.hidden = false;
      $('keyShow').textContent = '鍵を隠す';
    });
  }

  // ログアウト：解いている途中の記録を保存してから。勉強ホームからもログアウトする（src/firebase.js の signOutAll）
  $('logout').addEventListener('click', async () => {
    $('logout').disabled = true;
    window.dispatchEvent(new Event('pagehide'));
    await Promise.race([waitForPendingWrites(db), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
    await signOutAll();
  });
}
