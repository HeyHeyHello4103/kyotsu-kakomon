// 新しい版を公開したら、開いたままのページも区切りのよいところで読み直す（本人の希望・2026-12-12）。
//
// 公開のたびにビルドが version.json（{ id }）を書き、同じ id を本体に埋め込む（vite.config.js の __BUILD_ID__）。
// 2分ごとと、画面に戻ったときに version.json を読み、違っていたら「読み直し待ち」にする。
// 読み直すのは次の区切りだけ（解きかけの解答を消さないため）：
//   ・問題を解いている画面（#q- 問・#b- 大問・#x- 時間を測る演習）ではないこと
//   ・文字を打っている途中ではないこと
//   ・ほかのアプリ・タブから3秒以上たって戻ってきたとき、または30秒以上さわっていないとき
//     （画面を離れたときに本体が記録を保存し終えている。保存先は端末にも記録を残すので、読み直しても消えない）
//   ・保存先への書き込みが終わるのを最大5秒待ってから
// 同じ版への読み直しは1回だけ（キャッシュで古いページが返っても繰り返さない）。

export const CHECK_MS = 2 * 60 * 1000;
export const AWAY_MS = 3000;
export const IDLE_MS = 30000;

/** 解いている途中の画面なら false */
export function safeHash(hash) {
  const h = String(hash || '').replace(/^#/, '');
  return !/^(q|b|x)-/.test(h);
}

/** いま読み直してよいか */
export function canReload({ pending, hash, typing, awayMs, idleMs }) {
  if (!pending || typing || !safeHash(hash)) return false;
  return awayMs >= AWAY_MS || idleMs >= IDLE_MS;
}

function typingNow() {
  const el = document.activeElement;
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  return tag === 'textarea' || (tag === 'input' && !/^(button|checkbox|radio|submit|reset)$/i.test(el.type || '')) || el.isContentEditable;
}

/**
 * 見張りを始める。current はこの本体の版、settle は書き込みが終わるのを待つ Promise を返す関数。
 * 開発用（版が dev）では何もしない。
 */
export function watchUpdates({ current, settle, url = './version.json' }) {
  if (!current || /^dev/.test(current)) return;
  let pending = '';
  let busy = false;
  let lastInput = Date.now();
  let hiddenAt = 0;
  let awayMs = 0;
  const triedKey = 'kk-upd-tried';

  const tried = () => {
    try {
      return sessionStorage.getItem(triedKey) || '';
    } catch {
      return '';
    }
  };

  async function check() {
    if (busy) return;
    busy = true;
    try {
      const r = await fetch(url + '?t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const v = await r.json();
        if (v && typeof v.id === 'string' && v.id && v.id !== current && v.id !== tried()) pending = v.id;
      }
    } catch {
      // 読めなければ（電波がないなど）次の機会に
    } finally {
      busy = false;
    }
    maybeReload();
  }

  let reloading = false;
  async function maybeReload() {
    if (reloading) return;
    const ok = canReload({
      pending,
      hash: location.hash,
      typing: typingNow(),
      awayMs,
      idleMs: Date.now() - lastInput,
    });
    if (!ok) return;
    reloading = true;
    try {
      await Promise.race([Promise.resolve(settle && settle()).catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
    } catch {
      // 待てなくても、保存先は端末に記録を残しているので読み直す
    }
    // 待っている間に解きはじめた・打ちはじめたらやめる
    if (!safeHash(location.hash) || typingNow()) {
      reloading = false;
      return;
    }
    try {
      sessionStorage.setItem(triedKey, pending);
    } catch {
      // 残せなくても読み直す
    }
    location.reload();
  }

  const touch = () => {
    lastInput = Date.now();
    awayMs = 0;
  };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((t) => window.addEventListener(t, touch, { passive: true, capture: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenAt = Date.now();
      return;
    }
    awayMs = hiddenAt ? Date.now() - hiddenAt : 0;
    hiddenAt = 0;
    void check();
  });
  setInterval(() => {
    if (!document.hidden) void check();
  }, CHECK_MS);
  // 読み直し待ちのまま区切りを待つ（30秒さわらない、など）
  setInterval(() => {
    if (pending && !document.hidden) void maybeReload();
  }, 10000);
}
