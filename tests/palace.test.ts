import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld, type VehicleHit } from '../src/map/collision';
import { groundY } from '../src/map/terrain';
import { pointInRing } from '../src/util/rng';
import {
  A0, A2, A3, B0, B1, B2, B3, B4, BACK_GATE, BALCONY, DRIVE_END, F0, F1, GATE_HALF, HALF_A, HALF_B, STAIR,
  inPalace, palaceAt, palaceDecks, palaceFloors, palacePlan, palacePlanAt, palaceRooms, palaceWalls, yardY,
} from '../src/map/palace';
import type { MapData, Pt } from '../src/map/types';

// The boss's palace (task A.7a) on the real map: it stands on free land, you can walk the whole way
// from the road to the balcony, and nothing solid can be walked through.
let map: MapData, world: CollisionWorld, yard: number;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  yard = yardY(map);
}, 60000);

/** Walk through plan points in 5 cm steps the way the player does (radius 0.5, stepping up): the height at the end. */
function walk(path: Pt[], from: number): number {
  let y = from;
  for (let i = 1; i < path.length; i++) {
    const [a0, b0] = path[i - 1], [a1, b1] = path[i], n = Math.ceil(Math.hypot(a1 - a0, b1 - b0) / 0.05);
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n, b = b0 + ((b1 - b0) * k) / n, [x, z] = palaceAt(map, a, b);
      const s = world.heightAt(x, z, y, true);
      if (s > y + 0.75) throw new Error(`a jump up of ${(s - y).toFixed(2)} at ${a.toFixed(1)}, ${b.toFixed(1)}`);
      y = s;
      if (world.collide(x, z, 0.5, y + 0.3).hit) throw new Error(`stopped at ${a.toFixed(1)}, ${b.toFixed(1)}, ${(y - yard).toFixed(1)} up`);
    }
  }
  return y;
}
const roadY = (): number => groundY(...palaceAt(map, 0, DRIVE_END + 0.5));

describe("the boss's palace", () => {
  it('stands clear of every road, building, tree and river', () => {
    const inside = (p: Pt): boolean => inPalace(map, ...p);
    for (const r of map.roads) for (const p of r.pts) expect(inside(p)).toBe(false);
    for (const b of map.buildings) for (const p of b.pts) if (inside(p)) throw new Error(`building at ${p}`);
    for (let a = -HALF_A; a <= HALF_A; a += 2) for (let b = -HALF_B; b <= HALF_B; b += 2) {
      const [x, z] = palaceAt(map, a, b);
      for (const w of map.water) if (pointInRing(x, z, w.pts) && !(w.holes ?? []).some((h) => pointInRing(x, z, h))) throw new Error(`water at ${a}, ${b}`);
      expect(groundY(x, z)).toBeLessThan(yard);
    }
    const back = palacePlanAt(map, ...palaceAt(map, 3, 7));
    expect(back[0]).toBeCloseTo(3);
    expect(back[1]).toBeCloseTo(7);
  });

  it('you can walk from the road through the gate, both halls and the courtyard', () => {
    expect(walk([[0, DRIVE_END + 2], [0, 8]], roadY())).toBeCloseTo(yard + F0, 1);
    expect(walk([[0, 8], [0, -3], [3, -4], [3, -10], [0, -11], [0, -14], [2, -15.2]], yard + F0)).toBeCloseTo(yard + F0, 1);
    expect(walk([[4, -7], [8.4, -7], [10, -8.5], [10, -14]], yard + F0)).toBeCloseTo(yard + F0, 1);
    expect(walk([[-4, -7], [-9.5, -7], [-10.5, -4], [-11.5, -3], [-11.5, 1]], yard + F0)).toBeCloseTo(yard + F0, 1);
  });

  it('you can go in quietly by the back gate and the back door', () => {
    const { b, end } = BACK_GATE;
    expect(walk([[-end - 0.4, b], [-19, b], [-19, -20.7], [-6.4, -20.7], [-6.4, -17.5], [-5, -14.5]], groundY(...palaceAt(map, -end - 0.4, b)))).toBeCloseTo(yard + F0, 1);
  });

  it('the stairs lead up to every room, the balcony and the terrace', () => {
    const up = yard + F1, a = (STAIR.a + A3) / 2;
    expect(walk([[a, 0.5], [a, -10.8], [11.5, -10.8]], yard + F0)).toBeCloseTo(up, 1);
    expect(walk([[11.5, -10.8], [10.5, -8], [10, 0], [11, 1.5], [6.8, 1.5], [6.6, 2.8], [1.2, 2.8], [0, 6.5]], up)).toBeCloseTo(up, 1); // the balcony
    expect(walk([[1, 2.8], [-3.2, 2.8], [-3.2, 3.8], [-6.4, 3.8], [-6.4, 2.9]], up)).toBeCloseTo(up, 1);
    expect(walk([[1, 2.8], [0, -0.95], [-8, -0.95], [-8, 1.5], [-11.5, 1.2], [-11.5, -9], [-11.5, -13.2], [10, -13.2], [10, -10]], up)).toBeCloseTo(up, 1); // all the way round
  });

  it('is closed everywhere but the two gates', () => {
    const shut = (p: Pt, q: Pt): boolean => {
      for (let k = 0; k <= 20; k++) {
        const [x, z] = palaceAt(map, p[0] + ((q[0] - p[0]) * k) / 20, p[1] + ((q[1] - p[1]) * k) / 20);
        for (const y of [groundY(x, z), yard]) if (world.collide(x, z, 0.4, y + 0.3).hit) return true;
      }
      return false;
    };
    for (let a = -HALF_A + 1; a < HALF_A; a += 0.5) {
      expect(shut([a, HALF_B - 2.5], [a, HALF_B + 2.5]), `front ${a}`).toBe(Math.abs(a) > GATE_HALF - 0.7);
      expect(shut([a, -HALF_B + 1], [a, -HALF_B - 1]), `back ${a}`).toBe(true);
    }
    for (let b = -HALF_B + 1; b < HALF_B; b += 0.5) {
      expect(shut([HALF_A - 1, b], [HALF_A + 1, b]), `side ${b}`).toBe(true);
      if (Math.abs(b - BACK_GATE.b) > BACK_GATE.half) expect(shut([-HALF_A + 1, b], [-HALF_A - 1, b]), `side ${b}`).toBe(true);
    }
  });

  it('a lorry drives up the ramp into the yard but not into the house', () => {
    const slow: VehicleHit = { speed: 5, heavy: true };
    let y = roadY();
    for (let b = DRIVE_END + 1; b > 13.5; b -= 0.1) {
      const [x, z] = palaceAt(map, 0, b);
      const s = world.heightAt(x, z, y);
      expect(Math.abs(s - y), `step at ${b.toFixed(1)}`).toBeLessThan(0.25);
      y = s;
      expect(world.collide(x, z, 1.5, y + 0.5, slow).hit, `stopped at ${b.toFixed(1)}`).toBe(false);
    }
    expect(y).toBeCloseTo(yard, 1);
    expect(world.collide(...palaceAt(map, 0, B4), 1.5, y + 0.5, slow).hit).toBe(true);
  });

  /** Come at a point from 8 sides, stepping up on floors: true if every side is stopped. */
  const shut = (x: number, z: number, from: number, floor: number): boolean => {
    for (let k = 0; k < 8; k++) {
      const s = Math.sin((k * Math.PI) / 4), c = Math.cos((k * Math.PI) / 4);
      let y = world.heightAt(x + s * from, z + c * from, floor, true), free = Math.abs(world.heightAt(x + s * from, z + c * from, floor, true) - floor) < 0.75;
      for (let d = from; d >= 0 && free; d -= 0.2) {
        const h = world.heightAt(x + s * d, z + c * d, y, true);
        if (Math.abs(h - y) > 0.75) free = false; // past the edge of this floor
        y = h;
        free &&= !world.collide(x + s * d, z + c * d, 0.5, y + 0.3).hit;
      }
      if (free) return false;
    }
    return true;
  };

  it('nothing you can see at body height lets you walk through it', () => {
    const { outer, inner } = palacePlan(map);
    const through: string[] = [];
    for (const p of [...outer, ...inner]) {
      const [x, z] = palaceAt(map, p.u, p.v);
      const floor = world.heightAt(x, z, Math.max(yard, p.y0), true);
      if (!p.solid && (p.fine || p.mat === 'lamp' || p.shape === 'ball')) continue;
      if (p.shape === 'arch' || Math.min(p.wu, p.wv) < 0.3 || p.y1 < floor + 0.7 || p.y0 > floor + 1.2 || Math.abs(p.u) > HALF_A - 0.5 || p.v > HALF_B) continue;
      if (p.u > STAIR.a && p.v < STAIR.b0 && p.v > B1) continue; // the stairs
      if (!shut(x, z, Math.hypot(p.wu, p.wv) / 2 + 2.5, floor)) through.push(`${p.shape} at ${p.u.toFixed(1)}, ${p.v.toFixed(1)} from ${(p.y0 - yard).toFixed(1)} to ${(p.y1 - yard).toFixed(1)} size ${p.wu.toFixed(1)} x ${p.wv.toFixed(1)}`);
    }
    expect(through).toEqual([]);
  });

  it('the camera knows the rooms: a ceiling inside, none in the yard and the courtyard', () => {
    const at = (a: number, b: number, up: number): number | null => {
      const c = world.ceilingAt(...palaceAt(map, a, b), yard + up);
      return c === null ? null : c - yard;
    };
    expect(at(0, 1, F0)).toBeCloseTo(5.2);
    expect(at(0, 1, F1)).toBeCloseTo(9.9);
    expect(at(0, B0 + 3, F0)).toBeCloseTo(5.2);
    expect(at(0, B0 + 3, F1)).toBeNull(); // the terrace
    expect(at(0, (B1 + B2) / 2, F0)).toBeNull();
    expect(at(0, 15, 0)).toBeNull();
    expect(at((STAIR.a + A3) / 2, -5, F0 + 2)).toBeCloseTo(9.9);
    expect(at(BALCONY - 1, B3 + 2, F1)).toBeNull();
    expect(world.closeWalls(...palaceAt(map, 0, 0))).toBe(true);
    expect(world.closeWalls(map.spawn.x, map.spawn.z)).toBe(false);
  });

  it('a map without a palace has none of it', () => {
    const bare = { ...map, palace: undefined };
    expect(palaceWalls(bare)).toEqual([]);
    expect(palaceFloors(bare)).toEqual([]);
    expect(palaceDecks(bare)).toEqual([]);
    expect(palaceRooms(bare)).toEqual([]);
    expect(inPalace(bare, ...palaceAt(map, A0, A2))).toBe(false);
  });
});
