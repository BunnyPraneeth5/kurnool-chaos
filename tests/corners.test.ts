import { describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { bordersOf } from '../src/map/borders';
import { junctionsOf } from '../src/ai/junctions';
import { RoadIndex } from '../src/map/roadIndex';
import type { Pt } from '../src/map/types';
import { pointInRing } from '../src/util/rng';

// Bunny (2026-12-29): no footpath built twice, slim dividers on main roads, and junctions that are
// laid out properly: corners, zebras from kerb to kerb, signals on the footpath.
const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

describe('streets of the real map', () => {
  it('has one footpath, not two on top of each other or in a road', async () => {
    const map = await loadRealMapWithTerrain();
    const b = bordersOf(map);
    const roads = new RoadIndex(map);
    const cells = new Map<string, { x: number; z: number; n: number }[]>();
    let all = 0, doubled = 0, inRoad = 0;
    b.footpaths.forEach((f, n) => {
      if (f.crossing) return;
      for (let i = 1; i < f.l.length; i++) {
        const [x, z] = mid(mid(f.l[i - 1], f.l[i]), mid(f.r[i - 1], f.r[i]));
        if (Math.hypot(f.l[i][0] - f.l[i - 1][0], f.l[i][1] - f.l[i - 1][1]) < 2) continue;
        all++;
        const edge = roads.nearest(x, z);
        if (edge && edge.dist < edge.hw - 0.05) inRoad++;
        const key = `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
        const here = cells.get(key) ?? [];
        // Neighbouring pieces of one footpath have middles more than a metre apart.
        if (here.some((o) => o.n !== n && Math.hypot(o.x - x, o.z - z) < 0.7)) doubled++;
        here.push({ x, z, n });
        cells.set(key, here);
      }
    });
    expect(all).toBeGreaterThan(5000);
    expect(doubled / all).toBeLessThan(0.002);
    expect(inRoad / all).toBeLessThan(0.002);
  }, 60000);

  it('keeps the gardens in the middle of circles off every road', async () => {
    const map = await loadRealMapWithTerrain();
    const ground = map.roads.filter((r) => !r.bridge);
    const bad = new Set<string>();
    for (const is of bordersOf(map).islands) {
      if (is.splitter) continue;
      const c = [0, 1].map((k) => is.ring.reduce((s, p) => s + p[k], 0) / is.ring.length);
      const reach = Math.max(...is.ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
      for (const r of ground) for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
        if (Math.min(ax, bx) > c[0] + reach + 9 || Math.max(ax, bx) < c[0] - reach - 9) continue;
        if (Math.min(az, bz) > c[1] + reach + 9 || Math.max(az, bz) < c[1] - reach - 9) continue;
        const n = Math.ceil(Math.hypot(bx - ax, bz - az));
        for (let k = 0; k <= n; k++) {
          const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
          // The road's edge may touch the kerb; a lane may not run into the garden.
          const into = pointInRing(x, z, is.ring) || is.ring.some((p) => Math.hypot(p[0] - x, p[1] - z) < r.width / 2 - 0.3);
          if (into) bad.add(`${Math.round(c[0])},${Math.round(c[1])} on road ${r.id}`);
        }
      }
    }
    expect([...bad]).toEqual([]);
  }, 60000);

  it('keeps every main road and connecting road divider within 1.3 m', async () => {
    const map = await loadRealMapWithTerrain();
    const main = bordersOf(map).medians.filter((m) => m.style === 'main' || m.style === 'link');
    expect(main.length).toBeGreaterThan(50);
    for (const m of main) m.l.forEach((p, k) => expect(Math.hypot(p[0] - m.r[k][0], p[1] - m.r[k][1])).toBeLessThanOrEqual(1.3));
  }, 60000);

  it('puts zebras over the whole road, stops cars before them and keeps signals out of the road', async () => {
    const map = await loadRealMapWithTerrain();
    const b = bordersOf(map);
    const roads = new RoadIndex(map);
    const list = junctionsOf(map).list;
    let poles = 0, bad = 0;
    for (const j of list) {
      expect(j.zebras.length).toBeGreaterThanOrEqual(2);
      for (const z of j.zebras) {
        for (const m of b.medians) for (const p of m.l) {
          const dx = z.to[0] - z.from[0], dz = z.to[1] - z.from[1], l = Math.hypot(dx, dz);
          const across = ((p[0] - z.from[0]) * dx + (p[1] - z.from[1]) * dz) / l, along = ((p[0] - z.from[0]) * dz - (p[1] - z.from[1]) * dx) / l;
          if (across > 0 && across < l && Math.abs(along) < 1.4) throw new Error(`a divider stands on the zebra at ${z.from}`);
        }
      }
      for (const a of j.approaches) {
        expect(a.back).toBeGreaterThan(3);
        poles++;
        const e = roads.nearest(...a.pole);
        if (e && e.dist < e.hw) bad++;
      }
    }
    expect(bad / poles).toBeLessThan(0.05);
  }, 60000);
});
