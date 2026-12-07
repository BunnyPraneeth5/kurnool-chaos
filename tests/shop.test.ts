import { describe, expect, it } from 'vitest';
import { START_MONEY, Wallet, moneyName, price } from '../src/economy/wallet';
import { CARRY_MAX, SHOP, cannotBuy, giveItem, rollCount, shopItem } from '../src/economy/shop';
import { startInventory } from '../src/combat/weapons';
import { parseEconomy } from '../src/net/interp';

describe('Wallet (F.5)', () => {
  it('starts with 200, earns, spends, never goes below 0', () => {
    const w = new Wallet();
    expect(w.money).toBe(START_MONEY);
    w.add(30);
    expect(w.money).toBe(230);
    expect(w.spend(500)).toBe(false);
    expect(w.money).toBe(230);
    expect(w.spend(30)).toBe(true);
    expect(w.money).toBe(200);
    expect(w.add(-999)).toBe(-200);
    expect(w.money).toBe(0);
  });

  it('calls the money Kasu/Kasulu or Dabbu/Dabbulu at random, by count', () => {
    expect(moneyName(1, () => 0.1)).toBe('Kasu');
    expect(moneyName(5, () => 0.1)).toBe('Kasulu');
    expect(moneyName(1, () => 0.9)).toBe('Dabbu');
    expect(moneyName(0, () => 0.9)).toBe('Dabbulu');
    expect(price(120, () => 0.1)).toBe('120 Kasulu');
    expect(price(1, () => 0.9)).toBe('1 Dabbu');
  });
});

describe('Shop (F.5)', () => {
  it('has the prices from the design', () => {
    expect(shopItem('tomato')?.price).toBe(15);
    expect(shopItem('bat')?.price).toBe(30);
    expect(shopItem('lathi')?.price).toBe(40);
    expect(shopItem('cracker')?.price).toBe(60);
    expect(shopItem('pistol')?.price).toBe(120);
    expect(shopItem('shotgun')?.price).toBe(220);
    expect(shopItem('bike')?.price).toBe(80);
    expect(shopItem('auto')?.price).toBe(120);
    expect(shopItem('car')?.price).toBe(200);
    expect(shopItem('lorry')?.price).toBe(350);
    expect(shopItem('bus')?.price).toBe(400);
    for (const i of SHOP) expect(i.price).toBeGreaterThan(0);
  });

  it('a kilo of tomatoes is 5 to 10, never exact', () => {
    const t = shopItem('tomato')!;
    expect(rollCount(t, () => 0)).toBe(5);
    expect(rollCount(t, () => 0.999)).toBe(10);
    for (let i = 0; i < 50; i++) {
      const n = rollCount(t);
      expect(n).toBeGreaterThanOrEqual(5);
      expect(n).toBeLessThanOrEqual(10);
    }
  });

  it('says why something cannot be bought', () => {
    const inv = startInventory();
    expect(cannotBuy(shopItem('car')!, 199, inv)).toBe('Dabbul levu ra! Not enough money');
    expect(cannotBuy(shopItem('car')!, 200, inv)).toBeNull();
    expect(cannotBuy(shopItem('bat')!, 500, inv)).toBe('You have one'); // a start weapon
    expect(cannotBuy(shopItem('ammo-shotgun')!, 500, inv)).toMatch(/first/);
    inv.ammo.pistol = CARRY_MAX;
    expect(cannotBuy(shopItem('ammo-pistol')!, 500, inv)).toBe('You cannot carry more');
  });

  it('a delivered parcel adds the weapon and its shots, capped', () => {
    const inv = startInventory();
    expect(giveItem(inv, 'lathi', 0)).toBe('Lathi');
    expect(inv.have).toContain('lathi');
    giveItem(inv, 'tomato', 7);
    expect(inv.ammo.tomato).toBe(7);
    giveItem(inv, 'tomato', 200);
    expect(inv.ammo.tomato).toBe(CARRY_MAX);
  });

  it('the room fields are checked before use', () => {
    expect(parseEconomy({ m: 120, dl: [[1, 10, 20, 0.5], ['x']], rob: ['abc', 3], gv: [['abc', 3, 'lathi', 0]] })).toEqual({
      m: 120,
      dl: [[1, 10, 20, 0.5]],
      rob: ['abc', 3],
      gv: [['abc', 3, 'lathi', 0]],
    });
    expect(parseEconomy({ m: -5, rob: [1, 2], gv: [['a', 1, 'x', 500]] })).toEqual({});
  });
});
