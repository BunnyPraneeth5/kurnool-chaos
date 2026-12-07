import type { MapData, Pt } from './types';
import { STYLE } from './buildingStyle';
import { RoadIndex } from './roadIndex';
import { groundY, lowestGround } from './terrain';
import { pointInRing } from '../util/rng';

// Review samples on the committed footprints. A coordinate identifies the first
// point of the footprint and the third number selects its street-facing edge.
const streets = [
  { kind: 'old', center: [3587, -2971], style: STYLE.old, faces: [
    [3572.9, -2983.4, 2], [3578.1, -2976.7, 2], [3583.4, -2979.7, 2],
    [3588.5, -2978, 2], [3592, -2970.1, 3], [3597, -2948.2, 1],
  ] },
  { kind: 'colony', center: [2628, -343.4], style: STYLE.colony, faces: [
    [2597.6, -353.1, 1], [2618.6, -336.7, 1], [2632.6, -361.5, 3],
  ] },
  { kind: 'market', center: [2067, -2198], style: STYLE.market, faces: [
    [2047.6, -2193.8, 0], [2053.4, -2195.3, 0], [2059.1, -2197, 0], [2064.3, -2197.6, 0],
    [2086.1, -2206.2, 0], [2090.9, -2205.7, 0], [2095.5, -2207, 0],
  ] },
] as const;

export interface SamplePanel {
  a: Pt;
  b: Pt;
  normal: Pt;
  bottom: number;
  top: number;
  tile: number;
  row: 'wood' | 'worn' | 'porch' | 'shop' | 'terrace';
}

interface Solid {
  ring: Pt[];
  bottom: number;
  top: number;
  color: number;
  walk?: boolean;
  tank?: Pt;
}

interface SampleStreet {
  kind: typeof streets[number]['kind'];
  center: readonly [number, number];
  panels: SamplePanel[];
  solids: Solid[];
}

const cache = new WeakMap<MapData, SampleStreet[]>();

/** Slab test in the feature's own axes, expanded by a conservative paved-road margin. */
function roadClear(roads: RoadIndex, x: number, z: number, ux: number, uz: number, width: number, depth: number): boolean {
  for (const seg of roads.segs) {
    const r = Math.hypot(width, depth) / 2 + seg.hw + 1;
    if (x < Math.min(seg.ax, seg.bx) - r || x > Math.max(seg.ax, seg.bx) + r ||
        z < Math.min(seg.az, seg.bz) - r || z > Math.max(seg.az, seg.bz) + r) continue;
    const margin = seg.hw + 0.8;
    const ax = seg.ax - x, az = seg.az - z, bx = seg.bx - x, bz = seg.bz - z;
    let start = 0, end = 1;
    for (const [a, b, limit] of [
      [ax * ux + az * uz, bx * ux + bz * uz, width / 2 + margin],
      [ax * uz - az * ux, bx * uz - bz * ux, depth / 2 + margin],
    ]) {
      if (Math.abs(b - a) < 1e-8) {
        if (Math.abs(a) > limit) { start = 1; end = 0; }
        continue;
      }
      const lo = (-limit - a) / (b - a), hi = (limit - a) / (b - a);
      start = Math.max(start, Math.min(lo, hi));
      end = Math.min(end, Math.max(lo, hi));
    }
    if (start <= end) return false;
  }
  return true;
}

export function buildingSamples(map: MapData): SampleStreet[] {
  const prior = cache.get(map);
  if (prior) return prior;
  const roads = new RoadIndex(map);
  const result = streets.map((street): SampleStreet => {
    const panels: SamplePanel[] = [], solids: Solid[] = [];
    for (const [index, [x, z, edge]] of street.faces.entries()) {
      const i = map.buildings.findIndex(b => b.style === street.style && b.pts[0][0] === x && b.pts[0][1] === z);
      if (i === -1) continue;
      const b = map.buildings[i];
      const a = b.pts[edge], c = b.pts[(edge + 1) % b.pts.length];
      const dx = c[0] - a[0], dz = c[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 2) continue;
      const ux = dx / len, uz = dz / len;
      const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
      const side = pointInRing(mx + uz * 0.16, mz - ux * 0.16, b.pts) ? -1 : 1;
      const nx = uz * side, nz = -ux * side;
      const base = lowestGround(b.pts);
      const roof = base + b.h + (i % 7) * 0.03;
      const roofBand = b.h >= 6 ? 0.5 : 0;
      const at = (u: number, d: number): Pt => [a[0] + ux * u + nx * d, a[1] + uz * u + nz * d];
      const panel = (u: number, v: number, bottom: number, top: number, row: SamplePanel['row'], tile: number): void => {
        const ends = [at(u, 0.035), at(v, 0.035)] as const;
        panels.push({ a: ends[side === 1 ? 1 : 0], b: ends[side === 1 ? 0 : 1], normal: [nx, nz], bottom, top, tile: tile % 8, row });
      };
      const solid = (u: number, d: number, w: number, l: number, bottom: number, top: number, color: number, walk = false): void => {
        const [cx, cz] = at(u, d);
        if (!roadClear(roads, cx, cz, ux, uz, w, l)) return;
        const ring = [at(u - w / 2, d - l / 2), at(u + w / 2, d - l / 2), at(u + w / 2, d + l / 2), at(u - w / 2, d + l / 2)];
        solids.push({ ring, bottom, top, color, walk });
      };
      if (street.kind === 'old') {
        const floor = (roof - base - roofBand) / (b.h >= 7.4 ? 3 : 2);
        for (let j = 0; base + floor * (j + 1) <= roof - roofBand + 0.01; j++) {
          panel(0.045, len - 0.045, base + floor * j, base + floor * (j + 1), j === 0 ? 'wood' : 'worn', index + j);
        }
        if (index % 3 !== 1) {
          const u = len * 0.57, w = Math.min(2.75, len - 0.32);
          solid(u, 0.32, w, 0.65, base + floor - 0.17, base + floor, 0xaf8a73, true);
          solid(u, 0.60, w, 0.09, base + floor, base + floor + 0.51, 0x805041);
          for (const end of [-1, 1]) solid(u + end * (w - 0.1) / 2, 0.31, 0.09, 0.61, base + floor, base + floor + 0.51, 0x805041);
        }
      } else if (street.kind === 'colony') {
        if (b.gate === undefined) continue;
        panel(0.045, len - 0.045, base, base + 2.85, 'porch', index);
        panel(0.045, len - 0.045, base + 2.85, roof - roofBand, 'terrace', index);
        const u = len * (index === 0 ? 0.53 : 0.51), w = Math.min(len * 0.77, 4.8);
        const [gx, gz] = at(u, 0.65);
        const foot = groundY(gx, gz);
        solid(u, 0.31, w, 0.63, foot - 0.12, foot + 0.62, 0xba886c, true);
        for (let step = 0; step < 3; step++) {
          const d = 1.27 - step * 0.21;
          solid(u - w * 0.21, d, w * 0.53, 0.218, foot - 0.10, foot + (step + 1) * 0.155, 0xe0b28f, true);
        }
        solid(u, 0.28, w + 0.18, 0.59, foot + 2.55, foot + 2.67,
          [0x916557, 0x637c70, 0x9e7356][index]);
        solid(u + w * 0.23, 0.14, w * 0.39, 0.32, foot + 0.62, foot + 0.98, 0x8a6654);
        const t = at(len * 0.58, -1.25);
        if (index !== 0 && pointInRing(...t, b.pts)) {
          const ring = [at(len * 0.58 - 0.58, -1.83), at(len * 0.58 + 0.58, -1.83),
            at(len * 0.58 + 0.58, -0.67), at(len * 0.58 - 0.58, -0.67)];
          if (ring.every(p => pointInRing(...p, b.pts))) solids.push({ ring, bottom: roof, top: roof + 1.12, color: 0x2d3341, tank: t });
        }
      } else {
        const count = Math.max(1, Math.round(len / 4.1));
        for (let k = 0; k < count; k++) {
          const u = len * k / count, v = len * (k + 1) / count, h = Math.min(3.12, b.h - 0.1);
          panel(u + 0.03, v - 0.03, base, base + h, 'shop', index + k);
          const awningBottom = base + h - 0.99;
          const streetY = Math.max(groundY(...at(u + 0.15, 0.65)), groundY(...at(v - 0.15, 0.65)));
          if ((index + k) % 3 !== 2 && awningBottom >= streetY + 2.1) {
            solid((u + v) / 2, 0.34, v - u - 0.2, 0.69, awningBottom, awningBottom + 0.11,
              [0x96463d, 0x2f7066, 0xb97940, 0x36556f][(index + k) % 4]);
          }
        }
      }
    }
    return { kind: street.kind, center: street.center, panels, solids };
  });
  cache.set(map, result);
  return result;
}
