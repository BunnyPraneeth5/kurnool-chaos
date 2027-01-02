import { beforeAll, expect, it } from 'vitest';
import { campusStalls } from '../src/civic/campusFood';
import { civicOf } from '../src/civic/plans';
import { AWAY_S, BENCH, Bones, HURT, TALK } from '../src/civic/skeleton';
import { civicVehicles } from '../src/civic/vehicles';
import { STALL_REACH_M, stallAt } from '../src/economy/stalls';
import { CollisionWorld } from '../src/map/collision';
import { groundY } from '../src/map/terrain';
import type { MapData } from '../src/map/types';
import { fromPlot, toPlot } from '../src/police/sites';
import { loadRealMapWithTerrain } from './realMap';

// Hospital Side, step 8: food, the skeleton, and drivers near their autos.
let map: MapData, world: CollisionWorld;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
}, 60_000); // the whole city: slow when every test runs at once

/** A free spot for a player within `m` of here. */
const canStand = (x: number, z: number, m: number): boolean => {
  for (let r = 0; r <= m; r += 0.5) for (let a = 0; a < 12; a++) {
    const X = x + Math.cos(a / 12 * Math.PI * 2) * r, Z = z + Math.sin(a / 12 * Math.PI * 2) * r;
    if (!world.collide(X, Z, 0.4, groundY(X, Z) + 0.1).hit) return true;
  }
  return false;
};

it('you can stand at every stall and counter, and each one is its own', () => {
  const stalls = campusStalls(map);
  expect(stalls).toHaveLength(11);
  for (const s of stalls) {
    expect(canStand(s.x, s.z, 1), s.name).toBe(true);
    expect(stallAt(stalls, s.x, s.z)).toBe(s);
    for (const o of map.foodStalls ?? []) expect(Math.hypot(o.x - s.x, o.z - s.z), `${s.name} and ${o.name}`).toBeGreaterThan(STALL_REACH_M);
  }
});

it('you can walk up to the skeleton, and to the anatomy block that he belongs to', () => {
  const wall = map.civic!.find((s) => s.id === 'collegeWall')!, home = map.civic!.find((s) => s.id === 'anatomy')!;
  expect(canStand(...fromPlot(wall, BENCH.x, BENCH.z), 1.8)).toBe(true);
  expect(canStand(...fromPlot(home, 0, -3), 1)).toBe(true);
});

it('he goes along, complains after a bump, and is back on the bench some time after you bring him home', () => {
  const b = new Bones();
  expect(b.bringHome()).toBe(false); // no money for nothing
  b.take();
  expect(b.update(1, true, true)).toBe(HURT[0]);
  expect(b.update(1, true, true)).toBeNull(); // not at every bump
  let said: string | null = null;
  for (let i = 0; i < 30 && !said; i++) said = b.update(1, true, false);
  expect(TALK).toContain(said);
  for (let i = 0; i < 60; i++) expect(b.update(1, false, false)).toBeNull(); // on foot he is quiet
  expect(b.bringHome()).toBe(true);
  expect(b.bringHome()).toBe(false);
  b.take();
  expect(b.where).toBe('home'); // not there to take
  for (let i = 0; i <= AWAY_S; i++) b.update(1, true, true);
  expect(b.where).toBe('bench');
});

it('a driver stands near an auto you can take at the gates', () => {
  const drivers = civicOf(map).flatMap(({ site, people }) => people.filter((p) => p.look.who === 'driver').map((p) => fromPlot(site, p.x, p.z)));
  for (const id of ['hospitalWall', 'southWall', 'collegeWall'] as const) {
    const s = map.civic!.find((c) => c.id === id)!, autos = civicVehicles(map).filter((v) => { const [x, z] = toPlot(s, v.x, v.z); return v.type === 'auto' && Math.abs(x) < s.plot[0] / 2 && z < 2 && z > -s.plot[1]; });
    expect(autos.length, id).toBeGreaterThan(0);
    expect(autos.some((v) => drivers.some(([x, z]) => Math.hypot(x - v.x, z - v.z) < 14)), id).toBe(true);
  }
});
