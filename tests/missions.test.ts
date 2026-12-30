import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadGraph } from '../src/ai/graph';
import type { MapData, Pt } from '../src/map/types';
import { VEHICLES } from '../src/vehicles/params';
import { Rival } from '../src/missions/rival';
import { HELD_MISSIONS, leftOf, leftOn, lengthOf, mealPay, mealStops, MEALS, MISSION_PAY, OLD_CITY_M, raceCourse, rivalPace } from '../src/missions/rules';

// The optional missions of the Old City (task A.7c) on the real map.
let map: MapData, world: CollisionWorld, graph: RoadGraph;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  graph = new RoadGraph(map);
}, 60000);

const dice = (seed: number) => (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const fort = (): { x: number; z: number } => map.landmarks.find((l) => l.id === 'fort')!;
/** Points on main roads of the Old City. */
const roadsNear = (n: number): { x: number; z: number }[] => {
  const r = dice(5), out: { x: number; z: number }[] = [];
  while (out.length < n) {
    const a = r() * Math.PI * 2, d = r() * OLD_CITY_M * 0.95, p = graph.nearest(fort().x + Math.sin(a) * d, fort().z + Math.cos(a) * d, 60);
    if (p) out.push({ x: p.x, z: p.z });
  }
  return out;
};

describe('lines', () => {
  const line: Pt[] = [[0, 0], [0, 100], [100, 100]];
  it('knows how much is left, and how far off you are', () => {
    expect(leftOn(line, 5, 40)).toMatchObject({ left: 160, off: 5, x: 0, z: 40, i: 1 });
    expect(leftOn(line, 60, 98)).toMatchObject({ left: 40, off: 2, i: 2 });
  });
  it('left of the way: driving north is to the west', () => {
    expect(leftOf([[0, 0], [0, 10]], 2)).toEqual([[2, 0], [2, 10]]); // +x is the left when you go +z
  });
});

describe('race', () => {
  it('finds a course from nearly everywhere in the Old City', () => {
    const at = roadsNear(20), r = dice(3);
    let found = 0;
    for (const p of at) {
      const line = raceCourse(graph, p.x, p.z, 0, r);
      if (!line) continue;
      found++;
      expect(lengthOf(line)).toBeGreaterThan(990);
      expect(lengthOf(line)).toBeLessThan(2310);
      expect(Math.hypot(line[0][0] - p.x, line[0][1] - p.z)).toBeLessThan(5);
    }
    expect(found).toBeGreaterThanOrEqual(18);
  });

  it('the rival is quicker when you are ahead and slower when he is', () => {
    expect(rivalPace(34, 80)).toBeGreaterThan(rivalPace(34, 0));
    expect(rivalPace(34, -80)).toBeLessThan(rivalPace(34, 0));
    expect(rivalPace(34, 9999)).toBeLessThan(34 * 0.9);
  });

  it('he drives the whole course on the road, at a speed a player can beat', () => {
    const r = dice(11);
    for (const p of roadsNear(6)) {
      const line = raceCourse(graph, p.x, p.z, 0, r);
      if (!line) continue;
      const v = new Rival(world, 'sports', 0xffffff, 1, 1, line[0][0], line[0][1], 0);
      v.follow(line);
      let t = 0;
      for (; t < 300 && v.car.path.length; t += 1 / 30) v.drive(1 / 30, rivalPace(VEHICLES.car.top, 0), []);
      const mean = lengthOf(line) / t;
      expect(mean).toBeGreaterThan(9);
      expect(mean).toBeLessThan(20);
      expect(Math.hypot(v.car.x - line[line.length - 1][0], v.car.z - line[line.length - 1][1])).toBeLessThan(5);
    }
  });
});

describe('delivery', () => {
  it('three doors you can stand at, in the Old City, with time to get there', () => {
    const s = map.foodStalls!.find((q) => q.kind === 'meals' && Math.hypot(q.x - fort().x, q.z - fort().z) < OLD_CITY_M)!;
    expect(s).toBeTruthy();
    for (let seed = 1; seed < 12; seed++) {
      const stops = mealStops(map, graph, world, s.x, s.z, dice(seed))!;
      expect(stops).toHaveLength(MEALS);
      for (const p of stops) {
        expect(Math.hypot(p.x - fort().x, p.z - fort().z)).toBeLessThan(OLD_CITY_M);
        expect(graph.roadAt(p.x, p.z)).toBeNull();
        expect(world.collide(p.x, p.z, 0.5, world.heightAt(p.x, p.z) + 0.3).hit).toBe(false);
        expect(p.time).toBeGreaterThan(35);
      }
    }
  });

  it('pays the price, and a tip while it is hot', () => {
    expect(mealPay(0)).toBe(MISSION_PAY.meal);
    expect(mealPay(1)).toBe(MISSION_PAY.meal + MISSION_PAY.tip);
  });
});

it('catching the thief waits for the voice of the SP', () => {
  expect(HELD_MISSIONS).toEqual(['thief']);
});
