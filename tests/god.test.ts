import { describe, expect, it, vi } from 'vitest';
import { Health } from '../src/combat/health';
import { WEAPONS, WEAPON_IDS, startInventory } from '../src/combat/weapons';
import { Wallet } from '../src/economy/wallet';
import { CHEATS } from '../src/modes/cheats';
import { codeHash } from '../src/modes/codeHash';
import { God } from '../src/modes/god';
import type { Game } from '../src/game';

// The owner's cheat, with a code made up for this test (the real one is nowhere in the project).
const CODE = 'TESTCODE12';
const make = () => {
  const game = {
    car: null as unknown,
    locked: false,
    player: { x: 0, z: 0, a: 1, setWeapon: vi.fn() },
    combat: { inv: startInventory(), health: new Health(), fight: null as unknown, down: false, officers: { clear: vi.fn() } },
    econ: { wallet: new Wallet() },
    life: { forget: vi.fn() },
    minimap: { full: { onTap: null as ((x: number, z: number) => boolean) | null } },
    world: { collide: vi.fn(() => ({ hit: false })), heightAt: () => 0 },
    roads: { nearest: vi.fn(() => ({ x: 7, z: 8, heading: 2 })) },
    teleport: vi.fn(),
    spawnBought: vi.fn(() => ({})),
  };
  return { game, god: new God(game as unknown as Game, codeHash(CODE)) };
};

describe('the owner\'s cheat', () => {
  it('knows its code, however it is typed, and nothing else', () => {
    const { god } = make();
    expect(god.knows(' testcode-12 ')).toBe(true);
    for (const t of ['', 'TESTCODE', 'TESTCODE13', codeHash(CODE), ...CHEATS.map((c) => c.code)]) expect(god.knows(t)).toBe(false);
  });

  it('on: nothing hurts, all weapons, ammo and money do not run out; off: all as before', () => {
    const { game, god } = make(), { inv, health } = game.combat, w = game.econ.wallet, before = structuredClone(inv);
    god.toggle();
    expect(health.damage(500)).toBe(false);
    expect(health.hp).toBe(100);
    expect(inv.have).toEqual([...WEAPON_IDS]);
    inv.ammo.rocket = 0;
    god.update();
    expect(inv.ammo.rocket).toBeGreaterThanOrEqual(WEAPONS.rocket.ammo!);
    const rich = w.money;
    expect(w.spend(5000)).toBe(true);
    expect(w.money).toBe(rich);
    expect(w.own).toBe(200); // what friends see and the home saves
    god.toggle();
    expect(inv).toEqual(before);
    expect(w.money).toBe(200);
    expect(health.damage(500)).toBe(true);
    expect(game.minimap.full.onTap).toBeNull();
  });

  it('rests in a fight: no protection, no ammo, no teleport', () => {
    const { game, god } = make();
    god.toggle();
    game.combat.fight = {};
    game.combat.inv.ammo = { pistol: 3 };
    god.update();
    expect(game.combat.inv.ammo).toEqual({ pistol: 3 });
    expect(game.minimap.full.onTap!(5, 5)).toBe(false);
    expect(god.call('car')).toBe(false);
    expect(game.combat.health.damage(500)).toBe(true);
  });

  it('a tap goes there; onto the road if a building is in the way', () => {
    const { game, god } = make();
    god.toggle();
    expect(game.minimap.full.onTap!(50, 60)).toBe(true);
    expect(game.teleport).toHaveBeenLastCalledWith(50, 60, 1);
    game.world.collide.mockReturnValue({ hit: true });
    game.minimap.full.onTap!(50, 60);
    expect(game.teleport).toHaveBeenLastCalledWith(7, 8, 2);
  });

  it('remembers it was used, for a race', () => {
    const { god } = make();
    god.toggle();
    god.toggle();
    expect(god.used).toBe(true);
    god.used = false;
    god.update();
    expect(god.used).toBe(false);
    god.toggle();
    god.used = false;
    god.update();
    expect(god.used).toBe(true);
  });
});
