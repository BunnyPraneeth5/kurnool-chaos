import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { decode, poleSpots } from '../src/map/props';
import { groundY } from '../src/map/terrain';
import type { Kit } from '../src/police/kit';
import { fromPlot, onPlot, toPlot } from '../src/police/sites';
import { PLACES } from '../src/civic/sites';
import { civicOf, civicShapes } from '../src/civic/plans';
import { FAR_MOST, farShape } from '../src/civic/far';
import { APRON } from '../src/civic/collectorate';
import { civicGuards, civicVehicles } from '../src/civic/vehicles';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { bodyId } from '../src/vehicles/models';
import type { MapData, Pt } from '../src/map/types';

// The ten hospitals, the government buildings and the government schools and colleges on the real
// map (Bunny, 2027-01-01): each on its own free plot, solid, and light enough for phones.
let map: MapData, world: CollisionWorld, roads: RoadIndex;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  roads = new RoadIndex(map);
}, 60000);

const triangles = (k: Kit): number => [k.body(), k.boards(), k.panes()].reduce((m, g) => m + (g ? (g.index?.count ?? g.attributes.position.count) / 3 : 0), 0);

describe.each(PLACES.map((p, i) => [p.name, i] as const))('%s', (_, i) => {
  it('stands clear of houses, trees, poles, places of worship and roads', () => {
    const s = map.civic![i], [w, d] = s.plot, faults: string[] = [], R = 200;
    for (const b of map.buildings) if (Math.hypot(b.pts[0][0] - s.x, b.pts[0][1] - s.z) < R) for (const p of b.pts) if (onPlot(s, ...p)) faults.push(`a house at ${p}`);
    for (const [x, z] of decode(map.props.trees, 2)) if (onPlot(s, x / 10, z / 10, 1)) faults.push('a tree');
    for (const p of poleSpots(map)) if (onPlot(s, ...p)) faults.push(`a pole at ${p}`);
    for (const p of map.props.worship) if (onPlot(s, p.x, p.z, 4)) faults.push(`a ${p.r} at ${p.x}, ${p.z}`);
    for (const [j, o] of map.civic!.entries()) if (j !== i) for (const [x, z] of [[0, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, -0.5]]) if (onPlot(s, ...fromPlot(o, (x * o.plot[0]) / 2, z * o.plot[1]))) faults.push(`${o.name}`);
    for (let x = -w / 2; x <= w / 2; x += 2) for (let z = 0; z >= -d; z -= 2) {
      const [X, Z] = fromPlot(s, x, z), r = roads.nearest(X, Z, 0, 40);
      if (r && r.dist <= r.hw) faults.push(`a road at ${x}, ${z}`);
    }
    expect(faults).toEqual([]);
  });

  it('can be driven into from the road', () => {
    // Flood from the road over whatever is free for a car, until it is inside the plot.
    const s = map.civic![i], [w] = s.plot, half = w / 2 + 12, seen = new Set<string>(), queue: [number, number][] = [];
    const free = (x: number, z: number): boolean => { const [X, Z] = fromPlot(s, x, z), y = groundY(X, Z); return !world.collide(X, Z, 1.2, y).hit; };
    for (let x = -Math.floor(half); x <= half; x++) for (let z = 0; z <= 30; z++) {
      const r = roads.nearest(...fromPlot(s, x, z), 0, 40);
      if (r && r.dist < r.hw && free(x, z)) { seen.add(`${x},${z}`); queue.push([x, z]); }
    }
    // These two stand inside a campus, behind its playground; the campus has its own gate.
    if (['highSchool', 'juniorCollege'].includes(s.id)) return expect(queue).toEqual([]);
    expect(queue.length, 'no road in front').toBeGreaterThan(0);
    let inside = false;
    for (let q = queue.pop(); q && !inside; q = queue.pop()) {
      inside = Math.abs(q[0]) < w / 2 - 1 && q[1] <= -3;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = q[0] + dx, z = q[1] + dz, id = `${x},${z}`;
        if (seen.has(id) || Math.abs(x) > half || z > 30 || z < -6) continue;
        seen.add(id);
        if (free(x, z)) queue.push([x, z]);
      }
    }
    expect(inside).toBe(true);
  });

  it('is solid, stays on its plot, and is light enough for phones', () => {
    const { site, solids } = civicOf(map)[i], [w, d] = site.plot;
    expect(solids.length).toBeGreaterThan(0);
    for (const q of solids) for (const [x, z] of q.pts) {
      expect(Math.abs(x), 'a wall beside the plot').toBeLessThanOrEqual(w / 2 + 0.3);
      expect(z).toBeLessThanOrEqual(0.3);
      expect(z).toBeGreaterThanOrEqual(-d - 0.3);
    }
    // Nobody walks in from the front, except where the plan leaves a way to the door.
    const [x0, z0] = solids[0].pts[0], [X, Z] = fromPlot(site, x0, z0);
    expect(world.collide(X, Z, 0.6, groundY(X, Z)).hit).toBe(true);
    const { plan } = civicShapes(site), far = farShape(plan), light = [far.house, far.panes, far.yard].reduce((m, g) => m + (g ? g.attributes.position.count / 3 : 0), 0);
    expect(light, 'triangles from afar').toBeLessThanOrEqual(FAR_MOST);
    expect(light).toBeGreaterThan(100);
    const n = triangles(plan.house) + triangles(plan.yard);
    expect(n, 'triangles').toBeLessThan(({ general: 36000, collectorate: 20000 } as Record<string, number>)[site.id] ?? 16000); // the Collectorate is three buildings and two car parks
    for (const k of [plan.house, plan.yard]) for (const g of [k.body(), k.boards(), k.panes()]) {
      if (!g) continue;
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) if (site.id === 'collectorate' && Math.abs(p.getX(j)) < 4.1 && p.getY(j) < 0.15 && p.getZ(j) <= APRON + 0.01) continue; // its drive reaches the road
      else if (Math.abs(p.getX(j)) > w / 2 + 1.5 || p.getZ(j) > 1.5 || p.getZ(j) < -d - 1.5) throw new Error(`${site.name}: something hangs off the plot at ${p.getX(j).toFixed(1)}, ${p.getZ(j).toFixed(1)}`);
    }
  });
});

it('every hospital on the map has its building, and you get up in front of it', () => {
  const ten = map.civic!.filter((s) => s.group === 'hospital');
  expect(ten.map((s) => s.name).sort()).toEqual(map.hospitals!.map((h) => h.name).sort());
  for (const s of ten) {
    const h = map.hospitals!.find((q) => q.name === s.name)!, [, z] = toPlot(s, h.x, h.z);
    expect(z).toBeCloseTo(1);
    expect(world.collide(h.x, h.z, 0.3, groundY(h.x, h.z)).hit, s.name).toBe(false);
  }
});


describe('the vehicles at the Collectorate (Hospital Side, step 1)', () => {
  const own = (): ReturnType<typeof spawnParkedVehicles> => spawnParkedVehicles(map, roads, world).slice(-8);

  it('wait in their places, the last numbers of all, and look the same on every screen', () => {
    const want = civicVehicles(map), list = own();
    expect(want).toHaveLength(8);
    list.forEach((v, i) => {
      expect([v.type, v.colour], `${i}`).toEqual([want[i].type, want[i].colour]);
      expect(Math.hypot(v.x - want[i].x, v.z - want[i].z), `${v.type} ${i}`).toBeLessThan(0.01);
    });
    // Friends get the type and the colour: that is enough to draw the officer's car.
    expect(list.slice(0, 4).map((v) => bodyId(v.type, false, undefined, v.colour))).toEqual(['collectorCar', 'officerCar', 'officerCar', 'officerCar']);
  });

  it('can be driven out by gate F on to the road', () => {
    const s = map.civic!.find((c) => c.id === 'collectorate')!, gate: Pt[] = [[0, -14], [0, -6], [0, 3], [0, 9]];
    const ways: Pt[][] = [
      [[13, -57.5], [14, -49], [11, -38], [10.5, -28], [5, -20], ...gate], ...Array<Pt[]>(4).fill([[-73.5, -22], [-69, -14.5], [-50, -14.2], ...gate]),
      [[81, -24], [76, -15], [55, -14.2], ...gate], [[81, -24], [76, -15], [55, -14.2], ...gate], [[-26, 2], [-34, 9]],
    ];
    const list = own();
    list.forEach((v, i) => {
      const way = ways[i].map(([x, z]) => fromPlot(s, x, z)), others = list.filter((o) => o !== v);
      const from = { x: v.x, z: v.z, a: v.a };
      let k = 0;
      for (let n = 0; n < 60 * 60 && k < way.length; n++) {
        const [x, z] = way[k], e = Math.atan2(x - v.x, z - v.z) - v.a, turn = Math.atan2(Math.sin(e), Math.cos(e));
        if (Math.hypot(x - v.x, z - v.z) < 4) k++;
        else v.drive(1 / 60, { thr: Math.abs(v.speed) < 4 ? 0.7 : 0, steer: Math.max(-1, Math.min(1, -turn * 2.5)), hand: false }, world, others);
      }
      expect(k, `${v.type} ${i} stuck at ${toPlot(s, v.x, v.z).map((q) => q.toFixed(1))}`).toBe(way.length);
      Object.assign(v, from, { speed: 0 });
    });
  });

  it('the constables stand where they see the gate and the porch', () => {
    const [gate, porch] = civicGuards(map), s = map.civic!.find((c) => c.id === 'collectorate')!;
    expect(toPlot(s, gate.x, gate.z)[1]).toBeGreaterThan(-6);
    const [car] = civicVehicles(map);
    expect(Math.hypot(porch.x - car.x, porch.z - car.z)).toBeLessThan(12);
  });
});
