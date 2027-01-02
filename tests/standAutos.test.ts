import { civicVehicles } from '../src/civic/vehicles';
import { expect, it } from 'vitest';
import { RoadIndex } from '../src/map/roadIndex';
import { CollisionWorld } from '../src/map/collision';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { VILLA_COUNT } from '../src/map/villas';
import { loadRealMapWithTerrain } from './realMap';

/** The boss's palace has a bike and a car, last of all. */
const PALACE_COUNT = 2;
const LOT_COUNT = 8;

// Real, drivable autos at the auto stands (parked.ts, standAutos.ts).
it('parks 2 or 3 real autos at each stand, after the old list, off the carriageway', async () => {
  const map = await loadRealMapWithTerrain();
  const roads = new RoadIndex(map);
  const world = new CollisionWorld(map);
  // The villas' own vehicles come after the autos (villas.test.ts).
  const list = spawnParkedVehicles(map, roads, world).slice(0, -(VILLA_COUNT + PALACE_COUNT + LOT_COUNT + civicVehicles(map).length));
  const again = spawnParkedVehicles(map, roads, world).slice(0, -(VILLA_COUNT + PALACE_COUNT + LOT_COUNT + civicVehicles(map).length));

  // Deterministic: the same numbers give the same vehicles every time.
  expect(again.map((v) => [v.type, v.x, v.z, v.a])).toEqual(list.map((v) => [v.type, v.x, v.z, v.a]));

  // Old list first: 8 cars, then auto, bike, auto, bike, bus, lorry, sports.
  expect(list.slice(0, 15).map((v) => v.type)).toEqual([...Array(8).fill('car'), 'auto', 'bike', 'auto', 'bike', 'bus', 'lorry', 'sports']);
  const stand = list.slice(list.length - 1 - [...list].reverse().findIndex((v) => v.type !== 'auto') + 1);
  expect(stand.length).toBeGreaterThanOrEqual(12);
  expect(stand.length).toBeLessThanOrEqual(18);
  expect(stand.every((v) => v.type === 'auto' && v.kind === 'parked')).toBe(true);

  const stands = map.props.autoStands;
  let total = 0;
  for (let i = 0; i < stands.length; i += 4) {
    const x = stands[i] / 10, z = stands[i + 1] / 10, n = stands[i + 3];
    const here = stand.filter((v) => Math.hypot(v.x - x, v.z - z) < 8);
    expect(here.length, `stand ${i / 4}`).toBeGreaterThanOrEqual(2);
    expect(here.length).toBeLessThanOrEqual(Math.min(3, n));
    total += here.length;
  }
  expect(total).toBe(stand.length);

  for (const v of stand) {
    // On the ground, not in a wall.
    expect(v.y - world.heightAt(v.x, v.z, v.y)).toBeLessThan(0.3);
    expect(v.y - world.heightAt(v.x, v.z, v.y)).toBeGreaterThan(0);
    const moved = v.pushOut(world);
    expect(moved).toBe(false);
    // Clear of the carriageway where traffic drives and pulls in.
    const r = roads.nearest(v.x, v.z, v.a)!;
    expect(r.dist - r.hw, 'beside the road').toBeGreaterThan(v.t.w / 2);
  }
  // Nothing overlaps anything else.
  list.forEach((p, i) => list.slice(i + 1).forEach((q) => {
    expect(Math.hypot(p.x - q.x, p.z - q.z), `${i}`).toBeGreaterThan(Math.min(p.t.len, q.t.len) / 2 + Math.min(p.t.w, q.t.w) / 2 - 0.5);
  }));
}, 60000);
