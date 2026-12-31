import { roadOffsets, roadSectionCount } from './roadRibbon.mjs';
import * as THREE from 'three';
import { surface as made } from '../world/surfaces';
import { junctionsOf, ZEBRA } from '../ai/junctions';
import type { MapData, Pt } from './types';
import { hasRajStreet, rajPoint } from './rajStreet';
import { FlatMeshBuilder, SolidMeshBuilder, drapePolygon } from './meshBuilder';
import { groundY } from './terrain';
import type { Road } from './types';

// Road ribbons merged per 500 m chunk so the renderer can cull off-screen chunks
// while keeping draw calls low on phones.
// Bigger roads sit slightly higher so they draw over smaller ones where they overlap.
export const ROAD_CHUNK = 500; // roads are light; buildings use 250 m chunks
const BRIDGE_LIFT = 0.5;
const DISC_SEGMENTS = 12;

interface RoadStyle {
  y: number;
  color: number;
}
// Bigger roads are lighter so the main routes read clearly from above.
/** Highways, main roads and the surfaces between them. */
export const ASPHALT = 0x5e5d64;
const STYLE: Record<string, RoadStyle> = {
  service: { y: 0.08, color: 0x5d5a5e },
  living_street: { y: 0.08, color: 0x5d5a5e },
  residential: { y: 0.1, color: 0x625f64 },
  unclassified: { y: 0.1, color: 0x625f64 },
  road: { y: 0.1, color: 0x625f64 },
  tertiary: { y: 0.12, color: 0x6a676c },
  tertiary_link: { y: 0.12, color: 0x6a676c },
  secondary: { y: 0.14, color: 0x716e73 },
  secondary_link: { y: 0.14, color: 0x716e73 },
  primary: { y: 0.16, color: 0x77747a },
  primary_link: { y: 0.16, color: 0x77747a },
  trunk: { y: 0.16, color: 0x7a777d },
  trunk_link: { y: 0.16, color: 0x7a777d },
};
const BRIDGE_COLOR = 0x8d8a8e;
const DEFAULT_STYLE = STYLE.residential;

export function roadStyle(kind: string): RoadStyle {
  return STYLE[kind] ?? DEFAULT_STYLE;
}

/** Height of a road's surface, including the bridge lift. */
export function roadY(kind: string, bridge: boolean): number {
  return roadStyle(kind).y + (bridge ? BRIDGE_LIFT : 0);
}


// The terrain grid includes the steep drop into the river at the mapped deck
// ends. Sample stable ground 36 m inland on the NH44 bearing on both banks.
// Both sides of each join use exactly the same point, even on a slight bend.
const riverDecks = new Set([240045243, 293501825]);
export const riverApproaches = new Set([240043687, 375633684, 1427243650, 1427243661]);
function bankHeight([x, z]: Pt): number {
  const sign = z < -5800 ? 1 : -1;
  return Math.max(groundY(x, z), groundY(x + sign * 14.4, z - sign * 33));
}

/**
 * A road's points and its surface height at each. Roads follow the
 * ground; bridges run straight from the ground at one end to the ground at the other.
 */
export function roadProfile(road: Road): { pts: Pt[]; y: number[] } {
  const layer = roadY(road.kind, road.bridge);
  const approach = riverApproaches.has(road.id);
  const pts: Pt[] = [];
  const lift: number[] = [];
  // Extra points along the ribbons, carrying the flyover lift along linearly.
  road.pts.forEach((b, i) => {
    const lb = road.lift?.[i] ?? 0;
    if (i) {
      const a = road.pts[i - 1];
      const la = road.lift?.[i - 1] ?? 0;
      const n = roadSectionCount(a, b) * (approach || (road.bridge && road.lift) || la !== lb ? 2 : 1);
      for (let k = 1; k < n; k++) {
        pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
        lift.push(la + ((lb - la) * k) / n);
      }
    }
    pts.push(b);
    lift.push(lb);
  });
  if (approach) {
    const bank = road.id === 240043687 || road.id === 1427243650 ? pts[0] : pts[pts.length - 1];
    const level = bankHeight(bank);
    const y = pts.map(([x, z]) => {
      const t = Math.min(1, Math.hypot(x - bank[0], z - bank[1]) / 36);
      // Ease back into the natural slope over the last third of the approach.
      const blend = Math.max(0, 3 * t - 2);
      return layer + level + (groundY(x, z) - level) * blend * blend * (3 - 2 * blend);
    });
    return { pts, y };
  }
  if (!road.bridge) return { pts, y: pts.map(([x, z], i) => groundY(x, z) + layer + rampLift(lift[i])) };
  const total = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0) || 1;
  const anchor = (p: Pt) => riverDecks.has(road.id) ? bankHeight(p) : groundY(...p);
  const y0 = anchor(pts[0]), y1 = anchor(pts[pts.length - 1]);
  let along = 0;
  return {
    pts,
    y: pts.map((p, i) => {
      if (i) along += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      // A single smooth crown instead of two sharp 5% kicks at the abutments.
      // Short spans need little extra rise. Preserve the flyover clearance at midspan.
      const t = Math.min(1, Math.min(along, total - along) / 40);
      const bridgeRise = t * t * (3 - 2 * t) * BRIDGE_LIFT;
      return y0 + ((y1 - y0) * along) / total + layer - BRIDGE_LIFT + bridgeRise + lift[i];
    }),
  };
}

// Ease the toe and crest of a 6.5 m flyover without moving the mapped endpoints.
// Apply in lift space so a ramp split across several ways stays continuous.
function rampLift(h: number): number {
  const end = 6.5;
  if (h <= 0 || h >= end) return h;
  const d = Math.min(h, end - h);
  const eased = d < 1 ? d * d * (2 - d) : d;
  return h < end / 2 ? eased : end - eased;
}

/** m: grass and water lie this high over the ground at most; a road is always drawn above that. */
const COVER = 0.07;
const BARE = 0.025; // and where there is only ground
/** Where along a piece of road (0..1) it is compared with the ground: most likely places first. */
const HUMP_AT = [0.5, 0.25, 0.75, 0.125, 0.375, 0.625, 0.875, 0, 1];

const PIER_EVERY = 25; // m along flyovers
export const SLAB = 1.2; // deck thickness under the road surface
const PARAPET_H = 1.0;

/** Banked at grade, flat across the deck once an elevated ramp clears the ground. */
function ribbonHeight(road: Road, centre: Pt, y: number, x: number, z: number): number {
  if (road.bridge) return y;
  const base = groundY(...centre);
  const atGrade = road.lift || riverApproaches.has(road.id) ? 1 - Math.min(1, Math.max(0, (y - base - roadY(road.kind, false)) / 1.2)) : 1;
  return y + (groundY(x, z) - base) * atGrade;
}

/** How high a road's surface is above the ground under it, at each profile point. */
function liftAbove(road: Road, p: { pts: Pt[]; y: number[] }): number[] {
  const layer = roadY(road.kind, false);
  return p.pts.map(([x, z], i) => p.y[i] - layer - groundY(x, z));
}

/** Look up transport corridors that a pier would intersect below its cap. */
export function pierClearance(map: MapData, padding: number, protectRail: boolean) {
  const cell = 32;
  type Clearance = { a: Pt; b: Pt; r: number; road?: Road; ya: number; yb: number };
  const grid = new Map<string, Clearance[]>();
  const index = (pts: Pt[], r: number, road?: Road, y?: number[]): void => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const segment = { a, b, r, road, ya: y?.[i - 1] ?? -Infinity, yb: y?.[i] ?? -Infinity };
      for (let x = Math.floor((Math.min(a[0], b[0]) - r) / cell); x <= Math.floor((Math.max(a[0], b[0]) + r) / cell); x++) {
        for (let z = Math.floor((Math.min(a[1], b[1]) - r) / cell); z <= Math.floor((Math.max(a[1], b[1]) + r) / cell); z++) {
          const k = `${x},${z}`;
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push(segment);
        }
      }
    }
  };
  for (const road of map.roads) {
    if (road.bridge || road.lift || riverApproaches.has(road.id)) {
      const profile = roadProfile(road);
      index(profile.pts, road.width / 2 + padding, road, profile.y);
    } else index(road.pts, road.width / 2 + padding, road);
  }
  if (protectRail) for (const run of map.rail) index(run.pts, 4);
  return (x: number, z: number, top: number, owner?: Road): boolean =>
    !(grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []).some((s) => {
      if (owner && s.road === owner) return false;
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / l2));
      if (Number.isFinite(s.ya) && s.ya + (s.yb - s.ya) * t > top + 0.3) return false;
      return Math.hypot(x - (s.a[0] + dx * t), z - (s.a[1] + dz * t)) < s.r;
    });
}

/** Road bridge piers: [x, z, heading, top] every 25 m on clear ground or river bed. */
export function flyoverPiers(map: MapData): [number, number, number, number][] {
  const clear = pierClearance(map, 1.5, true);
  const out: [number, number, number, number][] = [];
  for (const road of map.roads) {
    if (!road.lift && !road.bridge && !riverApproaches.has(road.id)) continue;
    const p = roadProfile(road);
    const up = liftAbove(road, p);
    let along = 0;
    let next = PIER_EVERY / 2;
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], b = p.pts[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (next <= along + L) {
        const t = (next - along) / (L || 1);
        const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
        const h = up[i - 1] + (up[i] - up[i - 1]) * t;
        const top = p.y[i - 1] + (p.y[i] - p.y[i - 1]) * t - SLAB;
        if (h > 3 && clear(x, z, top, road)) out.push([x, z, Math.atan2(b[0] - a[0], b[1] - a[1]), top]);
        next += PIER_EVERY;
      }
      along += L;
    }
  }
  return out;
}

// Four horizontal strips share one texture and draw call per structure chunk.
// Plain concrete samples the white strip. The other strips repeat along the deck.
function bridgePaint(): THREE.DataTexture {
  const mural = [0x168f98, 0xe8a139, 0xcc526c, 0x685796, 0x3280ad, 0x69a858];
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = (y % 32) / 32;
    const zig = Math.abs(v - 0.5);
    let rgb = 0xffffff;
    if (y >= 96) rgb = mural[Math.floor((u + zig * 0.14) * mural.length) % mural.length];
    else if (y >= 64) rgb = (u + zig * 0.48) % 1 < 0.5 ? 0x302f37 : 0xeee9da;
    else if (y >= 32) rgb = u < 0.5 ? 0x302f37 : 0xe8aa32;
    pixels.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], (y * size + x) * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipMapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Concrete deck sides, parapets and piers of flyovers and their ramps. */
function addFlyovers(map: MapData, group: THREE.Group): void {
  const chunks = new Map<string, SolidMeshBuilder>();
  const chunk = (x: number, z: number): SolidMeshBuilder => {
    const key = `${Math.floor(x / ROAD_CHUNK)},${Math.floor(z / ROAD_CHUNK)}`;
    let builder = chunks.get(key);
    if (!builder) chunks.set(key, (builder = new SolidMeshBuilder()));
    return builder;
  };
  const c = new THREE.Color(0xb7b0a6);
  const quad = (mb: SolidMeshBuilder, p: Pt, q: Pt, y0a: number, y0b: number, y1a: number, y1b: number, nx: number, nz: number, strip = 0, u = 0, v = 0): void => {
    const low = strip / 4 + 0.025, high = strip / 4 + 0.225;
    const a0 = mb.vertex(p[0], y0a, p[1], nx, 0, nz, u, low, c);
    const b0 = mb.vertex(q[0], y0b, q[1], nx, 0, nz, v, low, c);
    const b1 = mb.vertex(q[0], y1b, q[1], nx, 0, nz, v, high, c);
    const a1 = mb.vertex(p[0], y1a, p[1], nx, 0, nz, u, high, c);
    mb.tri(a0, b0, b1);
    mb.tri(a0, b1, a1);
  };
  for (const road of map.roads) {
    if (!road.lift && !road.bridge && !riverApproaches.has(road.id)) continue;
    const p = roadProfile(road);
    const up = liftAbove(road, p);
    const hw = road.width / 2;
    const off = roadOffsets(p.pts);
    const highway = road.carriageway === 'NH44' && road.bridge;
    const urban = highway && !!road.lift;
    let distance = 0;
    for (let i = 1; i < p.pts.length; i++) {
      if (!road.bridge && up[i - 1] < 0.6 && up[i] < 0.6) continue;
      const a = p.pts[i - 1], b = p.pts[i];
      const mb = chunk((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const L = Math.hypot(dx, dz) || 1;
      for (const side of [1, -1]) {
        const pa: Pt = [a[0] + off[i - 1][0] * hw * side, a[1] + off[i - 1][1] * hw * side];
        const pb: Pt = [b[0] + off[i][0] * hw * side, b[1] + off[i][1] * hw * side];
        const nx = (-dz / L) * side, nz = (dx / L) * side;
        const ya = ribbonHeight(road, a, p.y[i - 1], ...pa), yb = ribbonHeight(road, b, p.y[i], ...pb);
        // Slab side down to the ground on low ramps, else SLAB deep; parapet on top, both faces.
        const lowA = Math.max(groundY(pa[0], pa[1]) - 0.2, ya - SLAB), lowB = Math.max(groundY(pb[0], pb[1]) - 0.2, yb - SLAB);
        if (!highway) {
          quad(mb, pa, pb, lowA, lowB, ya + PARAPET_H, yb + PARAPET_H, nx, nz);
          quad(mb, pa, pb, ya, yb, ya + PARAPET_H, yb + PARAPET_H, -nx, -nz);
          continue;
        }
        const period = urban ? 2.4 : 4;
        const from = distance / period, to = (distance + L) / period;
        c.setHex(urban ? 0xffffff : 0xb7b0a6);
        quad(mb, pa, pb, lowA, lowB, ya, yb, nx, nz, urban ? 3 : 0, distance / 8, (distance + L) / 8);
        c.setHex(0xffffff);
        for (const face of [-1, 1]) {
          quad(mb, pa, pb, ya, yb, ya + PARAPET_H, yb + PARAPET_H, nx * face, nz * face, urban ? 2 : 1, from, to);
        }
        c.setHex(0xb7b0a6);
      }
      distance += L;
      // Underside where the deck is clear of the ground.
      if (up[i - 1] > SLAB + 0.5 && up[i] > SLAB + 0.5) {
        const l0: Pt = [a[0] + off[i - 1][0] * hw, a[1] + off[i - 1][1] * hw], r0: Pt = [a[0] - off[i - 1][0] * hw, a[1] - off[i - 1][1] * hw];
        const l1: Pt = [b[0] + off[i][0] * hw, b[1] + off[i][1] * hw], r1: Pt = [b[0] - off[i][0] * hw, b[1] - off[i][1] * hw];
        const q = [
          mb.vertex(l0[0], p.y[i - 1] - SLAB, l0[1], 0, -1, 0, 0, 0, c),
          mb.vertex(l1[0], p.y[i] - SLAB, l1[1], 0, -1, 0, 0, 0, c),
          mb.vertex(r1[0], p.y[i] - SLAB, r1[1], 0, -1, 0, 0, 0, c),
          mb.vertex(r0[0], p.y[i - 1] - SLAB, r0[1], 0, -1, 0, 0, 0, c),
        ];
        mb.tri(q[0], q[1], q[2]);
        mb.tri(q[0], q[2], q[3]);
      }
    }
  }
  // Piers: a column 1.6 m x 2.4 m from the ground to under the slab.
  for (const [x, z, h, top] of flyoverPiers(map)) {
    const mb = chunk(x, z);
    const ux = Math.sin(h), uz = Math.cos(h);
    const nx = -uz, nz = ux;
    const g = groundY(x, z) - 0.3;
    const pts: Pt[] = [
      [x - ux * 0.8 - nx * 1.2, z - uz * 0.8 - nz * 1.2],
      [x + ux * 0.8 - nx * 1.2, z + uz * 0.8 - nz * 1.2],
      [x + ux * 0.8 + nx * 1.2, z + uz * 0.8 + nz * 1.2],
      [x - ux * 0.8 + nx * 1.2, z - uz * 0.8 + nz * 1.2],
    ];
    for (let k = 0; k < 4; k++) {
      const p = pts[k], q = pts[(k + 1) % 4];
      const ex = q[0] - p[0], ez = q[1] - p[1];
      const l = Math.hypot(ex, ez) || 1;
      // Painted hazard band and a dark bearing line, within the collision footprint.
      const band = Math.min(g + 1.15, top - 0.55);
      const mid: Pt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      c.setHex(0x34323b);
      quad(mb, p, mid, g, g, band, band, ez / l, -ex / l);
      quad(mb, p, q, top - 0.35, top - 0.35, top, top, ez / l, -ex / l);
      c.setHex(0xf2b32d);
      quad(mb, mid, q, g, g, band, band, ez / l, -ex / l);
      c.setHex(0xb7b0a6);
      quad(mb, p, q, band, band, top - 0.35, top - 0.35, ez / l, -ex / l);
    }
  }
  const material = made(new THREE.MeshLambertMaterial({ map: bridgePaint(), vertexColors: true }), 'wall');
  for (const [key, mb] of chunks) {
    const mesh = new THREE.Mesh(mb.build(), material);
    mesh.name = `bridge structures ${key}`;
    group.add(mesh);
  }
}

/** Does grass or water lie under this piece of road, or right beside it? Looked up in 8 m squares. */
function coveredBy(map: MapData, areas: readonly { pts: Pt[] }[]): (a: Pt, b: Pt, hw: number) => boolean {
  const { minX, minZ, maxX, maxZ } = map.bounds;
  const w = Math.ceil((maxX - minX) / 8) + 1, h = Math.ceil((maxZ - minZ) / 8) + 1;
  const col = (x: number): number => Math.max(0, Math.min(w - 1, Math.floor((x - minX) / 8)));
  const row = (z: number): number => Math.max(0, Math.min(h - 1, Math.floor((z - minZ) / 8)));
  const cells = new Uint8Array(w * h);
  for (const { pts } of areas) {
    const cuts = new Map<number, number[]>(); // where the outline crosses the middle of each row
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6));
      for (let s = 0; s <= k; s++) cells[row(p[1] + ((q[1] - p[1]) * s) / k) * w + col(p[0] + ((q[0] - p[0]) * s) / k)] = 1;
      for (let v = row(Math.min(p[1], q[1])); v <= row(Math.max(p[1], q[1])); v++) {
        const z = minZ + (v + 0.5) * 8;
        if (p[1] > z === q[1] > z) continue;
        const list = cuts.get(v) ?? [];
        list.push(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]));
        cuts.set(v, list);
      }
    });
    for (const [v, xs] of cuts) {
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) cells.fill(1, v * w + col(xs[i]), v * w + col(xs[i + 1]) + 1);
    }
  }
  return (a, b, hw) => {
    const u0 = col(Math.min(a[0], b[0]) - hw), u1 = col(Math.max(a[0], b[0]) + hw), v1 = row(Math.max(a[1], b[1]) + hw);
    for (let v = row(Math.min(a[1], b[1]) - hw); v <= v1; v++) for (let u = u0; u <= u1; u++) if (cells[v * w + u]) return true;
    return false;
  };
}

const segDist = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax, dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};

const SHORE_W = 1.8; // m of earth beside a road that crosses water
const SHORE = new THREE.Color(0x8f7458);

/** A strip of earth along the road where it runs through water, sloping down into it, so the asphalt never ends in the water. */
function addShores(map: MapData, chunkFor: (x: number, z: number) => FlatMeshBuilder): void {
  const waters = map.water.map((w) => {
    const xs = w.pts.map((p) => p[0]), zs = w.pts.map((p) => p[1]);
    // Outline edges by 16 m row, so a point only looks at the few beside it.
    const rows = new Map<number, [Pt, Pt][]>();
    for (const ring of [w.pts, ...(w.holes ?? [])]) ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      for (let v = Math.floor(Math.min(p[1], q[1]) / 16); v <= Math.floor(Math.max(p[1], q[1]) / 16); v++) {
        const list = rows.get(v);
        if (list) list.push([p, q]);
        else rows.set(v, [[p, q]]);
      }
    });
    return { rows, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  const nearWater = coveredBy(map, map.water);
  // Every piece of road, in 32 m squares.
  const cells = new Map<number, { road: Road; p: Pt; q: Pt; r: number }[]>();
  for (const road of map.roads) for (let i = 1; i < road.pts.length; i++) {
    const p = road.pts[i - 1], q = road.pts[i], r = road.width / 2 + 0.2;
    if (!nearWater(p, q, r + 20)) continue;
    for (let u = Math.floor((Math.min(p[0], q[0]) - r) / 32); u <= Math.floor((Math.max(p[0], q[0]) + r) / 32); u++)
      for (let v = Math.floor((Math.min(p[1], q[1]) - r) / 32); v <= Math.floor((Math.max(p[1], q[1]) + r) / 32); v++) {
        const k = u * 65536 + v, list = cells.get(k);
        if (list) list.push({ road, p, q, r });
        else cells.set(k, [{ road, p, q, r }]);
      }
  }
  for (const road of map.roads) {
    if (road.id === -1 || road.bridge || road.lift || road.tunnel || road.pts.length < 2) continue;
    const hw = road.width / 2;
    if (!road.pts.some((p, i) => i > 0 && nearWater(road.pts[i - 1], p, hw + SHORE_W))) continue;
    const { pts } = roadProfile(road);
    const off = roadOffsets(pts);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], pad = hw + SHORE_W;
      if (!nearWater(a, b, pad)) continue;
      const near = waters.filter((q) => Math.max(a[0], b[0]) + pad > q.x0 && Math.min(a[0], b[0]) - pad < q.x1 && Math.max(a[1], b[1]) + pad > q.z0 && Math.min(a[1], b[1]) - pad < q.z1);
      if (!near.length) continue;
      const wet = (x: number, z: number): boolean => near.some(({ rows }) => {
        let inside = false;
        for (const [p, q] of rows.get(Math.floor(z / 16)) ?? []) if (p[1] > z !== q[1] > z && x < p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1])) inside = !inside;
        return inside;
      });
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
      for (const s of [1, -1]) for (let k = 0; k < steps; k++) {
        const at = (t: number, d: number): Pt => [0, 1].map((c) => a[c] + (b[c] - a[c]) * t + s * d * (off[i][c] * (1 - t) + off[i + 1][c] * t)) as unknown as Pt;
        const mid = at((k + 0.5) / steps, hw + SHORE_W);
        if (!wet(...mid) && !wet(...at((k + 0.5) / steps, hw + 0.2))) continue;
        const ends = [k / steps, (k + 1) / steps].map((t) => [at(t, hw - 0.1), at(t, hw + SHORE_W)]);
        // Never over another road: junctions stay open.
        if ([...ends.flat(), mid].some(([x, z]) => cells.get(Math.floor(x / 32) * 65536 + Math.floor(z / 32))?.some((o) => o.road !== road && segDist(x, z, ...o.p, ...o.q) < o.r))) continue;
        const mb = chunkFor(...mid);
        const [[i0, o0], [i1, o1]] = ends.map(([inner, outer]) => [
          mb.vertex(inner[0], groundY(...inner) + COVER + 0.03, inner[1], SHORE), mb.vertex(outer[0], groundY(...outer) - 0.05, outer[1], SHORE)]);
        if (s > 0) { mb.tri(o0, i0, o1); mb.tri(i0, i1, o1); } else { mb.tri(i0, o0, i1); mb.tri(o0, o1, i1); }
      }
    }
  }
}

/** All drivable roads as chunked ribbon meshes plus discs that fill junctions. */
export function buildRoads(map: MapData): THREE.Group {
  const chunks = new Map<string, FlatMeshBuilder>();
  const chunkFor = (x: number, z: number): FlatMeshBuilder => {
    const k = `${Math.floor(x / ROAD_CHUNK)},${Math.floor(z / ROAD_CHUNK)}`;
    let mb = chunks.get(k);
    if (!mb) chunks.set(k, (mb = new FlatMeshBuilder()));
    return mb;
  };
  const color = new THREE.Color();
  let humps = 0;
  const covered = coveredBy(map, [...map.water, ...map.parks]);
  const lanePaint = new THREE.Color(0xc0beb0);
  const edgePaint = new THREE.Color(0xd9a634); // yellow beside the divider
  const TOWN_ASPHALT = ASPHALT; // one colour for highways, main roads, connecting roads and circles, so junctions have no patches
  const flyover = new Set([240045214, 240045227, 240045217, 1427243637, 1427243638, 1427243644]);
  const surface = (road: Road) => flyover.has(road.id) ? 0x495363 :
    road.pilot ? TOWN_ASPHALT :
    (road.reviewed && (road.kind === 'primary' || road.kind === 'tertiary')) || (!road.bridge && (road.carriageway || road.roundabout || /^(trunk|primary|secondary|tertiary)/.test(road.kind))) ? TOWN_ASPHALT :
    road.bridge ? BRIDGE_COLOR : roadStyle(road.kind).color;
  const degree = new Map<number, number>();
  const radii = new Map<number, number>();
  const nodes = new Map<Road, Set<number>>();
  for (const e of map.graph.edges) {
    const road = map.roads[e.road];
    const local = nodes.get(road) ?? new Set<number>();
    for (const n of [e.a, e.b]) {
      degree.set(n, (degree.get(n) ?? 0) + 1);
      radii.set(n, Math.max(radii.get(n) ?? 0, road.width / 2));
      local.add(n);
    }
    nodes.set(road, local);
  }
  // Share the actual grouped signal approaches with the pole, stop and traffic logic.
  const crossings = new Map<Road, { stop: Pt; heading: number; bar: boolean }[]>();
  for (const j of junctionsOf(map).list) for (const zebra of j.zebras) for (const { road: ri, at, bar } of zebra.on) {
    const road = map.roads[ri];
    const list = crossings.get(road) ?? [];
    list.push({ stop: at, heading: zebra.heading, bar });
    crossings.set(road, list);
  }

  // Reviewed river spans, immediate approaches and Bus Stand flyover/service roads.
  const corridors = new Set([...riverDecks, ...riverApproaches,
    ...flyover, 220215075, 240045260]);
  for (const road of map.roads) {
    if (road.pts.length < 2) continue;
    const { pts, y } = roadProfile(road);
    const hw = road.width / 2;
    color.setHex(surface(road));
    const off = roadOffsets(pts);
    const laneCount = road.lanes ?? 0;
    const major = /^(trunk|primary|secondary)$/.test(road.kind);
    // Every highway and main road is painted, and the connecting roads get a centre line.
    const link = road.kind === 'tertiary' && !road.oneway;
    const marked = road.id !== -1 && !road.roundabout && (road.pilot || road.reviewed || corridors.has(road.id) || major || link);
    const stripes: number[] = [];
    if (marked && laneCount > 1 && road.width / laneCount >= 2.7) {
      for (let lane = 1; lane < laneCount; lane++) {
        if (!road.oneway && road.divider && lane * 2 === laneCount) continue;
        stripes.push(-hw + lane * road.width / laneCount);
      }
    } else if (marked && (major || link) && !road.oneway && !road.divider && !laneCount && hw >= 3.3) {
      stripes.push(0);
    }
    const circle = road.id === 279947197;
    if (circle && pts.length > 3) {
      off[0] = off[pts.length - 1] = roadOffsets([pts[pts.length - 2], pts[0], pts[1]])[1];
    }
    const edges = marked && (major || road.bridge) && hw >= 3;
    const gaps = [...(nodes.get(road) ?? [])].filter(n => degree.get(n)! >= 3);
    const stops = crossings.get(road);
    let along = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const mb = chunkFor((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      // Edge points sit on the ground under them too (roads lie across slopes).
      const ya = y[i], yb = y[i + 1];
      const side = (px: number, pz: number, cy: number, cx: number, cz: number): number =>
        ribbonHeight(road, [cx, cz], cy, px, pz);
      const yl0 = side(a[0] + off[i][0] * hw, a[1] + off[i][1] * hw, ya, a[0], a[1]);
      const l0 = mb.vertex(a[0] + off[i][0] * hw, yl0, a[1] + off[i][1] * hw, color);
      const yr0 = side(a[0] - off[i][0] * hw, a[1] - off[i][1] * hw, ya, a[0], a[1]);
      const r0 = mb.vertex(a[0] - off[i][0] * hw, yr0, a[1] - off[i][1] * hw, color);
      const yl1 = side(b[0] + off[i + 1][0] * hw, b[1] + off[i + 1][1] * hw, yb, b[0], b[1]);
      const l1 = mb.vertex(b[0] + off[i + 1][0] * hw, yl1, b[1] + off[i + 1][1] * hw, color);
      const yr1 = side(b[0] - off[i + 1][0] * hw, b[1] - off[i + 1][1] * hw, yb, b[0], b[1]);
      const r1 = mb.vertex(b[0] - off[i + 1][0] * hw, yr1, b[1] - off[i + 1][1] * hw, color);
      mb.tri(l0, r0, l1);
      mb.tri(r0, r1, l1);
      // A flat strip can dip under uneven ground: there, one more surface follows the ground.
      let hump = false;
      if (map.corners && road.id !== -1 && !road.bridge && !road.lift && !road.tunnel) {
        const layer = roadY(road.kind, false);
        let dip = 0, deep = 0;
        for (let n = 0; n < HUMP_AT.length; n++) {
          const t = HUMP_AT[n];
          if (n === 3 && dip < 0.012) break; // even ground, like most of the city: no need to look closer
          const cx = off[i][0] * (1 - t) + off[i + 1][0] * t, cz = off[i][1] * (1 - t) + off[i + 1][1] * t;
          for (let s = -0.9; s < 1 && !hump; s += n < 3 ? 0.9 : 0.45) {
            // On the same two triangles as the asphalt.
            const u = 0.5 + s / 2, w = Math.max(0, t - u);
            const down = groundY(a[0] + (b[0] - a[0]) * t + cx * s * hw, a[1] + (b[1] - a[1]) * t + cz * s * hw) + layer
              - (u - t + w) * yl0 - (1 - u - w) * yr0 - (t - w) * yl1 - w * yr1;
            deep = Math.max(deep, down);
            hump = deep > layer - BARE;
            dip = Math.max(dip, Math.abs(down));
          }
          if (hump) break;
        }
        hump ||= deep > layer - COVER && covered(a, b, hw);
        if (hump) {
          humps++;
          drapePolygon(chunkFor, [[a[0] + off[i][0] * hw, a[1] + off[i][1] * hw], [b[0] + off[i + 1][0] * hw, b[1] + off[i + 1][1] * hw],
            [b[0] - off[i + 1][0] * hw, b[1] - off[i + 1][1] * hw], [a[0] - off[i][0] * hw, a[1] - off[i][1] * hw]], [],
          (x, z) => groundY(x, z) + Math.max(layer * 0.6, COVER + 0.02), color, 1.5, 0.015);
        }
      }
      if (!circle && !stripes.length && !edges && !stops) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (length < 0.05) continue;
      const blocked = (t: number, pad: number) => gaps.some(n => {
        const [x, z] = map.graph.nodes[n];
        return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < radii.get(n)! + pad;
      });
      // No lane lines over a zebra.
      const onStop = (t: number) => !!stops?.some(({ stop, heading }) => {
        const x = a[0] + dx * t - stop[0], z = a[1] + dz * t - stop[1];
        const ahead = x * Math.sin(heading) + z * Math.cos(heading);
        return ahead > -0.5 && ahead < 7 && Math.abs(x * Math.cos(heading) - z * Math.sin(heading)) < 12;
      });
      // Interpolate on the same two triangles as the asphalt, including banked curves.
      let paint = lanePaint;
      const vertex = (t: number, cross: number): number => {
        const u = (cross + hw) / road.width;
        const w = Math.max(0, t - u);
        const weights = [u - t + w, 1 - u - w, t - w, w];
        const blend = (left0: number, right0: number, left1: number, right1: number) =>
          weights[0] * left0 + weights[1] * right0 + weights[2] * left1 + weights[3] * right1;
        const lateral = (k: number) => hw * blend(off[i][k], -off[i][k], off[i+1][k], -off[i+1][k]);
        const x = a[0] + t * dx + lateral(0), z = a[1] + t * dz + lateral(1);
        const flat = blend(yl0, yr0, yl1, yr1);
        // Where another surface lies over the ribbon (a hump, a circle), the paint lies on that one.
        const top = hump || (stops && !road.bridge && !road.lift && !road.tunnel) ? groundY(x, z) + roadY('primary', false) + 0.004 : flat;
        return mb.vertex(x, Math.max(flat, top) + 0.018, z, paint);
      };
      const strip = (from: number, to: number, l: number, r: number) => {
        const p = vertex(from, l), q = vertex(from, r), u = vertex(to, l), v = vertex(to, r);
        mb.tri(p, q, u);
        mb.tri(q, v, u);
      };
      if (circle) {
        // Clockwise travel puts the central garden to the right.
        strip(0, 1, hw - 0.58, hw - 0.39);
        for (let start = Math.floor(along / 5) * 5; start < along + length; start += 5) {
          const lo = Math.max(0, start - along), hi = Math.min(length, start + 2 - along);
          if (hi > lo) strip(lo / length, hi / length, -0.09, 0.09);
        }
      }
      if (edges && !blocked(0.5, length / 2 + 1)) {
        const n = stops ? Math.ceil(length / 1.5) : hump ? Math.ceil(length / 5) : 1; // short pieces near a zebra, which has no lines on it
        for (let k = 0; k < n; k++) {
          if (stops && onStop((k + 0.5) / n)) continue;
          strip(k / n, (k + 1) / n, -hw + 0.25, -hw + 0.39);
          if (road.oneway && road.carriageway) paint = edgePaint;
          strip(k / n, (k + 1) / n, hw - 0.39, hw - 0.25); // the right-hand side: the other way is there
          paint = lanePaint;
        }
      }
      for (let start = Math.floor(along / 9) * 9; start < along + length; start += 9) {
        const lower = Math.max(along, start), upper = Math.min(along + length, start + 3.2);
        const t0 = (lower - along) / length, t1 = (upper - along) / length;
        if (upper - lower < 0.15 || blocked((t0 + t1) / 2, 7) || onStop((t0 + t1) / 2)) continue;
        for (const s of stripes) strip(t0, t1, s - 0.06, s + 0.06);
      }
      if (stops) for (const { stop, heading, bar } of stops) {
        const dir = (Math.sin(heading) * dx + Math.cos(heading) * dz) / length;
        if (Math.abs(dir) < 0.8) continue;
        const s = ((stop[0] - a[0]) * dx + (stop[1] - a[1]) * dz) / length;
        if (s < -4 || s > length + 4 ||
          Math.abs((stop[0] - a[0]) * dz - (stop[1] - a[1]) * dx) > length * hw) continue;
        const band = (start: number, end: number, l: number, r: number) => {
          const lo = Math.max(0, s + (dir > 0 ? start : -end));
          const hi = Math.min(length, s + (dir > 0 ? end : -start));
          if (hi > lo) strip(lo / length, hi / length, l, r);
        };
        // Keep the stop bar on the asphalt across the ribbon's diagonal.
        const left = road.oneway || dir > 0 ? -hw + 0.3 : 0;
        const right = road.oneway || dir < 0 ? hw - 0.3 : 0;
        if (bar) for (let x = left; x < right; x += 0.6) band(-0.4, 0, x, Math.min(x + 0.6, right));
        for (let x = -hw + 0.3; x < hw - 0.5; x += 1) band(ZEBRA.start, ZEBRA.end, x, x + 0.5);
      }
      along += length;
    }
  }

  // Continuous lower asphalt under the split carriageways and the rounded
  // kerb returns. Lane paint and driving elevations stay on the road ribbons.
  if (hasRajStreet(map)) {
    const apron: Pt[] = [[-54,-10.3], [0,-11.9], [54,-10.3], [54,7], [32,10.4],
      [14,10.4], [10,12], [8.5,15], [8.5,31], [-11,31], [-11,16], [-13,12],
      [-16,11], [-29,11], [-54,9]];
    drapePolygon(chunkFor, apron.map(([u,v]) => rajPoint(u,v)), [],
      (x,z) => groundY(x,z) + 0.093, new THREE.Color(TOWN_ASPHALT), 2, 0.025);
  }

  // Rounded street corners (scripts/osm/corners.mjs), just under the road beside them.
  for (const ring of map.corners?.fills ?? []) {
    drapePolygon(chunkFor, ring, [], (x, z) => groundY(x, z) + roadY('primary', false) - 0.012, new THREE.Color(TOWN_ASPHALT), 2.5, 0.03);
  }
  // Small circles: one surface that follows the ground, or a hump in the middle shows through.
  if (map.corners) for (const road of map.roads) {
    const { pts } = road, last = pts[pts.length - 1];
    if (pts.length < 6 || road.bridge || road.lift || road.tunnel || road.id === -1 || road.id === 1436494149 || pts[0][0] !== last[0] || pts[0][1] !== last[1]) continue;
    const around = (line: Pt[]) => line.reduce((s, p, i) => s + Math.hypot(p[0] - line[(i + 1) % line.length][0], p[1] - line[(i + 1) % line.length][1]), 0);
    const round = around(pts);
    if (round > 120 || !/^(trunk|primary|secondary|tertiary)/.test(road.kind)) continue;
    const off = roadOffsets(pts);
    const [a, b] = [1, -1].map((side) => pts.slice(0, -1).map(([x, z], i): Pt => [x + (off[i][0] * side * road.width) / 2, z + (off[i][1] * side * road.width) / 2]));
    const rim = around(a) > around(b) ? a : b; // the outer edge
    const lay = (ring: Pt[]) => drapePolygon(chunkFor, ring, [], (x, z) => groundY(x, z) + roadY('primary', false) + 0.004, new THREE.Color(TOWN_ASPHALT), 2.5, 0.03);
    lay(rim);
    // Its outer bends are round, like the kerb there.
    for (const [x, z] of pts.slice(1)) lay(Array.from({ length: 16 }, (_, k): Pt => [x + (Math.sin((k * Math.PI) / 8) * road.width) / 2, z + (Math.cos((k * Math.PI) / 8) * road.width) / 2]));
  }

  // Junction discs: at every node where two or more road pieces meet, a disc the
  // size and colour of the widest one closes the gaps between ribbons. Where a
  // bridge meets a normal road, the normal road wins so no raised cap sticks out.
  const widest = new Map<number, Road & { hw: number }>();
  const nodeLift = new Map<number, number>();
  for (const e of map.graph.edges) {
    const road = map.roads[e.road];
    for (const n of [e.a, e.b]) {
      const l = road.lift?.[n === e.a ? e.i0 : e.i1] ?? 0;
      const point = map.graph.nodes[n];
      const lift = riverDecks.has(road.id) ? bankHeight(point) - groundY(...point) : rampLift(l);
      nodeLift.set(n, Math.max(nodeLift.get(n) ?? 0, lift));
      const cur = widest.get(n);
      const hw = road.width / 2;
      const better =
        !cur ||
        (cur.bridge && !road.bridge) ||
        (cur.bridge === road.bridge &&
          (hw > cur.hw || (hw === cur.hw && roadY(road.kind, road.bridge) > roadY(cur.kind, cur.bridge))));
      if (better) widest.set(n, { ...road, hw });
    }
  }
  for (const [n, d] of degree) {
    if (d < 2) continue;
    const w = widest.get(n);
    if (!w) continue;
    const [x, z] = map.graph.nodes[n];
    const mb = chunkFor(x, z);
    const lift = nodeLift.get(n) ?? 0;
    const y = roadY(w.kind, false) + lift;
    color.setHex(surface(w));
    const c = mb.vertex(x, y + groundY(x, z), z, color);
    const ring: number[] = [];
    for (let s = 0; s < DISC_SEGMENTS; s++) {
      const t = (s / DISC_SEGMENTS) * Math.PI * 2;
      const px = x + Math.cos(t) * w.hw, pz = z + Math.sin(t) * w.hw;
      ring.push(mb.vertex(px, y + (lift > 1.2 || w.bridge ? groundY(x, z) : groundY(px, pz)), pz, color));
    }
    for (let s = 0; s < DISC_SEGMENTS; s++) mb.tri(c, ring[s], ring[(s + 1) % DISC_SEGMENTS]);
  }

  const mat = made(new THREE.MeshLambertMaterial({
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  }), 'road');
  const group = new THREE.Group();
  group.userData.humps = humps;
  group.name = 'roads';
  addFlyovers(map, group);
  addShores(map, chunkFor);
  for (const [key, mb] of chunks) {
    if (mb.empty) continue;
    const mesh = new THREE.Mesh(mb.build(), mat);
    mesh.name = `roads ${key}`;
    group.add(mesh);
  }
  return group;
}
