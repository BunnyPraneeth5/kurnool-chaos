import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { decode, poleSpots } from '../src/map/props';
import { parkTrees } from '../src/map/parks';
import { cityBoards } from '../src/map/cityBoards';
import { outline } from '../src/map/villaKit';
import { LOTS, REAL_PLACES, SIGNS, lotVehicles, placePlans, placeWalls } from '../src/map/realPlaces';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { civicVehicles } from '../src/civic/vehicles';
import { MAX_SHARED } from '../src/net/interp';
import { buildPlaces } from '../src/ui/places';
import { groundY } from '../src/map/terrain';
import { pointInRing } from '../src/util/rng';
import type { MapData, Pt } from '../src/map/types';

let map: MapData, world: CollisionWorld, roads: RoadIndex;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  roads = new RoadIndex(map);
}, 60000);

/** The houses in this part of the city. */
const nearby = (): MapData['buildings'] => map.buildings.filter((b) => b.pts[0][0] > 2400 && b.pts[0][0] < 3120 && b.pts[0][1] < -2050 && b.pts[0][1] > -3420);

/** Points along a closed ring, at most `step` apart. */
function along(ring: readonly Pt[], step = 0.5): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** The first solid thing a body of radius r meets on this way. */
function blocked(pts: readonly Pt[], r: number): string | null {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.4);
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n;
      if (world.collide(x, z, r, groundY(x, z)).hit) return `${x.toFixed(1)}, ${z.toFixed(1)}`;
    }
  }
  return null;
}

describe('Real places round the fort (A.7e)', () => {
  it('nothing new stands in a building, a tree, a pole or on a road', () => {
    const near = nearby();
    const things: Pt[] = [
      ...decode(map.props.trees, 2).map(([x, z]): Pt => [x / 10, z / 10]), ...parkTrees(map).map((t): Pt => [t.x, t.z]),
      ...poleSpots(map).map(([x, z]): Pt => [x, z]), ...cityBoards(map).map((b): Pt => [b.x, b.z]),
    ];
    const bad = new Set<string>();
    for (const { id, parts } of placePlans(map)) for (const p of parts) {
      if (!p.solid) continue;
      const ring = outline(p), where = `${id} ${p.u.toFixed(1)}, ${p.v.toFixed(1)}`;
      const box = Math.max(p.wu, p.wv);
      // Only the houses and roads this part could reach.
      const houses = near.filter((b) => b.pts.some(([x, z]) => Math.hypot(x - p.u, z - p.v) < box + 70));
      const road = roads.nearest(p.u, p.v), roadNear = !road || road.dist - road.hw < box + 1;
      for (const [x, z] of along(ring)) {
        if (houses.some((b) => pointInRing(x, z, b.pts))) bad.add(`${where}: in a building`);
        const r = roadNear ? roads.nearest(x, z) : null;
        if (r && r.dist - r.hw < 0.8) bad.add(`${where}: ${(r.dist - r.hw).toFixed(1)} m from a road`);
      }
      for (const [x, z] of things) if (Math.hypot(x - p.u, z - p.v) < box && (pointInRing(x, z, ring) || along(ring).some(([a, b]) => Math.hypot(a - x, b - z) < 0.45))) bad.add(`${where}: at the tree or pole ${x}, ${z}`);
    }
    expect([...bad]).toEqual([]);
  });

  it('the lots are open ground: no building, tree or pole on them', () => {
    const houses = nearby(), bad: string[] = [];
    for (const { id, patches } of placePlans(map)) for (const { ring, c, lawn } of patches) if (!lawn) for (const [x, z] of along([...ring, ring[0]], 1)) {
      const hit = houses.some((b) => Math.abs(b.pts[0][0] - x) < 80 && Math.abs(b.pts[0][1] - z) < 80 && pointInRing(x, z, b.pts));
      if (hit) bad.push(`${id} ${c.toString(16)} at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    }
    expect(bad).toEqual([]);
  });

  it('you can walk in at every gate and drive into both lots', () => {
    for (const p of REAL_PLACES) expect(blocked([p.gate, [p.gate[0] + 0.01, p.gate[1]]], 0.4), p.id).toBeNull();
    const ways: Record<string, Pt[]> = {
      training: [[2936.8, -3098.6], [2928.5, -3010], [2946, -3004]], grounds: [[2965, -2752], [2968, -2766], [2977, -2800]], kids: [[2553.6, -2251], [2551, -2240], [2553, -2212]],
      coles: [[2835.4, -2777.5], [2822, -2723]], junior: [[2693, -2638], [2712, -2633], [2716, -2606]], school: [[2803, -2428], [2799.5, -2432.5]],
    };
    for (const [id, way] of Object.entries(ways)) expect(blocked(way, 0.45), id).toBeNull();
    expect(blocked([[2641, -2464.2], [2633.2, -2467.6], [2621, -2473], [2607, -2478]], 1.2), 'exhibition').toBeNull();
    expect(blocked([[2767, -3314], [2822, -3314]], 1.4), 'north lot').toBeNull();
  });

  it('the same vehicles wait in the lots for everybody, in their bays', () => {
    const list = spawnParkedVehicles(map, roads, world), spots = lotVehicles(map);
    expect(list.length).toBeLessThan(MAX_SHARED);
    expect(spots).toHaveLength(LOTS.reduce((n, l) => n + l.vehicles.length, 0));
    list.slice(-spots.length - civicVehicles(map).length, -civicVehicles(map).length).forEach((v, i) => {
      expect(v.type).toBe(spots[i].type);
      expect(Math.hypot(v.x - spots[i].x, v.z - spots[i].z), `${v.type} ${i}`).toBeLessThan(0.01);
    });
  });

  it('they drive out of the lots by the way in, on to the road', () => {
    const list = spawnParkedVehicles(map, roads, world).slice(-8 - civicVehicles(map).length, -civicVehicles(map).length);
    const ways: Pt[][] = [[[2612, -2470], [2621, -2473], [2633.2, -2467.6], [2642, -2464]], [[2797, -3314], [2778, -3314], [2765, -3314]]];
    list.forEach((v, i) => {
      const way = ways[i < 5 ? 0 : 1], others = list.slice(i + 1); // the ones before it have left
      let k = 0;
      for (let n = 0; n < 60 * 40 && k < way.length; n++) {
        const [x, z] = way[k], e = Math.atan2(x - v.x, z - v.z) - v.a, turn = Math.atan2(Math.sin(e), Math.cos(e));
        if (Math.hypot(x - v.x, z - v.z) < 4) k++;
        else v.drive(1 / 60, { thr: Math.abs(v.speed) < 4 ? 0.7 : 0, steer: Math.max(-1, Math.min(1, -turn * 2.5)), hand: false }, world, others);
      }
      expect(`${v.type} ${i}: ${k}, now at ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`).toContain(`${v.type} ${i}: ${way.length},`);
    });
  });

  it('has a name board for each place, called Kurnool and what it is, and lists them', () => {
    const texts = new Set(placePlans(map).flatMap((p) => p.plates.map((q) => SIGNS[q.text])));
    expect([...texts].sort()).toEqual([...SIGNS].sort());
    for (const s of SIGNS) {
      expect(s).toMatch(/^Kurnool /);
      expect(s).not.toMatch(/Coles|Kids World|Government|Govt|Municipal/i);
    }
    const listed = buildPlaces(map).map((p) => p.en);
    for (const p of REAL_PLACES) expect(listed).toContain(p.name);
    expect(placeWalls(map).length).toBeGreaterThan(100);
  });
});
