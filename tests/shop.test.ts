import { describe, expect, it } from 'vitest';
import { START_MONEY, Wallet, moneyName, price } from '../src/economy/wallet';
import { BAG_KINDS, CARRY_MAX, SHOP, TIP, bagMost, bagTotal, cannotBuy, cannotOrder, giveItem, offerAt, packBag, priceFor, rollCount, runningLow, shopItem } from '../src/economy/shop';
import { PICTURES } from '../src/ui/shopPictures';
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

describe('Chitikelo bag (A.15d)', () => {
  const inv = startInventory();

  it('has a picture of everything it sells', () => {
    for (const i of SHOP) expect(PICTURES).toContain(i.id);
    expect(PICTURES.length % 6).toBe(0);
  });

  it('halves one price, for four minutes, never the same twice in a row', () => {
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) {
      const a = offerAt(k * 240_000);
      expect(a.left).toBe(240);
      expect(offerAt(k * 240_000 + 239_000)).toEqual({ id: a.id, left: 1 });
      expect(offerAt((k + 1) * 240_000).id).not.toBe(a.id);
      expect(shopItem(a.id)!.kind).not.toBe('vehicle');
      seen.add(a.id);
    }
    expect(seen.size).toBeGreaterThan(10);
    expect(priceFor(shopItem('tomato')!, inv, 'tomato')).toBe(8);
    expect(priceFor(shopItem('tomato')!, inv, 'coconut')).toBe(15);
  });

  it('adds everything up, with the offer and the tip', () => {
    const bag = new Map([['balloon', 2], ['coconut', 1], ['ragi', 1]]);
    expect(bagTotal(bag, inv, '')).toBe(95);
    expect(bagTotal(bag, inv, 'coconut')).toBe(80);
    expect(bagTotal(bag, inv, '', true)).toBe(95 + TIP);
    expect(cannotOrder(bag, 95, inv, '')).toBeNull();
    expect(cannotOrder(bag, 95, inv, '', true)).toMatch(/money/);
  });

  it('says why a bag cannot go out', () => {
    expect(cannotOrder(new Map(), 500, inv, '')).toMatch(/empty/);
    expect(cannotOrder(new Map([['bat', 1]]), 500, inv, '')).toMatch(/You have one/);
    expect(cannotOrder(new Map([['ammo-rifle', 1]]), 500, inv, '')).toMatch(/first/);
    expect(cannotOrder(new Map([['ammo-rifle', 1], ['rifle', 1]]), 500, inv, '')).toBeNull();
    expect(cannotOrder(new Map([['ragi', 2]]), 500, inv, '')).toMatch(/that many/);
    expect(bagMost(shopItem('car')!, inv)).toBe(0);
    expect(bagMost(shopItem('tomato')!, inv)).toBe(9);
  });

  it('packs a gun and its bullets as one thing', () => {
    expect(packBag(new Map([['rifle', 1], ['ammo-rifle', 1], ['pulusu', 1]]))).toEqual([
      { weapon: 'rifle', food: undefined, count: CARRY_MAX, label: 'Rifle + 60' },
      { weapon: undefined, food: 'pulusu', count: 0, label: 'Natukodi pulusu' },
    ]);
  });

  it('offers what you need most', () => {
    const me = startInventory();
    expect(runningLow(me, 100)).toBeNull();
    me.ammo.pistol = 3;
    expect(runningLow(me, 100)).toMatchObject({ item: { id: 'ammo-pistol' }, left: 3 });
    expect(runningLow(me, 20)).toMatchObject({ item: { id: 'ragi' } });
  });

  it('three full bags fit in one room message', () => {
    const gv = Array.from({ length: 3 * BAG_KINDS + 5 }, (_, i) => ['abc', i, 'lathi', 0]);
    expect(parseEconomy({ gv }).gv).toHaveLength(3 * BAG_KINDS);
  });
});
