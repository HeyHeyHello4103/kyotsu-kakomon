// 記録が保存先から届くまでの見張り（2026-12-28 利用者の声「急に全部消えた」）。
// 届く前の空の表から問題を開いて解くと、その問の前の記録を空の記録で上書きしてしまう。src/app.js の recWait の決まりを固定する
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/app.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const body = (name) => {
  const i = app.indexOf('  function ' + name + '(');
  return app.slice(i, app.indexOf('\n  }', i));
};

describe('記録が届くまで', () => {
  it.each(['openQ', 'openB', 'startTimed', 'openAttempt'])('%s は記録が届くまで開かない', (f) => {
    expect(body(f)).toContain('recWait()');
  });

  it('通しは途中の記録（dr）が届いてから始める', () => {
    expect(body('startTimed')).toContain('drWait()');
  });

  it('はじめに届いた端末の写しが空なら、記録として使わずに保存先を待つ', () => {
    expect(app).toContain('if (firstQ && fc && !snap.docs.length) return;');
  });

  it('届かないまま問題を開く仕組み（8秒で開く）を戻さない', () => {
    expect(app).not.toContain('setTimeout(firstRoute, 8000)');
  });

  it('読み込みに失敗しても、届く前なら「このブラウザに保存」に切り替えない', () => {
    expect(app).toContain('function(){ if (!S.qIn) return recFail(); S.mode = "local";');
  });

  it('届くまでは一覧・復習・記録を出さず、知らせの場所がある', () => {
    expect(css).toContain('#app.recwait #v-t,#app.recwait #v-r,#app.recwait #v-l');
    expect(html).toContain('id="recLoad"');
  });

  it('端末だけの記録を保存先へ移すのは、保存先で確かめた一覧が届いてから', () => {
    expect(body('connect')).toContain('if (fc) return;\n        MOVED[col] = true;');
  });
});
