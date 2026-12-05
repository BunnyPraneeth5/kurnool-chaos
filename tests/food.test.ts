import { describe, expect, it } from 'vitest';
import { BOOST_S, Food } from '../src/combat/food';
import { PICKUP_WEAPONS, WEAPONS, WEAPON_IDS, refill, startInventory } from '../src/combat/weapons';
import { THROWN_IDS } from '../src/net/worldWire';
import { SHOP, priceFor, shopItem } from '../src/economy/shop';

describe('Food (F.6)', () => {
  it('ragi sangati heals fully, slowly', () => {
    const f = new Food();
    f.eat('ragi', 100);
    let hp = 20;
    let first = 0;
    for (let i = 0; i < 60 * 10; i++) {
      const add = f.update(1 / 60, hp, 100);
      if (i === 0) first = add;
      hp += add;
    }
    expect(first).toBeLessThan(1); // slow, not at once
    expect(hp).toBeCloseTo(100);
    expect(f.heal).toBe(0);
  });

  it('natukodi pulusu boosts for a while, then wears off', () => {
    const f = new Food();
    f.eat('pulusu', 100);
    expect(f.speedMul).toBeGreaterThan(1);
    expect(f.damageMul).toBeGreaterThan(1);
    f.update(BOOST_S + 0.1, 100, 100);
    expect(f.boosted).toBe(false);
    expect(f.speedMul).toBe(1);
  });
});

describe('F.6 weapons', () => {
  it('has all the new weapons, each with a price in the shop', () => {
    for (const id of ['slipper', 'coconut', 'grease', 'karam', 'grenade', 'rifle', 'rocket'] as const) {
      expect(WEAPON_IDS).toContain(id);
      expect(SHOP.some((i) => i.weapon === id && i.kind === 'weapon')).toBe(true);
    }
    expect(shopItem('ragi')?.price).toBe(25);
    expect(shopItem('pulusu')?.price).toBe(60);
    expect(shopItem('grenade')?.price).toBe(150);
    expect(shopItem('rifle')?.price).toBe(350);
    expect(shopItem('rocket')?.price).toBe(600);
  });

  it('shop-only weapons never come from crates or free refills', () => {
    for (const id of PICKUP_WEAPONS) expect(WEAPONS[id].shopOnly).toBeFalsy();
    const inv = startInventory();
    inv.have.push('rocket');
    inv.ammo.rocket = 0;
    refill(inv);
    expect(inv.ammo.rocket).toBe(0);
  });

  it('every throwable and the rocket fly on friends’ screens too', () => {
    for (const id of WEAPON_IDS) {
      const w = WEAPONS[id];
      if (w.kind === 'throw' || w.rocket) expect(THROWN_IDS as readonly string[]).toContain(id);
    }
  });

  it('a thrown slipper comes back free', () => {
    const inv = startInventory();
    const s = shopItem('slipper')!;
    expect(priceFor(s, inv)).toBe(10);
    inv.have.push('slipper');
    inv.ammo.slipper = 0;
    expect(priceFor(s, inv)).toBe(0);
  });
});
