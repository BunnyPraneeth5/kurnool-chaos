import { describe, expect, it } from 'vitest';
import { CHEATS, checkCode, normalCode } from '../src/modes/cheats';

describe('Cheats (F.11)', () => {
  it('has the five cheats at the design prices', () => {
    const p = Object.fromEntries(CHEATS.map((c) => [c.id, c.price]));
    expect(p).toEqual({ heads: 30, gravity: 80, health: 100, tomato: 120, forget: 150 });
    expect(new Set(CHEATS.map((c) => c.code)).size).toBe(CHEATS.length);
  });

  it('reads codes loosely: case and spaces do not matter', () => {
    expect(normalCode(' peddha tala ')).toBe('PEDDHATALA');
    const r = checkCode('marchi po', 500, true);
    expect(r.ok && r.cheat.id).toBe('forget');
  });

  it('refuses wrong codes, codes with the host switch off and codes you cannot pay', () => {
    expect(checkCode('NOTACODE', 999, true).ok).toBe(false);
    const off = checkCode('GAALILO', 999, false);
    expect(off.ok).toBe(false);
    expect(!off.ok && off.msg).toMatch(/host/);
    expect(checkCode('MARCHIPO', 149, true).ok).toBe(false);
    expect(checkCode('MARCHIPO', 150, true).ok).toBe(true);
  });
});
