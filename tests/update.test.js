import { describe, expect, it } from 'vitest';
import { canReload, safeHash } from '../src/update.js';

describe('新しい版で読み直す区切り', () => {
  it('解いている画面では読み直さない', () => {
    expect(safeHash('#q-2024m1-1')).toBe(false);
    expect(safeHash('#b-2024m1-2')).toBe(false);
    expect(safeHash('#x-2024m1')).toBe(false);
    expect(safeHash('')).toBe(true);
    expect(safeHash('#r')).toBe(true);
    expect(safeHash('#l')).toBe(true);
    expect(safeHash('#a-abc')).toBe(true);
  });
  it('新しい版があり、戻ってきたか30秒さわっていないときだけ', () => {
    const base = { pending: 'v2', hash: '', typing: false, awayMs: 0, idleMs: 0 };
    expect(canReload(base)).toBe(false);
    expect(canReload({ ...base, awayMs: 3000 })).toBe(true);
    expect(canReload({ ...base, idleMs: 30000 })).toBe(true);
    expect(canReload({ ...base, idleMs: 30000, pending: '' })).toBe(false);
    expect(canReload({ ...base, idleMs: 30000, typing: true })).toBe(false);
    expect(canReload({ ...base, awayMs: 9000, hash: '#x-2024m1' })).toBe(false);
  });
});
