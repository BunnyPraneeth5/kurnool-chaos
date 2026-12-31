import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { decode, poleSpots } from '../src/map/props';
import { groundY } from '../src/map/terrain';
import { policeStations } from '../src/map/police';
import { stationsOf } from '../src/map/stationPlans';
import { fromPlot, onPlot } from '../src/police/sites';
import type { MapData } from '../src/map/types';

// The 8 police stations (A.15b) on the real map: each has its own free plot, and after an arrest
// you can walk out to the road.
let map: MapData, world: CollisionWorld, roads: RoadIndex;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  world = new CollisionWorld(map);
  roads = new RoadIndex(map);
}, 60000);

describe('police stations', () => {
  it('are 8, with the big town ones, the bungalows and the lane ones', () => {
    expect(policeStations(map).length).toBe(8);
    const n = { town: 0, bungalow: 0, lane: 0 };
    for (const s of map.stations!) n[s.style]++;
    expect(n).toEqual({ town: 3, bungalow: 2, lane: 3 });
  });

  it('stand clear of houses, trees, poles and roads', () => {
    const faults: string[] = [];
    for (const s of map.stations!) {
      const near = map.buildings.filter((b) => Math.hypot(b.pts[0][0] - s.x, b.pts[0][1] - s.z) < 200);
      expect(near.length).toBeGreaterThan(0);
      for (const b of near) for (const p of b.pts) if (onPlot(s, ...p)) faults.push(`${s.name}: a house at ${p}`);
      for (const [x, z] of decode(map.props.trees, 2)) if (onPlot(s, x / 10, z / 10, 1)) faults.push(`${s.name}: a tree`);
      for (const p of poleSpots(map)) if (onPlot(s, ...p)) faults.push(`${s.name}: a pole at ${p}`);
      const [w, d] = s.plot;
      for (let x = -w / 2; x <= w / 2; x++) for (let z = 0; z >= -d; z--) {
        const r = roads.nearest(...fromPlot(s, x, z));
        if (r && r.dist <= r.hw) faults.push(`${s.name}: a road at ${x}, ${z}`);
      }
    }
    expect(faults).toEqual([]);
  });

  it('let you walk out to the road after an arrest', () => {
    for (const s of policeStations(map)) {
      let { x, z } = s;
      const g = groundY(x, z);
      expect(world.collide(x, z, 0.3, g).hit, `${s.name}: stuck at the gate`).toBe(false);
      let out = false;
      for (let i = 0; i < 40 && !out; i++) {
        x += Math.sin(s.a) * 0.5;
        z += Math.cos(s.a) * 0.5;
        expect(world.collide(x, z, 0.3, groundY(x, z)).hit, `${s.name}: blocked ${(i + 1) / 2} m out`).toBe(false);
        const r = roads.nearest(x, z);
        out = !!r && r.dist < r.hw;
      }
      expect(out, `${s.name}: no road in front`).toBe(true);
    }
  });

  it('are solid, and light enough for phones', () => {
    for (const { site, plan } of stationsOf(map).list) {
      const [x, z] = fromPlot(site, plan.foot[0], -site.plot[1] + 3);
      const [fx, fz] = fromPlot(site, plan.foot[0], plan.foot[1] - 1);
      expect(world.collide(x, z, 30, groundY(x, z)).hit).toBe(true);
      expect(Number.isFinite(world.heightAt(fx, fz, groundY(fx, fz) + 0.5, true))).toBe(true);
      const tris = [plan.house, plan.yard].reduce((n, k) => n + [k.body(), k.boards(), k.panes()].reduce((m, g) => m + (g ? (g.index?.count ?? g.attributes.position.count) / 3 : 0), 0), 0);
      expect(tris).toBeLessThan(20000);
    }
  });
});
