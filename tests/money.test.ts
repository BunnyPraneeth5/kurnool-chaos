import { describe, expect, it } from 'vitest';
import { Health } from '../src/combat/health';
import { loseCurrent, startInventory } from '../src/combat/weapons';
import { LOSS, OfficerTally, POLICE, StarPay, arrestBill, knockOutBill, stuntMoney, toPay } from '../src/economy/rules';
import { Wallet } from '../src/economy/wallet';
import { ChaosPoints } from '../src/modes/chaosPoints';
import { FreeRoam, parseFreeRoam } from '../src/modes/freeRoam';

describe('Money rules (F.3)', () => {
  it('points and money are apart: losing points costs no money', () => {
    const c = new ChaosPoints();
    const w = new Wallet();
    c.onPoints = (_d, _l, m) => void w.add(m);
    c.add(100, 'Smash');
    expect(w.money).toBe(200);
    c.add(15, 'Crash', 10);
    expect(w.money).toBe(210);
    c.busted();
    c.knockedOut();
    expect(w.money).toBe(210);
  });

  it('stunts pay 5 to 20', () => {
    expect([stuntMoney(-1), stuntMoney(0), stuntMoney(1), stuntMoney(9)]).toEqual([5, 5, 20, 20]);
  });

  it('pays 20 for each full minute with stars; losing them starts again', () => {
    const s = new StarPay();
    expect(s.tick(59, 2)).toBe(0);
    expect(s.tick(1, 1)).toBe(20);
    expect(s.tick(50, 1)).toBe(0);
    s.tick(1, 0);
    expect(s.tick(50, 1)).toBe(0);
  });

  it('bills: arrest 100, police 100 to 150, a friend 50, an accident 20', () => {
    expect(arrestBill(3, 2).due).toBe(100);
    expect(knockOutBill(POLICE).due).toBe(100);
    expect(knockOutBill(POLICE, 1, 1).due).toBe(135);
    const top = knockOutBill(POLICE, 4, 4);
    expect(top.due).toBe(150);
    expect(top.lines.reduce((s, l) => s + l[1], 0)).toBe(150);
    expect(knockOutBill('ann').due).toBe(50);
    expect(knockOutBill(null).due).toBe(20);
  });

  it('never takes more than 200, or more than you have', () => {
    expect(toPay(900, 5000)).toBe(LOSS.max);
    expect(toPay(100, 30)).toBe(30);
    expect(toPay(100, 0)).toBe(0);
  });

  it('counts each officer once, as hurt or knocked out', () => {
    const t = new OfficerTally();
    expect(t.add(1, false)).toBe(true);
    expect(t.add(1, true)).toBe(false);
    t.add(1, false);
    t.add(2, false);
    expect([t.hurt, t.out]).toEqual([1, 1]);
  });

  it('the last to hurt you within 10 s gets the knock-down', () => {
    const who = (hits: [string, number][], at: number): string | null => {
      const f = new FreeRoam();
      for (const [id, t] of hits) f.hurtBy(id, t);
      let by: string | null = 'unset';
      f.knockedOut(at, (b) => ((by = b), 0));
      return by;
    };
    expect(who([['ann', 0], ['raj', 3000]], 9000)).toBe('raj');
    expect(who([['ann', 0], [POLICE, 3000]], 9000)).toBe(POLICE);
    expect(who([['ann', 0]], 9999)).toBe('ann');
    expect(who([['ann', 0]], 10_000)).toBe(null);
  });

  it('a knock-down moves what the victim really paid, never more than 50', () => {
    const ann = new FreeRoam();
    ann.myId = 'ann';
    const bob = new FreeRoam();
    bob.myId = 'bob';
    let got = -1;
    ann.onKo = (_v, m) => (got = m);
    bob.hurtBy('ann', 0);
    bob.knockedOut(100, () => 30);
    ann.receive('bob', parseFreeRoam(JSON.parse(JSON.stringify(bob.pack()))));
    expect(got).toBe(30);
    expect(parseFreeRoam({ ko: ['ann', 1, 50] }).ko).toEqual(['ann', 1, 50]);
    for (const bad of [9999, -5, 'x', null, undefined]) expect(parseFreeRoam({ ko: ['ann', 1, bad] }).ko?.[2] ?? 0).toBe(0);
  });

  it('after a respawn nothing hurts for 5 s, until you attack', () => {
    const h = new Health();
    h.safe = 5;
    h.update(4.9);
    h.damage(50);
    expect(h.hp).toBe(100);
    h.endSafe();
    h.damage(50);
    expect(h.hp).toBe(50);
  });

  it('a knock-out takes the weapon in your hand, never the fists', () => {
    const inv = startInventory();
    inv.current = 'fists';
    expect(loseCurrent(inv)).toBe(null);
    inv.have.push('pistol');
    inv.current = 'pistol';
    expect(loseCurrent(inv)).toBe('pistol');
    expect(inv.have).not.toContain('pistol');
    expect(inv.current).toBe('fists');
  });
});
