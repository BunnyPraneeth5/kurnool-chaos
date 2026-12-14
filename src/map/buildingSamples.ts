import type { Building, MapData, Pt } from './types';
import { STYLE, compoundWall } from './buildingStyle';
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
    [2047.6, -2193.8, 0], [2053.4, -2195.3, 0], [2059.1, -2197, 0], [2064.3, -2197.6, 0], [2064.3, -2197.6, 1],
    [2086.1, -2206.2, 0], [2090.9, -2205.7, 0], [2095.5, -2207, 0],
  ] },
  { kind: 'rajvihar', center: [1969, -2177], style: STYLE.market, faces: [
    [1995.7, -2212.1, 1], [1996.6, -2212.5, 2], [1912.8, -2130.9, 1], [1966.9, -2201.9, 1],
  ] },
] as const;

// Eight open bays and four closed shutters. The sign index stays independent of the display.
const marketDisplays = [0, 1, 6, 3, 7, 2, 1, 6, 7, 1, 2, 5] as const;

export interface SamplePanel {
  host: Building;
  edge: number;
  a: Pt;
  b: Pt;
  normal: Pt;
  bottom: number;
  top: number;
  tile: number;
  row: 'wood' | 'worn' | 'porch' | 'shop' | 'terrace' | 'balcony' | 'sign';
}

interface Solid {
  ring: Pt[];
  bottom: number;
  top: number;
  color: number;
  walk?: boolean;
  tank?: Pt;
  fixed?: boolean;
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
    const awnings: (() => boolean)[] = [];
    let shop = 0;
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
      const roofBand = roof - base >= 6 ? 0.5 : 0;
      const at = (u: number, d: number): Pt => [a[0] + ux * u + nx * d, a[1] + uz * u + nz * d];
      const panel = (u: number, v: number, bottom: number, top: number, row: SamplePanel['row'], tile: number): void => {
        const ends = [at(u, 0), at(v, 0)] as const;
        panels.push({ host: b, edge, a: ends[side === 1 ? 1 : 0], b: ends[side === 1 ? 0 : 1], normal: [nx, nz], bottom, top, tile: row === 'sign' ? tile : tile % 8, row });
      };
      const solid = (u: number, d: number, w: number, l: number, bottom: number, top: number, color: number, walk = false, fixed = false): boolean => {
        const [cx, cz] = at(u, d);
        if (!roadClear(roads, cx, cz, ux, uz, w, l)) return false;
        const ring = [at(u - w / 2, d - l / 2), at(u + w / 2, d - l / 2), at(u + w / 2, d + l / 2), at(u - w / 2, d + l / 2)];
        solids.push({ ring, bottom, top, color, walk, fixed });
        return true;
      };
      const balcony = (u: number, w: number, y: number, color: number): boolean => {
        if (!solid(u, 0.35, w, 0.70, y - 0.09, y, color, true)) return false;
        const metal = 0x51423a;
        solid(u, 0.65, w, 0.065, y + 0.61, y + 0.675, metal);
        for (const end of [-1, 1]) {
          solid(u + end * (w - 0.09) / 2, 0.34, 0.065, 0.61, y + 0.61, y + 0.675, metal);
        }
        const posts = Math.ceil(w / 0.32);
        for (let post = 0; post <= posts; post++) {
          solid(u + (post / posts - 0.5) * (w - 0.10), 0.65, 0.041, 0.05, y, y + 0.61, metal);
        }
        return true;
      };
      if (street.kind === 'old') {
        const floors = b.h >= 7.4 ? 3 : 2;
        const floor = (roof - base - roofBand) / floors;
        const y = base + floor;
        const front = at(len / 2, 0.65);
        const hasBalcony = index % 3 !== 1 && y - 0.09 >= groundY(...front) + 2.12 &&
          balcony(len * 0.50, Math.min(2.75, len - 0.32), y, 0xb69076);
        for (let j = 0; j < floors; j++) {
          const row = j === 0 ? 'wood' : j === 1 && hasBalcony ? 'balcony' : 'worn';
          panel(0, len, base + floor * j, base + floor * (j + 1), row, j === floors - 1 ? index + 4 : index);
        }
      } else if (street.kind === 'colony') {
        if (b.gate === undefined) continue;
        panel(0, len, base, base + 2.85, 'porch', index);
        const covered = balcony(len * 0.55, Math.min(3.25, len - 0.42), base + 2.85, 0xc6a58b);
        panel(0, len, base + 2.85, roof - roofBand, covered ? 'balcony' : 'terrace', index);
        const walls = compoundWall(b);
        if (walls) {
          const [perimeter] = walls;
          const [a0, a1] = b.pts[edge];
          const a = perimeter[0], e = perimeter[perimeter.length - 1];
          const length = Math.hypot(e[0] - a[0], e[1] - a[1]);
          if (length > 2.8) for (const [post, other] of [[a, e], [e, a]]) {
            const gx = post[0] + (post[0] - other[0]) / length * 0.16;
            const gz = post[1] + (post[1] - other[1]) / length * 0.16;
            const u = (gx - a0) * ux + (gz - a1) * uz;
            const d = (gx - a0) * nx + (gz - a1) * nz;
            const y = groundY(gx, gz);
            if (!solid(u, d, 0.30, 0.29, y, y + 1.75, 0x96725e, false, true)) continue;
            // Hang short open leaves inside the courtyard, beside the original gap.
            const tx = (e[0] - a[0]) / length, tz = (e[1] - a[1]) / length;
            const inside = (mx - gx) * -tz + (mz - gz) * tx >= 0 ? 1 : -1;
            const leaf = (start: number, end: number, bottom: number, top: number): void => {
              const walk = (along: number, across: number): Pt => [
                gx - tz * along * inside + tx * across, gz + tx * along * inside + tz * across,
              ];
              const [cx, cz] = walk((start + end) / 2, 0);
              if (!roadClear(roads, cx, cz, -tz, tx, end - start, 0.055)) return;
              solids.push({ ring: [walk(start, -0.0275), walk(end, -0.0275), walk(end, 0.0275), walk(start, 0.0275)],
                bottom: y + bottom, top: y + top, color: 0x436358, fixed: true });
            };
            leaf(0.12, 0.90, 0.17, 0.23);
            leaf(0.12, 0.90, 1.36, 1.42);
            for (const offset of [0.22, 0.43, 0.64, 0.84]) leaf(offset, offset + 0.06, 0.23, 1.36);
          }
        }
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
          if (ring.every(p => pointInRing(...p, b.pts))) solids.push({ ring, bottom: roof, top: roof + 1.12, color: 0x2d3341, tank: t, fixed: true });
        }
      } else if (street.kind === 'rajvihar') {
        // Reuse the existing hotel footprint. Its upper floors and entry sign
        // are supplied by the landmark model, so stop below the first sill.
        const hotel = index === 3;
        const marketBlock = index < 2 || hotel;
        const bays = marketBlock ? Math.max(2, Math.round(len / 5)) : 1;
        const top = base + Math.min(3.3, (roof - base - roofBand) * (marketBlock ? 0.48 : 1));
        const signBottom = top - (hotel ? 0.82 : 0.65);
        for (let bay = 0; bay < bays; bay++) {
          const u = len * bay / bays, v = len * (bay + 1) / bays;
          const sign = hotel ? bay % 12 : marketBlock ? 13 + (index + bay) % 3 : 12;
          panel(u, v, base, signBottom, 'shop', marketBlock ? marketDisplays[bay % marketDisplays.length] : 4);
          panel(u, v, signBottom, top, 'sign', sign);
          if (!marketBlock) continue;
          const mid = (u + v) / 2;
          const canvas = [0xa33d32, 0x26756a, 0xd58b33, 0x34537a][bay % 4];
          const shade = Math.max(signBottom, groundY(...at(mid, 1)) + 2.5);
          if (shade < top - 0.42) {
            solid(mid, 0.48, v - u - 0.14, 0.98, shade - 0.12, shade, canvas, false, true);
            solid(mid, 0.94, v - u - 0.14, 0.08, shade - 0.20, shade, canvas, false, true);
          }
          solid(u + 0.09, 0.09, 0.18, 0.2, base, top, 0xe6d6b9, false, true);
          if (hotel) continue;
          const upper = roof - roofBand;
          const breakY = (upper + top) / 2;
          const tile = bay === 1 ? 4 : 5 + (index + bay) % 3;
          panel(u, v, top, breakY, 'terrace', tile);
          panel(u, v, breakY, upper, 'terrace', tile);
        }
      } else {
        const count = Math.max(1, Math.round(len / 4.1));
        for (let k = 0; k < count; k++) {
          const u = len * k / count, v = len * (k + 1) / count;
          const h = Math.min(3.34, roof - base - roofBand);
          const band = base + h - 0.62;
          const tile = shop++;
          panel(u, v, base, band, 'shop', marketDisplays[tile]);
          panel(u, v, band, base + h, 'sign', tile);
          const awningTop = band - 0.23;
          const awningBottom = awningTop - 0.10;
          const streetY = Math.max(groundY(...at(u + 0.15, 0.65)), groundY(...at(v - 0.15, 0.65)));
          if (edge === 0 && awningBottom >= streetY + 2.12) {
            awnings.push(() => solid((u + v) / 2, 0.31, v - u - 0.16, 0.63, awningBottom, awningTop,
              [0xc35443, 0x39877a, 0xe0a948, 0x456e9a][tile % 4]));
          }
        }
      }
    }
    let awningCount = 0;
    const ordered = [...awnings.filter((_, i) => i % 2 === 0), ...awnings.filter((_, i) => i % 2 === 1)];
    for (const add of ordered) {
      if (awningCount >= Math.round(shop / 2)) break;
      if (add()) awningCount++;
    }
    return { kind: street.kind, center: street.center, panels, solids };
  });
  cache.set(map, result);
  return result;
}
