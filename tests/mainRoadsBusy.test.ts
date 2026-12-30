import * as THREE from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { CollisionWorld } from '../src/map/collision';
import { RoadGraph } from '../src/ai/graph';
import { Pedestrians } from '../src/ai/pedestrians';
import { Traffic, busyOf } from '../src/ai/traffic';
import { loadRealMapWithTerrain } from './realMap';

// Bunny, 2026-12-30: main roads were quiet and the colonies full. Phone counts: 20 vehicles, 25 people.

afterEach(() => vi.restoreAllMocks());

it('puts most vehicles and people on the main roads, and fewer in the colonies', async () => {
  const map = await loadRealMapWithTerrain();
  const world = new CollisionWorld(map), graph = new RoadGraph(map);
  const onMain = (road: number): boolean => busyOf(map.roads[road]) === 'main';
  let seed = 5;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
  /** Stand there for 40 s and count, once a second, over the last 20. */
  const stand = (x: number, z: number) => {
    const scene = new THREE.Scene();
    let id = 0, n = 0;
    const traffic = new Traffic(scene, graph, world, 20, () => ++id), peds = new Pedestrians(scene, graph, world, 25, () => ++id);
    const sum = { cars: 0, carsMain: 0, people: 0, peopleMain: 0 };
    for (let f = 0; f < 600; f++) {
      const focus = { x, z, a: 0, speed: 0 };
      traffic.update(1 / 15, focus, []);
      peds.update(1 / 15, focus, traffic.cars.map((c) => ({ b: c, speed: c.speed })), null);
      if (f < 300 || f % 15) continue;
      n++;
      sum.cars += traffic.cars.length;
      sum.carsMain += traffic.cars.filter((c) => onMain(c.arc.road)).length;
      sum.people += peds.peds.length;
      sum.peopleMain += peds.peds.filter((p) => p.foot && onMain(map.graph.edges[p.foot.edge].road)).length;
    }
    return { cars: sum.cars / n, carsMain: sum.carsMain / n, people: sum.people / n, peopleMain: sum.peopleMain / n };
  };
  for (const id of ['rajvihar', 'ccamp', 'busstand']) {
    const l = map.landmarks.find((m) => m.id === id)!;
    const r = stand(l.x, l.z);
    expect(r.cars, id).toBeGreaterThan(17);
    expect(r.carsMain, id).toBeGreaterThan(11); // was about 9 to 12, half of them far away
    expect(r.people, id).toBeGreaterThan(22);
    expect(r.peopleMain, id).toBeGreaterThan(12); // was 3 to 8
  }
  const colony = stand(300, -2300); // no main road near
  expect(colony.carsMain).toBe(0);
  expect(colony.cars).toBeGreaterThan(5);
  expect(colony.cars).toBeLessThan(12); // was 14
  expect(colony.people).toBeLessThan(19); // was 25
}, 60000);
