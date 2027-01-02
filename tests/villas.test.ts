import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { DEPTH, HALF, LOTS, VILLA_COUNT, inVillas, lotPoint, villaAt, villaDoor, villaDrives, villaPlan, villaWalls } from '../src/map/villas';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { MAX_SHARED } from '../src/net/interp';
import { areaStart } from '../src/world/areas';
import { Health, HOME_OFF_S } from '../src/combat/health';
import { pointInRing } from '../src/util/rng';
import { groundY } from '../src/map/terrain';
import { civicVehicles } from '../src/civic/vehicles';
import type { MapData, Pt } from '../src/map/types';

// The villas (task N.2) on the real map: they stand on free land and you can get in and out.
let map: MapData, world: CollisionWorld, roads: RoadIndex;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  roads = new RoadIndex(map);
}, 60000);

/** Walk a circle along a path in 0.5 m steps; the first point where it hits something. */
function blocked(path: Pt[], r: number): Pt | null {
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      if (world.collide(x, z, r, world.heightAt(x, z) + 0.5).hit) return [x, z];
    }
  }
  return null;
}

describe('the villas', () => {
  it('stand clear of every road, building and river', () => {
    const inside = (p: Pt): boolean => inVillas(map, ...p);
    for (const r of map.roads) for (const p of r.pts) expect(inside(p)).toBe(false);
    for (const b of map.buildings) for (const p of b.pts) if (inside(p)) throw new Error(`building at ${p}`);
    for (let u = 0; u <= DEPTH; u += 2) for (let v = -HALF; v <= HALF; v += 2) {
      const [x, z] = villaAt(map, u, v);
      for (const w of map.water) if (pointInRing(x, z, w.pts) && !(w.holes ?? []).some((h) => pointInRing(x, z, h))) throw new Error(`water at ${u}, ${v}`);
    }
  });

  it('each villa has a clear start on its path and a walk out to the avenue', () => {
    expect(LOTS).toHaveLength(VILLA_COUNT);
    LOTS.forEach((l, i) => {
      const d = villaDoor(map, i);
      expect(blocked([[d.x, d.z], villaAt(map, l.u - 1.6 * l.hand, 0), villaAt(map, -20, 0)], 0.5)).toBeNull();
      expect(areaStart(map, roads, 'villas', i, 7)).toEqual(d);
    });
  });

  it('its vehicle stands free on the drive and can leave by the gate, and a bus fits through', () => {
    const list = spawnParkedVehicles(map, roads, world);
    expect(list.length).toBeLessThan(MAX_SHARED);
    const after = 10 + civicVehicles(map).length; // two at the boss's palace, eight in the parking lots, and those of the public buildings
    const own = list.slice(-VILLA_COUNT - after, -after);
    villaDrives(map).forEach((d, i) => {
      expect(Math.hypot(own[i].x - d.x, own[i].z - d.z)).toBeLessThan(0.01);
      const l = LOTS[i];
      expect(blocked([[d.x, d.z], villaAt(map, ...lotPoint(l, 7, 46)), villaAt(map, -24, 0)], 1.4)).toBeNull();
    });
    expect(blocked([villaAt(map, -20, 0), villaAt(map, 140, 0)], 2)).toBeNull();
  });

  it('the wall is closed everywhere but the gate', () => {
    for (let v = -HALF + 2; v < HALF; v += 1) {
      const open = !blocked([villaAt(map, -3, v), villaAt(map, 1, v)], 0.5);
      expect(open, `v ${v}`).toBe(Math.abs(v) < 5.4);
      expect(blocked([villaAt(map, DEPTH - 2, v), villaAt(map, DEPTH + 2, v)], 0.5)).not.toBeNull();
    }
    for (let u = 2; u < DEPTH; u += 1) for (const s of [-1, 1]) expect(blocked([villaAt(map, u, s * (HALF - 2)), villaAt(map, u, s * (HALF + 2))], 0.5)).not.toBeNull();
  });

  it('a map without villas has none of it', () => {
    const bare = { ...map, villas: undefined };
    expect(villaWalls(bare)).toEqual([]);
    expect(villaDrives(bare)).toEqual([]);
    expect(inVillas(bare, ...villaAt(map, 50, 0))).toBe(false);
  });
});

describe('safe at home', () => {
  it('nobody can hurt you there, until you attack', () => {
    const h = new Health();
    h.update(0.1);
    expect(h.atHome()).toBe(true);
    h.damage(30);
    expect(h.hp).toBe(100);
    h.endSafe();
    h.update(0.1);
    expect(h.atHome()).toBe(false);
    h.damage(30);
    expect(h.hp).toBe(70);
    h.update(HOME_OFF_S);
    expect(h.atHome()).toBe(true);
  });
});

describe('everything in the villas is solid', () => {
  /** Walk a person to (x, z) from 8 sides, stepping up on floors; true if every side is stopped. */
  const shut = (x: number, z: number, from: number): boolean => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      let y = world.heightAt(x + Math.sin(a) * from, z + Math.cos(a) * from, -1e9, true), free = true;
      for (let d = from; d >= 0 && free; d -= 0.2) {
        const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
        y = world.heightAt(px, pz, y, true);
        free = !world.collide(px, pz, 0.5, y + 0.3).hit;
      }
      if (free) return false;
    }
    return true;
  };

  it('nothing you can see at body height lets you walk through it', () => {
    const { parts } = villaPlan(map);
    const through: string[] = [];
    for (const p of parts) {
      const [x, z] = villaAt(map, p.u, p.v), g = groundY(x, z);
      const floor = world.heightAt(x, z, g, true);
      // Thin trims, small lamps, flowers and things above your head or below your knee do not count.
      if (p.fine || Math.min(p.wu, p.wv) < 0.3 || p.y1 < floor + 0.7 || p.y0 > floor + 1.4) continue;
      if (!shut(x, z, Math.hypot(p.wu, p.wv) / (p.shape === 'box' || p.shape === 'frustum' ? 2 : 1) + 2)) through.push(`${p.shape} ${p.mat} u ${p.u.toFixed(1)} v ${p.v.toFixed(1)} from ${(p.y0 - g).toFixed(1)} to ${(p.y1 - g).toFixed(1)} size ${p.wu.toFixed(1)} x ${p.wv.toFixed(1)}`);
    }
    expect(through).toEqual([]);
  });

  it('you can walk up on to the porch of every house', () => {
    LOTS.forEach((l, i) => {
      const d = villaDoor(map, i);
      let y = world.heightAt(d.x, d.z, -1e9, true), b = 24;
      const start = y;
      for (; b > 0; b -= 0.1) {
        const [x, z] = villaAt(map, ...lotPoint(l, -1.6, b));
        y = world.heightAt(x, z, y, true);
        if (world.collide(x, z, 0.5, y + 0.3).hit) break;
      }
      expect(y - start, `villa ${i} stopped at ${b.toFixed(1)}`).toBeGreaterThan(0.35);
    });
  });
});
