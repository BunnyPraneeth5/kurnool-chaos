import { describe, expect, it } from 'vitest';
import { startInventory } from '../src/combat/weapons';
import { emptyHome, fits, parkIn, parseHome, putAway, takeOut } from '../src/economy/homeSave';
import { START_MONEY } from '../src/economy/wallet';

describe('what your home keeps (A.7b)', () => {
  it('reads back what was written', () => {
    const h = emptyHome();
    h.money = 1234;
    h.cupboard = { have: ['bat', 'rifle'], ammo: { rifle: 60 } };
    h.cars[1] = { type: 'sports', colour: 0xff0000 };
    expect(parseHome(JSON.stringify(h))).toEqual(h);
    expect(emptyHome().money).toBe(START_MONEY);
  });

  it('is not fooled by a broken or strange save', () => {
    expect(parseHome('{oops')).toBeNull();
    expect(parseHome('null')).toBeNull();
    expect(parseHome('{"money":"lots"}')).toBeNull();
    const h = parseHome('{"money":50,"cupboard":{"have":["fists","rifle","laser"],"ammo":{"rifle":5000}},"cars":[{"type":"bus","colour":1},{"type":"ufo","colour":1},{"type":"car","colour":3},{"type":"car","colour":3}]}');
    expect(h).toEqual({ money: 50, cupboard: { have: ['rifle'], ammo: { rifle: 99 } }, cars: [null, null, { type: 'car', colour: 3 }] });
  });

  it('weapons and their ammo move in and out of the cupboard', () => {
    const inv = startInventory(), cup = emptyHome().cupboard;
    inv.current = 'pistol';
    expect(putAway(inv, cup, 'fists')).toBe(false);
    expect(putAway(inv, cup, 'pistol')).toBe(true);
    expect(inv.have).not.toContain('pistol');
    expect(inv.current).toBe('fists');
    expect(cup).toEqual({ have: ['pistol'], ammo: { pistol: 36 } });
    // A second pistol: only its ammo comes along, never more than you can carry.
    inv.have.push('pistol');
    inv.ammo.pistol = 80;
    expect(takeOut(inv, cup, 'pistol')).toBe(true);
    expect(inv.ammo.pistol).toBe(99);
    expect(cup.ammo.pistol).toBe(17);
    expect(takeOut(inv, cup, 'pistol')).toBe(false);
    expect(takeOut(inv, cup, 'rifle')).toBe(false);
    expect(putAway(inv, cup, 'bat')).toBe(true);
    expect(takeOut(inv, cup, 'bat')).toBe(true);
    expect(inv.have.filter((id) => id === 'bat')).toHaveLength(1);
  });

  it('three vehicles, and one that is out keeps its place while there is room', () => {
    const bays: (string | null)[] = [null, null, null];
    expect(parkIn(bays, 0, 'car')).toBeNull();
    expect(parkIn(bays, 0, 'auto')).toBeNull(); // the car is out: it gets the next bay
    expect(bays).toEqual(['auto', 'car', null]);
    expect(parkIn(bays, 2, 'auto')).toBeNull(); // the same one in another bay
    expect(bays).toEqual([null, 'car', 'auto']);
    parkIn(bays, 0, 'bike');
    expect(parkIn(bays, 1, 'suv')).toBe('car'); // full: the one that was there goes
    expect(bays).toEqual(['bike', 'suv', 'auto']);
    expect([fits('car'), fits('suv'), fits('bus'), fits('lorry')]).toEqual([true, true, false, false]);
  });
});
