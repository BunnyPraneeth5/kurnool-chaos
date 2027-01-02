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
import { GATES, LOT_GATE, lotBay } from '../src/civic/campusGround';
import { COLLEGE_BUS, COLLEGE_RANK, GATE_D } from '../src/civic/medicalCollege';
import { COLLEGE_BIKE } from '../src/civic/collegeBlocks';
import { GATE_E, RANK_E } from '../src/civic/hospitalBlocks';
import { AMBULANCES } from '../src/civic/emergency';
import { civicGuards, civicVehicles } from '../src/civic/vehicles';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { bodyId } from '../src/vehicles/models';
import { Vehicle } from '../src/vehicles/vehicle';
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

/** These stand on open ground inside the campus, up to 90 m from a road. */
const INSIDE = new Set<string>(['sportsCentre', 'collegeParking', 'mortuary', 'kitchen', 'isolation', 'staffQuartersA', 'staffQuartersB', 'doctorsHouses']);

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
      if (s.id === 'hospitalWall' && GATES.some((g) => Math.abs(x - g.x) < g.wide / 2 + (z < -6.5 ? 3 : 1.6))) continue; // real roads go through its gates
      if (s.id === 'collegeWall' && Math.abs(x - GATE_D.x) < GATE_D.wide / 2 + (z < -6.5 ? 3 : 1.6)) continue;
      if (s.id === 'southWall' && Math.abs(x - GATE_E.x) < GATE_E.wide / 2 + 1.6) continue;
      if (r && r.dist <= r.hw) faults.push(`a road at ${x}, ${z}`);
    }
    expect(faults).toEqual([]);
  });

  it('can be driven into from the road', () => {
    // Flood from the road over whatever is free for a car, until it is inside the plot.
    const s = map.civic![i], [w] = s.plot, reach = INSIDE.has(s.id) ? 90 : 30, half = w / 2 + (reach > 30 ? 50 : 12), seen = new Set<string>(), queue: [number, number][] = [];
    const free = (x: number, z: number): boolean => { const [X, Z] = fromPlot(s, x, z), y = groundY(X, Z); return !world.collide(X, Z, 1.2, y).hit; };
    for (let x = -Math.floor(half); x <= half; x++) for (let z = 0; z <= reach; z++) {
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
        if (seen.has(id) || Math.abs(x) > half || z > reach || z < -6) continue;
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
    expect(light).toBeGreaterThan(['collegeParking', 'southWall'].includes(site.id) ? 40 : 100); // a car park is flat, and a wall is a wall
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


/** Drives `v` along `way` (world places); how many of them it reached. */
function drive(v: Vehicle, way: readonly Pt[], others: readonly Vehicle[], speed = 4): number {
  let k = 0;
  for (let n = 0; n < 60 * 90 && k < way.length; n++) {
    const [x, z] = way[k], e = Math.atan2(x - v.x, z - v.z) - v.a, turn = Math.atan2(Math.sin(e), Math.cos(e));
    if (Math.hypot(x - v.x, z - v.z) < 4) k++;
    else v.drive(1 / 60, { thr: Math.abs(v.speed) < speed ? 0.7 : 0, steer: Math.max(-1, Math.min(1, -turn * 2.5)), hand: false }, world, others);
  }
  return k;
}

describe('the hospital campus (Hospital Side, step 2)', () => {
  const own = (): Vehicle[] => spawnParkedVehicles(map, roads, world).slice(-civicVehicles(map).length).slice(8);
  const site = (id: string) => map.civic!.find((c) => c.id === id)!;

  it('has the front road, one way from gate B to gate C, and none of the old stubs', () => {
    const front = map.roads.find((r) => r.id === -101)!;
    expect(front.oneway).toBe(true);
    expect(front.pts[0][1]).toBeGreaterThan(front.pts[front.pts.length - 1][1]);
    for (const id of [279949256, 279947021, 742777843, 629460101]) expect(map.roads.some((r) => r.id === id), `${id}`).toBe(false);
  });

  it('a car and a bus go in at gate B, along the front and out at gate C; a car goes in at gate A', () => {
    const wall = site('hospitalWall'), on = (pts: Pt[]): Pt[] => pts.map(([x, z]) => fromPlot(wall, x, z)), front = map.roads.find((r) => r.id === -101)!.pts;
    const round: Pt[] = [...on([[-32, -4], [-31, -14]]), [2137, -1063], ...[0.3, 0.6, 0.85].map((t): Pt => [front[1][0] + (front[2][0] - front[1][0]) * t, front[1][1] + (front[2][1] - front[1][1]) * t]), [2145, -1158.5], ...on([[68.6, -4], [68, 8]])];
    for (const type of ['car', 'bus'] as const) {
      const [x, z] = fromPlot(wall, -32.5, 7), v = new Vehicle(type, 0xffffff, x, z, -Math.PI / 2);
      expect(drive(v, round, []), `${type} stuck at ${toPlot(wall, v.x, v.z).map((q) => q.toFixed(1))}`).toBe(round.length);
    }
    const [x, z] = fromPlot(wall, -73, 6), v = new Vehicle('car', 0xffffff, x, z, -Math.PI / 2), way = on([[-75, -6], [-77, -16]]);
    expect(drive(v, way, []), `stuck at ${toPlot(wall, v.x, v.z).map((q) => q.toFixed(1))}`).toBe(way.length);
  });

  it('its vehicles wait in their places, the last numbers of all, and can be driven away', () => {
    const want = civicVehicles(map).slice(8), list = own();
    expect(list.map((v) => v.type)).toEqual(['ambulance', 'auto', 'auto', 'bike', 'bike', 'car', 'car', 'suv', 'ambulance', 'ambulance', 'auto', 'bike', 'bus', 'car', 'bike', 'auto']);
    const front = site('general'), wall = site('hospitalWall'), lot = site('hospitalGarden'), out: Pt[] = [[LOT_GATE, -18], [LOT_GATE, -6], [LOT_GATE, 3]], emergency = site('emergency');
    const ways: [typeof front, Pt[]][] = [[front, [[1, -7], [0, 3]]], ...[-20.6, -15, -47.2, -4].map((x): [typeof front, Pt[]] => [wall, [[x + 1.5, 7]]]), [lot, [[lotBay(1, 12).x, -24], ...out]], [lot, [[lotBay(-1, 4).x, -24], ...out]], [lot, [[lotBay(-1, 9).x, -24], ...out.slice(1)]], ...AMBULANCES.take.map((i): [typeof front, Pt[]] => [emergency, [[36, AMBULANCES.z[i] + 2], [30, -4], [29, 3]]]),
      ...COLLEGE_RANK.spots.map(([x]): [typeof front, Pt[]] => [site('collegeWall'), [[x + 1.5, 7]]]), [site('collegeWall'), [[COLLEGE_BUS.x + 9, COLLEGE_BUS.z], [GATE_D.x - 0.5, -14], [GATE_D.x + 0.5, -2], [GATE_D.x + 3, 8]]], [site('medicalCollege'), [[-10, -13.6], [-26, -13.6]]],
      [site('collegeParking'), [[COLLEGE_BIKE.x, 8]]], [site('southWall'), [[RANK_E.x + 1.5, 7]]]];
    list.forEach((v, i) => {
      expect(Math.hypot(v.x - want[i].x, v.z - want[i].z), `${v.type} ${i}`).toBeLessThan(0.01);
      const from = { x: v.x, z: v.z, a: v.a }, [s, pts] = ways[i];
      expect(drive(v, pts.map((q) => fromPlot(s, ...q)), list.filter((o) => o !== v), pts.length === 1 ? 9 : 4), `${v.type} ${i} stuck at ${toPlot(s, v.x, v.z).map((q) => q.toFixed(1))}`).toBe(pts.length);
      Object.assign(v, from, { speed: 0 });
    });
  });
});

describe('the vehicles at the Collectorate (Hospital Side, step 1)', () => {
  const own = (): ReturnType<typeof spawnParkedVehicles> => spawnParkedVehicles(map, roads, world).slice(-civicVehicles(map).length).slice(0, 8);

  it('wait in their places, the last numbers of all, and look the same on every screen', () => {
    const want = civicVehicles(map).slice(0, 8), list = own();
    expect(civicVehicles(map)).toHaveLength(24);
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
