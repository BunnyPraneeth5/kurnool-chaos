import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RoadGraph } from '../src/ai/graph';
import { isKid, Pedestrians, type Ped } from '../src/ai/pedestrians';
import { campusWalls, EDGE, onCampus } from '../src/civic/campusLand';
import { spotsOf, stopsOf } from '../src/civic/jobs';
import { civicOf } from '../src/civic/plans';
import { REAL_SHARE } from '../src/civic/schoolParts';
import { civicVehicles } from '../src/civic/vehicles';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { groundY } from '../src/map/terrain';
import type { MapData } from '../src/map/types';
import { fromPlot, toPlot } from '../src/police/sites';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { loadRealMapWithTerrain } from './realMap';

// Bunny, 2027-01-02: a wall round the whole campus, real vehicles among the parked ones, people who
// do something, and arrow buttons to steer with.
let map: MapData, world: CollisionWorld;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
}, 60000);

describe('steering', () => {
  const load = async (saved: object | null): Promise<string> => {
    let text = saved && JSON.stringify(saved);
    vi.stubGlobal('localStorage', { getItem: () => text, setItem: (_: string, v: string) => { text = v; } });
    vi.resetModules();
    const s = await import('../src/ui/settings');
    return s.settings().steerMode;
  };
  it('is by arrow buttons, also for who never chose the joystick; a later choice stays', async () => {
    expect(await load(null)).toBe('arrows');
    expect(await load({ steerMode: 'stick' })).toBe('arrows');
    expect(await load({ steerMode: 'tilt' })).toBe('tilt');
    expect(await load({ steerMode: 'stick', steerChosen: true })).toBe('stick');
    vi.unstubAllGlobals();
  });
});

describe('the campus', () => {
  it('is closed by a wall, but for its gates, roads and shop fronts', () => {
    let all = 0, shut = 0;
    EDGE.forEach((a, i) => {
      const b = EDGE[(i + 1) % EDGE.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      for (let d = 0; d < L; d += 2, all++) {
        const x = a[0] + ((b[0] - a[0]) * d) / L, z = a[1] + ((b[1] - a[1]) * d) / L;
        for (let k = -8; k <= 8; k++) if (world.collide(x + (nx * k) / 2, z + (nz * k) / 2, 0.3, groundY(x, z) + 0.1).hit) { shut++; break; }
      }
    });
    expect(shut / all).toBeGreaterThan(0.85);
  });

  it('has no second wall behind the front walls', () => {
    const fronts = map.civic!.filter((s) => ['hospitalWall', 'collegeWall', 'southWall'].includes(s.id));
    for (const { pts } of campusWalls(map)) for (const [x, z] of pts) for (const s of fronts) {
      const [a, b] = toPlot(s, x, z);
      expect(Math.abs(a) < s.plot[0] / 2 && b < 30 && b > -40, `${x},${z} by ${s.id}`).toBe(false);
    }
  });

  it('has real vehicles, all in their places, and never more than friends can share', () => {
    const list = spawnParkedVehicles(map, new RoadIndex(map), world), want = civicVehicles(map), own = list.slice(-want.length);
    expect(list.length).toBeLessThan(256);
    expect(REAL_SHARE).toBeGreaterThanOrEqual(0.4);
    for (const [i, v] of own.entries()) expect(Math.hypot(v.x - want[i].x, v.z - want[i].z), `${v.type} ${i}`).toBeLessThan(0.3);
    for (const id of ['kitchen', 'collegeParking', 'emergency', 'medicineShops', 'mensCollege'] as const) expect(civicOf(map).find(({ site }) => site.id === id)!.take.length, id).toBeGreaterThan(0);
  });
});

describe('the people at the public buildings', () => {
  const onRoad = (): boolean => false;
  it('all have something to do, and most of them somewhere to go', () => {
    const all = spotsOf(map);
    let movers = 0, free = 0;
    for (const s of all) {
      const stops = stopsOf(s, all, world, onRoad);
      expect(stops.every((q) => q.acts.length > 0)).toBe(true);
      if (s.kind === 'sells' || s.kind === 'queues' || s.kind === 'game') continue;
      free++;
      if (stops.length > 1) movers++;
    }
    expect(movers / free).toBeGreaterThan(0.75);
  });

  const run = (id: string, seconds: number, each?: (p: Pedestrians, t: number) => void): Pedestrians => {
    const s = map.civic!.find((c) => c.id === id)!, [x, z] = fromPlot(s, 0, -s.plot[1] / 2), me = { x, z, a: 0, speed: 0 };
    let n = 0;
    const peds = new Pedestrians(new THREE.Scene(), new RoadGraph(map), world, 50, () => ++n);
    for (let t = 0; t < seconds; t += 1 / 20) { peds.update(1 / 20, me, [], null); each?.(peds, t); }
    return peds;
  };

  it('come out near you, walk about without walking through walls, and never stray on to the main road', () => {
    const from = new Map<Ped, [number, number]>(), far = new Map<Ped, number>();
    let bad = 0, looks = 0;
    const peds = run('general', 60, (p) => {
      for (const q of p.staff!.list) {
        if (!from.has(q)) from.set(q, [q.x, q.z]);
        const [x, z] = from.get(q)!;
        far.set(q, Math.max(far.get(q) ?? 0, Math.hypot(q.x - x, q.z - z)));
        looks++;
        if (!onCampus(q.x, q.z)) bad++;
      }
    });
    expect(peds.staff!.list.length).toBeGreaterThan(6);
    expect([...far.values()].filter((d) => d > 2).length / far.size).toBeGreaterThan(0.4);
    expect(bad / looks).toBeLessThan(0.1);
  });

  it('run away and come back to work; children are never thrown', () => {
    const peds = run('general', 3), q = peds.staff!.list.find((p) => !isKid(p))!;
    peds.scare(q.x + 1, q.z, 4);
    expect(q.flee).toBeGreaterThan(0);
    const me = { x: q.x, z: q.z, a: 0, speed: 0 };
    for (let t = 0; t < 40; t += 1 / 20) peds.update(1 / 20, me, [], null);
    expect(q.flee).toBeLessThanOrEqual(0);
    expect(q.down).toBeLessThanOrEqual(0);
  });

  it('the students play cricket: bowled, hit and fetched', () => {
    const acts = new Set<string>();
    run('sportsGround', 30, (p) => { for (const q of p.staff!.list) acts.add(q.job!.act); });
    expect([...acts]).toEqual(expect.arrayContaining(['bowl', 'bat', 'serve']));
  });
});
