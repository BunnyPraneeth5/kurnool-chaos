import * as THREE from 'three';
import { expect, it } from 'vitest';
import { buildGround } from '../src/map/ground';
import { buildParks } from '../src/map/parks';
import { buildRoads } from '../src/map/roads';
import { buildWater } from '../src/map/water';
import { buildWaterways } from '../src/map/waterways';
import { loadRealMapWithTerrain } from './realMap';

// Bunny, 2026-12-30: roads disappeared under the grass, the ground and the water in low places.
// Every square metre of every road on the ground, compared with what is drawn there.

const TILE = 64;

/** Highest drawn point per square metre, only in the tiles that hold road. */
class Heights {
  readonly tiles = new Map<number, Float32Array>();
  constructor(private readonly want: Map<number, Int32Array>) {}
  static key = (i: number, j: number): number => (Math.floor(i / TILE) + 4096) * 8192 + Math.floor(j / TILE) + 4096;
  static at = (i: number, j: number): number => (((i % TILE) + TILE) % TILE) * TILE + (((j % TILE) + TILE) % TILE);
  add(o: THREE.Object3D): this {
    o.updateMatrixWorld(true);
    o.traverse((m) => {
      if (!(m instanceof THREE.Mesh) || m instanceof THREE.InstancedMesh || m.name.includes('skirt') || m.name.includes('walls')) return;
      const p = m.geometry.attributes.position, idx = m.geometry.index;
      for (let t = 0; t < (idx?.count ?? p.count); t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => (idx ? idx.getX(t + k) : t + k));
        const ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c);
        const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
        if (Math.abs(d) < 1e-6) continue;
        const i0 = Math.ceil(Math.min(ax, bx, cx) - 0.5), i1 = Math.floor(Math.max(ax, bx, cx) - 0.5);
        const j0 = Math.ceil(Math.min(az, bz, cz) - 0.5), j1 = Math.floor(Math.max(az, bz, cz) - 0.5);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const k = Heights.key(i, j);
          if (!this.want.has(k)) continue;
          const u = ((bz - cz) * (i + 0.5 - cx) + (cx - bx) * (j + 0.5 - cz)) / d, v = ((cz - az) * (i + 0.5 - cx) + (ax - cx) * (j + 0.5 - cz)) / d, w = 1 - u - v;
          if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
          let tile = this.tiles.get(k);
          if (!tile) this.tiles.set(k, (tile = new Float32Array(TILE * TILE).fill(-1e9)));
          const y = u * p.getY(a) + v * p.getY(b) + w * p.getY(c), q = Heights.at(i, j);
          if (y > tile[q]) tile[q] = y;
        }
      }
    });
    return this;
  }
}

it('draws every road above the ground, the grass and the water', async () => {
  const map = await loadRealMapWithTerrain();
  const want = new Map<number, Int32Array>(); // the road + 1 at every square metre
  map.roads.forEach((road, ri) => {
    if (road.bridge || road.lift || road.tunnel || road.id === -1) return;
    const hw = road.width / 2 - 0.3;
    for (let s = 1; s < road.pts.length; s++) {
      const [a, b] = [road.pts[s - 1], road.pts[s]];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      for (let i = Math.floor(Math.min(a[0], b[0]) - hw); i <= Math.max(a[0], b[0]) + hw; i++) for (let j = Math.floor(Math.min(a[1], b[1]) - hw); j <= Math.max(a[1], b[1]) + hw; j++) {
        const t = ((i + 0.5 - a[0]) * dx + (j + 0.5 - a[1]) * dz) / l2;
        if (t < 0 || t > 1 || Math.hypot(i + 0.5 - a[0] - t * dx, j + 0.5 - a[1] - t * dz) > hw) continue;
        const k = Heights.key(i, j);
        let tile = want.get(k);
        if (!tile) want.set(k, (tile = new Int32Array(TILE * TILE)));
        tile[Heights.at(i, j)] = ri + 1;
      }
    }
  });
  const roads = new Heights(want).add(buildRoads(map));
  const layers = { ground: buildGround(map), grass: buildParks(map), water: buildWater(map), banks: buildWaterways(map) };
  const report: string[] = [];
  for (const [name, mesh] of Object.entries(layers)) {
    const h = new Heights(want).add(mesh);
    const bad: [number, number, number, number][] = [];
    for (const [k, owner] of want) {
      const top = h.tiles.get(k), road = roads.tiles.get(k);
      if (!top || !road) continue;
      for (let q = 0; q < owner.length; q++) {
        // 1.5 cm: the road is drawn with an offset towards the eye, so that much never shows.
        if (!owner[q] || road[q] < -1e8 || top[q] - road[q] < 0.015) continue;
        bad.push([top[q] - road[q], (Math.floor(k / 8192) - 4096) * TILE + Math.floor(q / TILE), ((k % 8192) - 4096) * TILE + (q % TILE), owner[q] - 1]);
      }
    }
    bad.sort((p, q) => q[0] - p[0]);
    const spots: typeof bad = [];
    for (const b of bad) if (spots.length < 12 && spots.every((s) => Math.hypot(s[1] - b[1], s[2] - b[2]) > 80)) spots.push(b);
    if (bad.length) report.push(`${name}: ${bad.length} m2, ${spots.map(([o, i, j, r]) => `${o.toFixed(2)} at ${i},${j} (${map.roads[r].kind} ${map.roads[r].width})`).join('; ')}`);
  }
  expect(report).toEqual([]);
}, 120000);
