import { beforeAll, describe, expect, it } from 'vitest';
import { CollisionWorld } from '../src/map/collision';
import type { MapData, Pt } from '../src/map/types';
import { RoadGraph } from '../src/ai/graph';
import { Footpaths } from '../src/ai/footpaths';
import { loadRealMapWithTerrain } from './realMap';

// Divided main roads are two one-way carriageways side by side: nobody walks on the divider
// between them (only on the outer footpaths).

/** Closest point on a polyline, the direction of the segment it is on, and whether it is the polyline's very end. */
function closest(pts: Pt[], x: number, z: number): { x: number; z: number; d: number; ux: number; uz: number; end: boolean } {
  let best = { x: 0, z: 0, d: Infinity, ux: 0, uz: 0, end: false };
  for (let k = 1; k < pts.length; k++) {
    const dx = pts[k][0] - pts[k - 1][0], dz = pts[k][1] - pts[k - 1][1];
    const l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - pts[k - 1][0]) * dx + (z - pts[k - 1][1]) * dz) / l2));
    const cx = pts[k - 1][0] + t * dx, cz = pts[k - 1][1] + t * dz;
    const d = Math.hypot(x - cx, z - cz);
    if (d < best.d) best = { x: cx, z: cz, d, ux: dx / Math.sqrt(l2), uz: dz / Math.sqrt(l2), end: (k === 1 && t === 0) || (k === pts.length - 1 && t === 1) };
  }
  return best;
}

describe('footpaths on divided roads', () => {
  let map: MapData, graph: RoadGraph, paths: Footpaths;
  beforeAll(async () => {
    map = await loadRealMapWithTerrain();
    graph = new RoadGraph(map);
    const world = new CollisionWorld(map);
    paths = new Footpaths(graph, (x, z) => {
      const r = world.collide(x, z, 0.35, world.heightAt(x, z, -1e9) + 0.3);
      return { x: r.x, z: r.z };
    });
  }, 60000);

  it('no walking point lies between the two carriageways of a divided road', () => {
    let twinEdges = 0, between = 0, outer = 0;
    const bad: string[] = [];
    map.graph.edges.forEach((e, ei) => {
      const road = map.roads[e.road];
      if (!road.oneway || !paths.walkable(ei)) return;
      const mine = road.pts.slice(e.i0, e.i1 + 1);
      let twin = false;
      for (const side of [1, -1]) {
        for (const foot of paths.feet(ei, side)) {
          for (const [x, z] of foot.pts) {
            const a = closest(mine, x, z);
            if (a.end) continue; // beside a junction, not beside a median
            for (const o of graph.edgesNear(x, z, 20)) {
              const oe = map.graph.edges[o];
              const other = map.roads[oe.road];
              if (oe.road === e.road || !other.oneway || other.lift || other.bridge) continue;
              const b = closest(other.pts.slice(oe.i0, oe.i1 + 1), x, z);
              // The other carriageway: runs the opposite way, parallel, close.
              if (b.end || b.d > 18 || a.ux * b.ux + a.uz * b.uz > -0.95) continue;
              twin = true;
              // The point is between the two centrelines.
              if ((x - a.x) * (b.x - x) + (z - a.z) * (b.z - z) > 0) {
                between++;
                if (bad.length < 5) bad.push(`road ${road.id} edge ${ei} at ${x.toFixed(1)},${z.toFixed(1)}`);
              } else outer++;
            }
          }
        }
      }
      if (twin) twinEdges++;
    });
    // The test really looks at divided roads, and they keep their outer footpaths.
    expect(twinEdges).toBeGreaterThan(10);
    expect(outer).toBeGreaterThan(50);
    expect(bad).toEqual([]);
    expect(between).toBe(0);
  }, 120000);

  it('keeps both footpaths of ordinary two-way streets', () => {
    let both = 0;
    map.graph.edges.forEach((e, ei) => {
      if (map.roads[e.road].oneway || !paths.walkable(ei) || e.len < 40) return;
      if (paths.feet(ei, 1).length && paths.feet(ei, -1).length) both++;
    });
    expect(both).toBeGreaterThan(200);
  }, 120000);
});
