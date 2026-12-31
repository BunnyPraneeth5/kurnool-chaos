import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld, type VehicleHit } from '../src/map/collision';
import { BAYS, BAY_B, DOOR } from '../src/map/villaHome';
import { HOMES, ROUND } from '../src/map/villaInteriors';
import { HOUSE_NAMES } from '../src/map/villaHouses';
import { LOTS, homeBays, homeSpot, lotPoint, villaAt, villaPlan } from '../src/map/villas';
import type { MapData, Pt } from '../src/map/types';

// The homes in the villas (task A.7b, all six since 2027-01-01), on the real map: every room can be
// reached on foot, nothing in there can be walked through, and cars can get into every garage.
let map: MapData, world: CollisionWorld;
/** Doors between the rooms: the way to the bed, and the way to the cupboard. */
const DOORS = HOMES.map((h) => (h === HOMES[4] ? [-6, 1.6] : [-5.4, 2.6]));
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
}, 60000);

describe.each(HOUSE_NAMES.map((name, i) => [name, i] as const))('%s', (_, lot) => {
const h = HOMES[lot], [bedDoor, cupDoor] = DOORS[lot];
const at = (a: number, b: number): Pt => villaAt(map, ...lotPoint(LOTS[lot], a, b));
let floor: number;
beforeAll(() => {
  floor = homeSpot(map, 'bed', lot).y;
});

/** Walk through lot points in 5 cm steps the way the player does: the height at the end. */
function walk(path: Pt[], from: number): number {
  let y = from;
  for (let i = 1; i < path.length; i++) {
    const [a0, b0] = path[i - 1], [a1, b1] = path[i], n = Math.ceil(Math.hypot(a1 - a0, b1 - b0) / 0.05);
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n, b = b0 + ((b1 - b0) * k) / n, [x, z] = at(a, b);
      const s = world.heightAt(x, z, y, true);
      if (s > y + 0.75) throw new Error(`a jump up of ${(s - y).toFixed(2)} at ${a.toFixed(1)}, ${b.toFixed(1)}`);
      y = s;
      if (world.collide(x, z, 0.5, y + 0.3).hit) throw new Error(`stopped at ${a.toFixed(1)}, ${b.toFixed(1)}`);
    }
  }
  return y;
}

  it('you can walk from the garden through the hall to the bed and the cupboard', () => {
    const [x, z] = at(-1.6, 24);
    expect(walk([[DOOR, 24], [DOOR, 2.6]], world.heightAt(x, z))).toBeCloseTo(floor, 1);
    const { bed, cupboard: cup } = h.spots;
    expect(walk([[DOOR, 2.6], [bedDoor, 1.1], [bedDoor, -1.3], [bed.a + 0.9, bed.b]], floor)).toBeCloseTo(floor, 1);
    expect(walk([[DOOR, 2.6], [DOOR, 1], [cupDoor, 1], [cupDoor, -1.3], [cup.a, cup.b]], floor)).toBeCloseTo(floor, 1);
  });

  it('is closed all round but for the front door', () => {
    const shut = (p: Pt, q: Pt): boolean => {
      for (let k = 0; k <= 20; k++) if (world.collide(...at(p[0] + ((q[0] - p[0]) * k) / 20, p[1] + ((q[1] - p[1]) * k) / 20), 0.4, floor + 0.3).hit) return true;
      return false;
    };
    if (lot === 4) {
      for (let d = 0; d < 360; d += 3) {
        const t = (d * Math.PI) / 180, a = ROUND.a + Math.sin(t) * 7.6, open = Math.cos(t) > 0 && Math.abs(a - DOOR) < 1;
        const p: Pt = [a, ROUND.b + Math.cos(t) * 7.6], q: Pt = [ROUND.a + Math.sin(t) * 9.4, ROUND.b + Math.cos(t) * 9.4];
        if (!open) expect(shut(p, q), `at ${d} degrees`).toBe(true);
      }
      return;
    }
    const [a0, a1, b0, b1] = h.body;
    for (let a = a0 + 0.5; a < a1 - 0.3; a += 0.5) {
      expect(shut([a, b1 - 1], [a, b1 + 1]), `front ${a}`).toBe(Math.abs(a - DOOR) > 0.7);
      expect(shut([a, b0 + 1], [a, b0 - 1]), `back ${a}`).toBe(true);
    }
    for (let b = b0 + 0.5; b < b1; b += 0.5) {
      expect(shut([a0 + 1, b], [a0 - 1, b]), `left ${b}`).toBe(true);
      expect(shut([a1 - 1, b], [a1 + 1, b]), `right ${b}`).toBe(true);
    }
  });

  it('nothing inside at body height lets you walk through it', () => {
    const through: string[] = [];
    for (const p of villaPlan(map).inner) {
      if (Math.abs(p.u - LOTS[lot].u) > 24 || p.v * LOTS[lot].side < 0) continue;
      const [x, z] = villaAt(map, p.u, p.v), y = world.heightAt(x, z, p.y0 + 0.3, true);
      if (p.fine || p.mat === 'lamp' || p.shape === 'ball' || p.shape === 'arch' || Math.min(p.wu, p.wv) < 0.3 || p.y1 < y + 0.75 || p.y0 > y + 1.2) continue;
      if (!world.collide(x, z, 0.5, y + 0.3).hit) through.push(`${p.shape} at ${p.u.toFixed(1)}, ${p.v.toFixed(1)} from ${(p.y0 - floor).toFixed(1)} to ${(p.y1 - floor).toFixed(1)}`);
    }
    expect(through).toEqual([]);
  });

  it('the camera knows its ceiling, and none in the garden', () => {
    for (const [a, b] of [[0, 3], [-6, -3], [3, -3]]) expect(world.ceilingAt(...at(a, b), floor)).toBeCloseTo(floor + h.ceiling);
    expect(world.ceilingAt(...at(-1.6, 14), floor)).toBeNull();
    expect(world.closeWalls(...at(0, 0))).toBe(true);
    expect(world.closeWalls(...at(-1.6, 24))).toBe(false);
  });

  it('a car gets from the drive into each bay, past the one under the porch', () => {
    const slow: VehicleHit = { speed: 4, heavy: false };
    homeBays(map, lot).forEach((bay, i) => {
      expect(Math.hypot(bay.x - at(BAYS[i], BAY_B)[0], bay.z - at(BAYS[i], BAY_B)[1])).toBeLessThan(0.01);
      const path: Pt[] = [[7, 46], [7, 24], [10, 16.5], [BAYS[i], 9], [BAYS[i], BAY_B]];
      let [x, z] = at(...path[0]), y = world.heightAt(x, z);
      for (let k = 1; k < path.length; k++) for (let t = 0; t <= 1; t += 0.02) {
        const a = path[k - 1][0] + (path[k][0] - path[k - 1][0]) * t, b = path[k - 1][1] + (path[k][1] - path[k - 1][1]) * t;
        [x, z] = at(a, b);
        const h = world.heightAt(x, z, y);
        expect(Math.abs(h - y)).toBeLessThan(0.3);
        y = h;
        expect(world.collide(x, z, 1.15, y + 0.5, slow).hit, `bay ${i} at ${a.toFixed(1)}, ${b.toFixed(1)}`).toBe(false);
      }
    });
    expect(h.porchB).toBeLessThan(13.5);
  });
});
