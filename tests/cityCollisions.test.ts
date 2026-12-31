import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { roadNear } from '../src/map/waterways';
import { parkTrees } from '../src/map/parks';
import { civicFixtureWalls } from '../src/map/landmarkModels';
import { bordersOf } from '../src/map/borders';
import { roadProfile, riverApproaches } from '../src/map/roads';
import { groundY } from '../src/map/terrain';
import { Vehicle } from '../src/vehicles/vehicle';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { AREA_IDS, areaStart } from '../src/world/areas';
import type { MapData } from '../src/map/types';

// The big solid things of the city (task N.4) on the real map: you cannot get into them, and
// nothing that should stay open is closed.
let map: MapData, world: CollisionWorld;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
}, 60000);

/** Walk a person from (x, z) along (dx, dz); true if nothing stops them within `dist`. */
function walks(x: number, z: number, dx: number, dz: number, dist: number): boolean {
  let y = world.heightAt(x, z, groundY(x, z), true);
  for (let d = 0; d <= dist; d += 0.2) {
    const px = x + dx * d, pz = z + dz * d;
    y = world.heightAt(px, pz, y, true);
    if (world.collide(px, pz, 0.5, y + 0.3).hit) return false;
  }
  return true;
}
const open = (x: number, z: number, from: number): number =>
  Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).filter((h) => walks(x + Math.sin(h) * from, z + Math.cos(h) * from, -Math.sin(h), -Math.cos(h), from)).length;

describe('solid city', () => {
  it('park trees stop you, and none stands on a road, a parked vehicle or a start', () => {
    const trees = parkTrees(map);
    expect(trees.length).toBeGreaterThan(700);
    const onRoad = roadNear(map);
    for (const t of trees) {
      expect(open(t.x, t.z, 2), `tree ${t.x}, ${t.z}`).toBe(0);
      expect(onRoad(t.x, t.z)).toBe(false);
    }
    const roads = new RoadIndex(map);
    for (const v of spawnParkedVehicles(map, roads, world)) expect(v.pushOut(world), `${v.type} at ${v.x}, ${v.z}`).toBe(false);
    for (const id of AREA_IDS) for (let slot = 0; slot < 6; slot++) for (const seed of [1, 7, 42]) {
      const s = areaStart(map, roads, id, slot, seed);
      expect(world.collide(s.x, s.z, 0.5, world.heightAt(s.x, s.z) + 0.3).hit, `${id} ${slot}`).toBe(false);
    }
  });

  it('checkpost booths and the stadium stands stop you', () => {
    const { booths } = bordersOf(map);
    expect(booths.length).toBeGreaterThan(0);
    for (const b of booths) expect(open(b.x, b.z, 2.5)).toBe(0);
    // The stands: front row, then the back row the other way round, closed.
    const stands = civicFixtureWalls(map).find((w) => w.length === 35)!;
    for (let i = 0; i < 16; i++) {
      const f = stands[i], b = stands[33 - i], L = Math.hypot(b[0] - f[0], b[1] - f[1]);
      const ux = (b[0] - f[0]) / L, uz = (b[1] - f[1]) / L;
      expect(walks(f[0] - ux * 2, f[1] - uz * 2, ux, uz, 3)).toBe(false);
      expect(walks(b[0] + ux * 2, b[1] + uz * 2, -ux, -uz, 3)).toBe(false);
    }
  });

  it('you cannot get into the low sides of bridges and ramps, except where another road passes', () => {
    let sides = 0, through = 0;
    for (const road of map.roads) {
      if (!road.bridge && !road.lift && !riverApproaches.has(road.id)) continue;
      const p = roadProfile(road), hw = road.width / 2;
      for (let i = 1; i < p.pts.length; i++) {
        const a = p.pts[i - 1], b = p.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 0.5) continue;
        for (const s of [-1, 1]) {
          const nx = (-(b[1] - a[1]) / L) * s, nz = ((b[0] - a[0]) / L) * s;
          const x = (a[0] + b[0]) / 2 + nx * (hw + 1.5), z = (a[1] + b[1]) / 2 + nz * (hw + 1.5);
          const up = (p.y[i - 1] + p.y[i]) / 2 - groundY(x, z);
          if (up < 0.95 || up > 3.1) continue;
          sides++;
          if (walks(x, z, -nx, -nz, 2.5)) through++;
        }
      }
    }
    expect(sides).toBeGreaterThan(300);
    expect(through / sides).toBeLessThan(0.02);
  });

  it('every road is still open under and over the ramps', () => {
    const closed: string[] = [];
    for (const road of map.roads) {
      const p = roadProfile(road);
      if (!road.lift && !road.bridge) continue;
      let y = p.y[0];
      for (let i = 1; i < p.pts.length; i++) {
        const [x, z] = p.pts[i];
        y = world.heightAt(x, z, p.y[i]);
        if (world.collide(x, z, 0.9, y, { speed: 10, heavy: false }).hit) closed.push(`${road.id} at ${x.toFixed(0)}, ${z.toFixed(0)} `);
      }
    }
    expect(closed).toEqual([]);
  });

  it('stunt ramps: solid from the side and the back, clear to drive over', () => {
    const bare = new CollisionWorld({ ...map, ramps: [] });
    let drives = 0;
    for (const r of map.ramps ?? []) {
      const ux = Math.sin(r.heading), uz = Math.cos(r.heading);
      for (const along of [4, 5.5, 7]) for (const s of [-1, 1]) {
        expect(walks(r.x + ux * along + uz * 3.5 * s, r.z + uz * along - ux * 3.5 * s, -uz * s, ux * s, 3)).toBe(false);
      }
      expect(walks(r.x + ux * (r.length + 2), r.z + uz * (r.length + 2), -ux, -uz, 3)).toBe(false);
      // A vehicle at the ground beside the high part, or behind the lip, is pushed away.
      for (const [along, side] of [[6, 2.2], [6, -2.2], [r.length + 0.6, 0]]) {
        const x = r.x + ux * along + uz * side, z = r.z + uz * along - ux * side, y = groundY(x, z) + 0.12;
        if (bare.collide(x, z, 0.95, y, { speed: 3, heavy: false }).hit) continue; // something else stands there
        const c = world.collide(x, z, 0.95, y, { speed: 3, heavy: false });
        const out = (c.x - x) * (side ? uz * side : ux) + (c.z - z) * (side ? -ux * side : uz);
        expect(out, `ramp ${r.x}, ${r.z} from ${along}, ${side}`).toBeGreaterThan(0.1);
      }
      for (const type of ['car', 'suv', 'bike', 'lorry', 'bus'] as const) for (const side of [-0.5, 0, 0.5]) for (const speed of [12, 18, 30]) {
        const v = new Vehicle(type, 0xffffff, r.x - ux * 7 + uz * side, r.z - uz * 7 - ux * side, r.heading);
        v.kind = 'player';
        v.y = world.heightAt(v.x, v.z);
        // No room for the run-up: something else stands along it.
        const room = Array.from({ length: 57 }, (_, k) => k / 8).every((d) => !new Vehicle(type, 0xffffff, v.x + ux * d, v.z + uz * d, r.heading).pushOut(bare, true));
        if (!room) continue;
        v.speed = speed;
        drives++;
        let hit = false, air = false;
        for (let i = 0; i < 90 && !air; i++) {
          const crash = v.drive(1 / 60, { thr: 1, steer: 0, hand: false }, world, []);
          const s = (v.x - r.x) * ux + (v.z - r.z) * uz;
          if (s > -3 && s < r.length) hit ||= crash > 0;
          air = v.air;
        }
        expect({ hit, air }, `${type} ${side} ${speed} at ramp ${r.x}, ${r.z}`).toEqual({ hit: false, air: true });
      }
    }
    expect(drives).toBeGreaterThan(300);
  }, 30000);
});
