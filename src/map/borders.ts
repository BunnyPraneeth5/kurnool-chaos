import { hasRajStreet, rajPoint } from './rajStreet';
import { onPlot, fromPlot, toPlot } from '../police/sites';
import type { MapData, Pt, Road } from './types';
import { groundY, densify } from './terrain';
import { roadY, roadProfile } from './roads';
import { boxRing, clipRuns, offsetLine, junctions, PointGrid, kerbLines, builtUp } from './props';
import { pointInRing, makeRng } from '../util/rng';
import { campusWalls } from '../civic/campusLand';
import { junctionsOf, onZebra } from '../ai/junctions';
import { STATION_BRIDGE_WIDTH, stationWalkway } from './stationWalkway';

// Roads and borders (Phase R): dividers, kerbs, footpaths, junction islands, speed breakers,
// railway walls and fences, canal railings, river embankments and ghats, stone edges by the
// water, bridge railings, barricades and cones. Everything is worked out here from the map's
// shapes, once per map (cached), so the collision world and the meshes agree and every screen
// gives the breakable pieces the same ids.

/* ---------- tuning ---------- */
const MAJOR = /^(trunk|primary|secondary)$/;
const BUSY_ROADS = /^(trunk|primary)$/; // dividers here get a railing on top
export const MEDIAN_H = 0.35; // concrete base under a railing (mountable at speed)
export const PLANTER_H = 0.5; // planted divider (solid)
const MEDIAN_W = 0.9; // centre divider of a two-way road
const TWIN_MAX_GAP = 14; // m between twin one-way roads to fill with a divider
const TWIN_MIN_GAP = 0.5;
const TWIN_RAIL_GAP = 3; // narrower twin dividers get a railing
// The three dividers (Bunny, 2026-12-29). The map build leaves this much room between the two
// ways (DIVIDER in scripts/osm/dual.mjs): highway 2.5 m with plants, main road 1.2 m with a low
// fence, connecting road 0.6 m of low blocks.
const MAIN_DIVIDER_W = 1.2; // the widest a main road's divider gets, whatever room the two ways leave (Bunny)
const LINK_DIVIDER_W = 0.6;
const LINK_DIVIDER_LEN = 24; // m, on a two-way connecting road where it meets a main road
const LINK_DIVIDER_H = 0.22;
const HIGHWAY_OPENING_EVERY = 450; // m between U-turn gaps in the highway's solid divider
const HIGHWAY_OPENING = 14;
const CROSSING_ROOM = 3.5; // m kept open beside a road that crosses a divider
const FILL_MAX_GAP = 5;
const JOIN = 11; // m, ends of one divider closer than this are joined
const OPENING_EVERY = 300; // U-turn openings on two-way dividers
const OPENING = 12;
const LIGHT_EVERY = 35;
const RAIL_PANEL = 4;
const FENCE_PANEL = 4;
const FENCE_OFF = 3.6; // m from the track centre
export const BOOTH = 2; // m, a checkpost booth's side
const STATION_R = 700; // walls instead of fences this close to the station
const FOOTPATH_WIDE = 2; // m, without the kerb (Bunny, 2026-12-30)
const FOOTPATH_NARROW = 1.4; // where a building or another road stands too close for that
const KERB_W = 0.25;
const BUND_OFF = 3; // embankment centre this far from the water's edge
const BUND_HW = 2.6;
const BUND_H = 0.9;
const BUMP_HW = 0.7; // speed breaker: half length along the road
const BUMP_H = 0.13;
const WATER_CELL = 128;
const WORKS = 6; // road-works spots
const WORKS_LEN = 24;
const CHECKPOSTS = 4;

export type BreakKind = 'rail' | 'divider' | 'fence' | 'barrier' | 'cone';

/** A piece that breaks when hit hard (Phase R.1). */
export interface BreakItem {
  id: number;
  kind: BreakKind;
  /** centre and heading along its length (forward = (sin a, cos a)) */
  x: number;
  z: number;
  a: number;
  len: number;
  /** base height (absolute) */
  y: number;
  /** blocks vehicles until broken; false = looks only (a wall behind it already blocks) */
  solid: boolean;
}

/** A raised surface for heightAt: a strip along a segment (flat or a smooth hump), or a ring. */
export interface Raised {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  hw: number;
  /** height above the ground */
  h: number;
  bump: boolean;
  ring?: Pt[];
}

export type DividerStyle = 'highway' | 'main' | 'link';

export interface Median {
  l: Pt[];
  r: Pt[];
  y: number;
  planter: boolean;
  /** which of the three dividers; none on small test maps */
  style?: DividerStyle;
  /** a low fence stands on it */
  fence?: boolean;
  finish?: 'blocks' | 'triangles' | 'flowers';
}

/** Height of a divider's base. */
export const dividerHeight = (m: Median): number => (m.style === 'link' ? LINK_DIVIDER_H : m.planter ? PLANTER_H : MEDIAN_H);

export interface Borders {
  /** solid walls (blocking between lo and hi; lo/hi undefined = always) */
  walls: { pts: Pt[]; lo?: number; hi?: number; top?: number }[];
  /** kerb-like walls: stop slow vehicles, mounted above about 25 km/h, walked over */
  kerbs: Pt[][];
  breakables: BreakItem[];
  raised: Raised[];
  medians: Median[];
  lights: { x: number; z: number; y: number; h: number }[];
  /** flyover and bridge centre barriers, with deck heights */
  barriers: { pts: Pt[]; y: number[] }[];
  footpaths: { l: Pt[]; r: Pt[]; y: number; crossing?: boolean }[];
  /** `bed`: a green bed with only a thin edge, so it never looks like a second footpath */
  islands: { ring: Pt[]; y: number; garden?: boolean; splitter?: boolean; bed?: boolean }[];
  bumps: { x: number; z: number; a: number; hw: number }[];
  stationWalls: Pt[][];
  compoundWalls: { a: Pt; b: Pt; h: number; fence: boolean }[];
  bridgeRails: { pts: Pt[]; y: number[] }[];
  stoneEdges: [Pt, Pt][];
  bunds: [Pt, Pt][];
  ghats: { x: number; z: number; a: number }[];
  works: Pt[][];
  booths: { x: number; z: number; a: number }[];
  /** both ends of every zebra crossing at the lights: a dropped kerb with yellow ground tiles */
  landings: { x: number; z: number; h: number }[];
  /** road surface between the two ways where their divider is open */
  fills: { l: Pt[]; r: Pt[]; y: number }[];
  /** reflector boards at the ends of highway and connecting-road dividers */
  noses: { x: number; z: number; y: number; h: number; tall: boolean }[];
  /** roads with a centre divider (no overtaking across it) */
  dividedRoads: Set<number>;
  /** graph edges of two-way roads with a short divider at their end (no overtaking there) */
  dividedEdges: Set<number>;
}

/* ---------- small helpers ---------- */

const key = (i: number, j: number): number => (i + 4096) * 8192 + (j + 4096);

class Grid<T> {
  private readonly cells = new Map<number, T[]>();
  constructor(private readonly cell: number) {}
  add(item: T, x0: number, z0: number, x1: number, z1: number): void {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const k = key(i, j);
        let l = this.cells.get(k);
        if (!l) this.cells.set(k, (l = []));
        l.push(item);
      }
    }
  }
  /** True if fn holds for any item in the cells within r (items may repeat; no allocation). */
  some(x: number, z: number, r: number, fn: (t: T) => boolean): boolean {
    for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++) {
      for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) {
        const l = this.cells.get(key(i, j));
        if (l) for (const t of l) if (fn(t)) return true;
      }
    }
    return false;
  }

  /** Calls fn for each item in the cells within r (items may repeat). */
  each(x: number, z: number, r: number, fn: (t: T) => void): void {
    for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++) {
      for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) {
        const l = this.cells.get(key(i, j));
        if (l) for (const t of l) fn(t);
      }
    }
  }

  near(x: number, z: number, r = 0): T[] {
    if (r <= 0) return this.cells.get(key(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? [];
    const out = new Set<T>();
    for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++) {
      for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) for (const t of this.cells.get(key(i, j)) ?? []) out.add(t);
    }
    return [...out];
  }
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function polyLen(pts: Pt[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

/** Cut a polyline into pieces of about `len` metres: [start, end] of each piece. */
function pieces(pts: Pt[], len: number): [Pt, Pt][] {
  const total = polyLen(pts);
  const n = Math.max(1, Math.round(total / len));
  const step = total / n;
  const at = (s: number): Pt => {
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (s <= l && l > 0) {
        const t = s / l;
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
      }
      s -= l;
    }
    return pts[pts.length - 1];
  };
  const out: [Pt, Pt][] = [];
  for (let k = 0; k < n; k++) out.push([at(k * step), at((k + 1) * step)]);
  return out;
}

/* ---------- the map's surroundings ---------- */

class Context {
  readonly buildings = new Grid<Pt[]>(25);
  /** Built-up: houses close by. */
  readonly city: (x: number, z: number) => boolean;
  readonly roadSegs = new Grid<{ ax: number; az: number; bx: number; bz: number; hw: number; road: number }>(32);
  readonly water = new Grid<{ pts: Pt[]; holes: Pt[][]; box: [number, number, number, number] }>(WATER_CELL);
  readonly rail = new Grid<Pt>(16);

  constructor(readonly map: MapData) {
    this.city = builtUp(map);
    for (const b of map.buildings) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of b.pts) {
        x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z);
      }
      this.buildings.add(b.pts, x0, z0, x1, z1);
    }
    // The police stations' plots stay free too.
    for (const s of [...(map.stations ?? []), ...(map.civic ?? [])]) {
      const [w, d] = s.plot, ring = [fromPlot(s, -w / 2, 0), fromPlot(s, w / 2, 0), fromPlot(s, w / 2, -d), fromPlot(s, -w / 2, -d)];
      const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
      this.buildings.add(ring, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
    }
    map.roads.forEach((road, ri) => {
      const hw = road.width / 2;
      for (let i = 1; i < road.pts.length; i++) {
        const [ax, az] = road.pts[i - 1];
        const [bx, bz] = road.pts[i];
        this.roadSegs.add({ ax, az, bx, bz, hw, road: ri }, Math.min(ax, bx) - hw, Math.min(az, bz) - hw, Math.max(ax, bx) + hw, Math.max(az, bz) + hw);
      }
    });
    for (const w of map.water) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of w.pts) {
        x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z);
      }
      // Filed only where there is water: a river's box covers half the city.
      const item = { pts: w.pts, holes: w.holes ?? [], box: [x0, z0, x1, z1] as [number, number, number, number] };
      const shore = new Set<number>();
      for (let i = 0; i < w.pts.length; i++) {
        const a = w.pts[i], b = w.pts[(i + 1) % w.pts.length];
        const i0 = Math.floor(Math.min(a[0], b[0]) / WATER_CELL), i1 = Math.floor(Math.max(a[0], b[0]) / WATER_CELL);
        const j0 = Math.floor(Math.min(a[1], b[1]) / WATER_CELL), j1 = Math.floor(Math.max(a[1], b[1]) / WATER_CELL);
        for (let p = i0; p <= i1; p++) for (let q = j0; q <= j1; q++) shore.add(key(p, q));
      }
      for (let i = Math.floor(x0 / WATER_CELL); i <= Math.floor(x1 / WATER_CELL); i++) for (let j = Math.floor(z0 / WATER_CELL); j <= Math.floor(z1 / WATER_CELL); j++) {
        const cx = (i + 0.5) * WATER_CELL, cz = (j + 0.5) * WATER_CELL;
        if (shore.has(key(i, j)) || pointInRing(cx, cz, w.pts)) this.water.add(item, cx, cz, cx, cz);
      }
    }
    for (const run of map.rail) for (const p of densify(run.pts, 3)) this.rail.add(p, p[0], p[1], p[0], p[1]);
  }

  inBuilding(x: number, z: number): boolean {
    return this.buildings.some(x, z, 0, (r) => pointInRing(x, z, r));
  }

  inWater(x: number, z: number): boolean {
    return this.water.some(x, z, 0, (w) => x >= w.box[0] && z >= w.box[1] && x <= w.box[2] && z <= w.box[3] && pointInRing(x, z, w.pts) && !w.holes.some((h) => pointInRing(x, z, h)));
  }

  /** Within `extra` metres of any road's edge. */
  nearRoad(x: number, z: number, extra: number, except = -1): boolean {
    // Segments are filed with their own half width, so `extra` is reach enough.
    return this.roadSegs.some(x, z, extra, (s) => s.road !== except && segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.hw + extra);
  }

  /** Distance to the nearest track point (sampled every 3 m). */
  trackDist(x: number, z: number): number {
    let d = Infinity;
    this.rail.each(x, z, 8, ([px, pz]) => {
      d = Math.min(d, Math.hypot(px - x, pz - z));
    });
    return d;
  }
}

/** Raj Vihar: the beds behind the south-west and south-east corners. */
const RAJ_BEDS: Pt[][] = [
  [[-21.8, 21.4], [-10.5, 16], [-7.2, 15.9], [-4.2, 20.2], [-2.4, 26.1], [-5.2, 26.2], [-14.4, 23.8], [-21.6, 23.1]],
  [[14.2, 8.7], [16.5, 6], [27.1, 1.9], [29.3, 1.7], [26.4, 10.6], [21.4, 18], [18.5, 19.3], [16.7, 15.2]],
].map((bed) => bed.map(([x, z]): Pt => [1969 + x, -2177 + z]));

/* ---------- building it ---------- */

function build(map: MapData): Borders {
  const ctx = new Context(map);
  const out: Borders = {
    walls: [], kerbs: [], breakables: [], raised: [], medians: [], lights: [], barriers: [], footpaths: [], islands: [], bumps: [],
    stationWalls: [], compoundWalls: [], bridgeRails: [], stoneEdges: [], bunds: [], ghats: [], works: [], booths: [], landings: [], fills: [], noses: [], dividedRoads: new Set(), dividedEdges: new Set(),
  };
  const jGrid = new PointGrid(junctions(map, 4));
  // Dividers leave a gap where people cross.
  const zebraNear = zebraFinder(map);
  const nearTunnel = (x: number, z: number, margin: number): boolean =>
    ctx.roadSegs.some(x, z, margin, s => !!map.roads[s.road].tunnel &&
      segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.hw + margin);
  const addBreak = (kind: BreakKind, a: Pt, b: Pt, y: number, solid: boolean): void => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.3 && kind !== 'cone') return;
    out.breakables.push({ id: out.breakables.length, kind, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, a: Math.atan2(b[0] - a[0], b[1] - a[1]), len, y, solid });
  };
  const addItem = (kind: BreakKind, x: number, z: number, a: number, len: number, y: number): void => {
    out.breakables.push({ id: out.breakables.length, kind, x, z, a, len, y, solid: true });
  };
  const railings = (line: Pt[], y: (x: number, z: number) => number, solid: boolean, kind: BreakKind = 'rail'): void => {
    for (const [a, b] of pieces(line, RAIL_PANEL)) addBreak(kind, a, b, y((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), solid);
  };
  const lightsAlong = (line: Pt[], y: number): void => {
    let along = 0;
    let next = LIGHT_EVERY / 2;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (next <= along + L && L > 0) {
        const t = (next - along) / L;
        out.lights.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y, h: Math.atan2(b[0] - a[0], b[1] - a[1]) });
        next += LIGHT_EVERY;
      }
      along += L;
    }
  };
  const ring = (l: Pt[], r: Pt[]): Pt[] => [...l, ...r.slice().reverse(), l[0]];
  /** Divider between two edge lines: kerb-like base with a railing, or a solid planter. */
  const median = (l: Pt[], r: Pt[], y: number, withRail: boolean, centre: Pt[], concrete = false, finish?: Median['finish']): void => {
    out.medians.push({ l, r, y, planter: !withRail && !concrete, finish });
    if (concrete) {
      out.kerbs.push(ring(l, r));
      return;
    }
    if (withRail) {
      out.kerbs.push(ring(l, r));
      railings(centre, (x, z) => groundY(x, z) + y + MEDIAN_H, true);
    } else out.walls.push({ pts: ring(l, r), top: PLANTER_H + 0.15 }); // jumpable (task M.6)
  };

  const halfWidth = (m: Median, k: number): number => Math.hypot(m.l[k][0] - m.r[k][0], m.l[k][1] - m.r[k][1]) / 2;
  /** One of the three dividers. A highway's is solid, a main road's has a fence that breaks, a connecting road's is low. */
  const divider = (style: DividerStyle, l: Pt[], r: Pt[], c: Pt[], y: number, finish: Median['finish'], fence: boolean): void => {
    const m: Median = { l, r, y, planter: style === 'highway', style, finish, fence };
    out.medians.push(m);
    if (style === 'highway') out.walls.push({ pts: ring(l, r), top: PLANTER_H + 0.15 }); // jumpable (task M.6)
    else out.kerbs.push(ring(l, r));
    if (fence) railings(c, (x, z) => groundY(x, z) + y + MEDIAN_H, true, 'divider');
    // Feet and wheels go up on it.
    for (let k = 1; k < c.length; k++) {
      const hw = Math.min(halfWidth(m, k - 1), halfWidth(m, k));
      if (hw > 0.2) out.raised.push({ ax: c[k - 1][0], az: c[k - 1][1], bx: c[k][0], bz: c[k][1], hw, h: y + dividerHeight(m) - 0.05, bump: false });
    }
    if (style === 'main') return;
    const n = c.length - 1;
    for (const [p, q] of [[c[0], c[1]], [c[n], c[n - 1]]]) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const t = Math.min(0.5, L / 2) / L;
      out.noses.push({ x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, y: y + dividerHeight(m), h: Math.atan2(p[0] - q[0], p[1] - q[1]), tall: style === 'highway' });
    }
  };

  const mappedStreets = map.pedestrianWays !== undefined;
  /* Two-way roads with a mapped divider. Older maps used road class and width. */
  const openings: { x: number; z: number; a: number; y: number }[] = [];
  map.roads.forEach((road, ri) => {
    if (road.oneway || road.bridge || road.lift || road.tunnel || road.id === -1) return;
    if (mappedStreets ? !road.divider : !MAJOR.test(road.kind) || road.width < (road.kind === 'secondary' ? 11 : 12)) return;
    out.dividedRoads.add(ri);
    const y = roadY(road.kind, road.bridge);
    const rail = BUSY_ROADS.test(road.kind);
    // U-turn openings (some get barricades in R.6).
    const total = polyLen(road.pts);
    for (let s = OPENING_EVERY; !mappedStreets && s + OPENING < total; s += OPENING_EVERY) {
      const p = pointAt(road.pts, s + OPENING / 2);
      if (!jGrid.near(p[0], p[1])) openings.push({ x: p[0], z: p[1], a: headingAt(road.pts, s + OPENING / 2), y });
    }
    for (const run of clipRuns(road.pts, (x, z, along) => !jGrid.near(x, z) && !nearTunnel(x, z, 8) && !zebraNear(x, z) &&
      (mappedStreets || along % OPENING_EVERY > OPENING))) {
      const c = densify(run, 12);
      if (mappedStreets) {
        if (polyLen(run) < 8) continue;
        const highway = road.kind === 'trunk';
        divider(highway ? 'highway' : 'main', offsetLine(c, MAIN_DIVIDER_W / 2), offsetLine(c, -MAIN_DIVIDER_W / 2), c, y, highway ? 'blocks' : 'triangles', !highway);
        lightsAlong(c, y);
        continue;
      }
      median(offsetLine(c, MEDIAN_W / 2), offsetLine(c, -MEDIAN_W / 2), y, rail, c);
      lightsAlong(c, y);
    }
  });

  if (mappedStreets) {
    twinDividers(map, ctx, (x, z, m) => nearTunnel(x, z, m), zebraNear, out, divider, lightsAlong);
    junctionDividers(map, ctx, nearTunnel, zebraNear, out, divider);
  }

  /* R.2 (c): centre barriers on two-way flyovers and big bridges. */
  for (const road of map.roads) {
    if (!(road.bridge || road.lift) || road.oneway || road.width < 11 || road.id === -1) continue;
    if (mappedStreets && !road.divider) continue;
    const p = roadProfile(road);
    out.barriers.push({ pts: p.pts, y: p.y });
    for (let k = 1; k < p.pts.length; k++) {
      const lo = Math.min(p.y[k - 1], p.y[k]) - 0.8;
      const hi = Math.max(p.y[k - 1], p.y[k]) + 2;
      const l = offsetLine([p.pts[k - 1], p.pts[k]], 0.3);
      const rr = offsetLine([p.pts[k - 1], p.pts[k]], -0.3);
      out.walls.push({ pts: ring(l, rr), lo, hi, top: 1.0 });
    }
  }

  /* R.3: kerbs, footpaths, islands, speed breakers. */
  for (const kerb of kerbLines(map)) {
    if (map.roads[kerb.road]?.tunnel) continue;
    out.kerbs.push(kerb.pts);
    if (!mappedStreets) continue;
    const offset = KERB_W / 2;
    const inner = offsetLine(kerb.pts, kerb.side * offset);
    for (const run of clipRuns(inner, (x, z) => !ctx.nearRoad(x, z, 0.2, kerb.road) && !ctx.inBuilding(x, z))) {
      if (map.corners && polyLen(run) < 3) continue; // a scrap
      const l = densify(run, 6);
      const fits = (w: number): { r: Pt[]; ok: boolean[] } => {
        const r = offsetLine(l, kerb.side * w), mid = offsetLine(l, kerb.side * w / 2);
        return { r, ok: r.map((p, k) => [p, mid[k]].every(([x, z]) => !ctx.nearRoad(x, z, 0.2, kerb.road) && !ctx.inBuilding(x, z) && !ctx.inWater(x, z))) };
      };
      const wide = fits(FOOTPATH_WIDE), narrow = fits(FOOTPATH_NARROW);
      const w = l.map((_, k) => (wide.ok[k] ? FOOTPATH_WIDE : narrow.ok[k] ? FOOTPATH_NARROW : 0));
      const r = l.map((_, k) => (wide.ok[k] ? wide : narrow).r[k]);
      const mid = l.map(([x, z], k): Pt => [(x + r[k][0]) / 2, (z + r[k][1]) / 2]);
      for (let k = 1; k < l.length; k++) {
        if (!w[k - 1] || !w[k]) continue;
        out.footpaths.push({ l: [l[k - 1], l[k]], r: [r[k - 1], r[k]], y: kerb.y });
        out.raised.push({ ax: mid[k - 1][0], az: mid[k - 1][1], bx: mid[k][0], bz: mid[k][1], hw: (w[k - 1] + w[k]) / 4, h: kerb.y + 0.2, bump: false });
      }
    }
  }
  // Footpaths and crossings from the map, but never on top of ours, and crossings only on the road.
  const ours = new Grid<Raised>(16);
  for (const r of out.raised) if (!r.ring) ours.add(r, Math.min(r.ax, r.bx) - 8, Math.min(r.az, r.bz) - 8, Math.max(r.ax, r.bx) + 8, Math.max(r.az, r.bz) + 8);
  const lit = map.corners ? junctionsOf(map).list : [];
  for (const path of map.pedestrianWays ?? []) {
    const crossing = path.kind === 'crossing';
    const doubled = (x: number, z: number): boolean => crossing
      ? !!map.corners && (!ctx.nearRoad(x, z, 0) || lit.some((j) => Math.hypot(j.x - x, j.z - z) < 45))
      : !!map.corners && ours.some(x, z, 0, (r) => {
        const d = segDist(x, z, r.ax, r.az, r.bx, r.bz) - r.hw - path.width / 2;
        return d < 0.6 || (d < 5 && along(path.pts, x, z, r)); // or it runs beside ours
      });
    for (const run of clipRuns(path.pts, (x, z) => !ctx.inBuilding(x, z) && !ctx.inWater(x, z) && !doubled(x, z) && (crossing || !ctx.nearRoad(x, z, 0)))) {
      if (map.corners && polyLen(run) < (crossing ? 3 : 4)) continue; // a scrap
      const c = densify(run, crossing ? 0.6 : 6);
      const hw = path.width / 2;
      const l = offsetLine(c, hw), r = offsetLine(c, -hw);
      out.footpaths.push({ l, r, y: crossing ? -0.025 : -0.17, crossing });
      if (path.kind !== 'sidewalk') continue;
      for (let k = 1; k < c.length; k++) out.raised.push({ ax: c[k - 1][0], az: c[k - 1][1], bx: c[k][0], bz: c[k][1], hw, h: 0.03, bump: false });
    }
  }
  // Put the paired light arms over the flyover from the inner parapet.
  // Both the base and the light pool follow deck height, never the road below.
  for (const road of map.roads) {
    if (![240045217, 240045214, 1427243637].includes(road.id)) continue;
    const { pts, y } = roadProfile(road);
    let distance = 0, next = LIGHT_EVERY / 2;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      while (next <= distance + len && len > 0) {
        const t = (next - distance) / len;
        const x = a[0] + dx * t - dz / len * road.width / 2;
        const z = a[1] + dz * t + dx / len * road.width / 2;
        const deck = y[i-1] + (y[i] - y[i-1]) * t;
        if (deck > groundY(x, z) + 0.85) {
          out.lights.push({ x, z, y: deck - groundY(x, z), h: Math.atan2(dx, dz) });
        }
        next += LIGHT_EVERY;
      }
      distance += len;
    }
  }
  if (hasRajStreet(map)) {
    // Green beds in the two corners between the footpath and the free left turns.
    for (const bed of RAJ_BEDS) {
      if (!bed.every(([x, z]) => !ctx.nearRoad(x, z, 0.3) && !ctx.inBuilding(x, z) && !out.raised.some((r) => !r.ring && segDist(x, z, r.ax, r.az, r.bx, r.bz) < r.hw + 0.1))) continue;
      const [x, z] = bed[0];
      out.islands.push({ ring: bed, y: 0.12, splitter: true, bed: true });
      out.raised.push({ ax: x, az: z, bx: x, bz: z, hw: 0, h: 0.32, bump: false, ring: bed });
    }
    for (const u of [-24, 21]) {
      const [x, z] = rajPoint(u, -11.7);
      out.lights.push({ x, z, y: 0.26, h: -0.39 });
    }
    out.lights.push({ x: 1967.55, z: -2178.38, y: 0.56, h: 0 });
  }
  // RS Road is an unsignalised roundabout. Its planted centre must survive
  // changes to the traffic-light spacing and stay clear of every entry lane.
  const rs = map.roads.find(r => r.id === 279947197 && r.roundabout);
  if (rs) {
    const x = 1760.6, z = -2443.25;
    let radius = 9.5;
    for (const road of map.roads) for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i];
      radius = Math.min(radius, segDist(x, z, ...a, ...b) - road.width / 2 - 0.45);
    }
    if (radius > 5) {
      const ring: Pt[] = Array.from({ length: 32 }, (_, i) =>
        [x + Math.sin(i * Math.PI / 16) * radius, z + Math.cos(i * Math.PI / 16) * radius]);
      out.islands.push({ ring, y: 0.12, garden: true });
      out.kerbs.push([...ring, ring[0]]);
      out.raised.push({ ax: x, az: z, bx: x, bz: z, hw: 0, h: 0.32, bump: false, ring });
      // Paved nose between the departing south and incoming south-east arms.
      const tip: Pt[] = [[1771.6, -2407.3], [1772.4, -2407.3], [1785.5, -2396.3],
        [1784.8, -2394.8], [1774.1, -2394.8], [1773, -2395.8]];
      if (tip.every(([a, b]) => !ctx.nearRoad(a, b, 0.3) && !ctx.inBuilding(a, b))) {
        out.islands.push({ ring: tip, y: 0.12, splitter: true });
        out.kerbs.push([...tip, tip[0]]);
        out.raised.push({ ax: 1776, az: -2401, bx: 1776, bz: -2401, hw: 0, h: 0.32, bump: false, ring: tip });
      }
      for (const h of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
        out.lights.push({ x: x + Math.sin(h) * (radius - 1), z: z + Math.cos(h) * (radius - 1), h, y: 0.32 });
      }
    }
  }
  // Zebra ends: a dropped kerb with yellow tiles.
  if (map.corners) for (const j of junctionsOf(map).list) for (const c of j.zebras) {
    const l = Math.hypot(c.to[0] - c.from[0], c.to[1] - c.from[1]) || 1;
    const ux = (c.to[0] - c.from[0]) / l, uz = (c.to[1] - c.from[1]) / l;
    for (const [p, s] of [[c.from, -1], [c.to, 1]] as const) {
      const x = p[0] + ux * s * 0.85, z = p[1] + uz * s * 0.85;
      if (!ctx.inBuilding(x, z) && !out.landings.some((o) => Math.hypot(o.x - x, o.z - z) < 2.5)) out.landings.push({ x, z, h: Math.atan2(ux, uz) });
    }
  }
  // The middle of a circle is a garden, with the outline the map build found.
  for (const ring of map.corners?.islands ?? []) {
    let x = 0, z = 0;
    for (const p of ring) {
      x += p[0] / ring.length;
      z += p[1] / ring.length;
    }
    if (hasRajStreet(map) && Math.hypot(x - rajPoint(0, 0)[0], z - rajPoint(0, 0)[1]) < 4) continue; // the police island stands there (landmarkModels.ts)
    if (out.islands.some((is) => pointInRing(x, z, is.ring)) || ctx.nearRoad(x, z, 0.5) || ctx.inBuilding(x, z)) continue;
    out.islands.push({ ring, y: 0.12 });
    out.kerbs.push([...ring, ring[0]]);
    out.raised.push({ ax: x, az: z, bx: x, bz: z, hw: 0, h: 0.32, bump: false, ring });
  }
  // Roundabout centres: lit junctions whose nodes sit round a circle.
  if (!map.corners) for (const j of junctionsOf(map).list) {
    if (j.nodes.size < 3 || out.islands.some(is => is.garden && pointInRing(j.x, j.z, is.ring))) continue;
    let minD = Infinity;
    let widest = 0;
    for (const n of j.nodes) {
      const [nx, nz] = map.graph.nodes[n];
      minD = Math.min(minD, Math.hypot(nx - j.x, nz - j.z));
    }
    let tagged = false;
    for (const e of map.graph.edges) {
      if (!j.nodes.has(e.a) || !j.nodes.has(e.b)) continue;
      const road = map.roads[e.road];
      widest = Math.max(widest, road.width / 2);
      tagged ||= !!road.roundabout;
    }
    if (mappedStreets && (!tagged || ctx.nearRoad(j.x, j.z, 0))) continue;
    const rad = minD - widest - 0.6;
    if (rad < 2.2 || widest === 0) continue;
    const rr: Pt[] = [];
    for (let k = 0; k < 20; k++) rr.push([j.x + Math.sin((k / 20) * Math.PI * 2) * rad, j.z + Math.cos((k / 20) * Math.PI * 2) * rad]);
    out.islands.push({ ring: rr, y: 0.12 });
    out.kerbs.push([...rr, rr[0]]);
    out.raised.push({ ax: j.x, az: j.z, bx: j.x, bz: j.z, hw: 0, h: 0.32, bump: false, ring: rr });
  }
  const bumps = map.props.bumps ?? [];
  for (let i = 0; i + 3 < bumps.length; i += 4) {
    const x = bumps[i] / 10, z = bumps[i + 1] / 10, a = (bumps[i + 2] * Math.PI) / 180, hw = bumps[i + 3] / 10;
    out.bumps.push({ x, z, a, hw });
    // Across the road: right of forward (sin a, cos a) is (-cos a, sin a).
    out.raised.push({ ax: x - Math.cos(a) * hw, az: z + Math.sin(a) * hw, bx: x + Math.cos(a) * hw, bz: z - Math.sin(a) * hw, hw: BUMP_HW, h: BUMP_H, bump: true });
  }

  // Mapped compound boundaries share the static collision and geometry chunks.
  // Leave mapped entrances and mapped carriageways clear, and the public buildings, which have
  // their own wall and gate: an old wall closed off the museum's whole front.
  // Hospital Side's old wall goes round the whole campus (civic/campusLand.ts).
  const campusPaths = new Grid<{ a: Pt; b: Pt; r: number }>(32);
  for (const path of map.pedestrianWays ?? []) for (let i = 1; i < path.pts.length; i++) {
    const a = path.pts[i - 1], b = path.pts[i], r = path.width / 2 + 0.5;
    campusPaths.add({ a, b, r }, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r,
      Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r);
  }
  for (const wall of [...(map.props.boundaryWays ?? []), ...campusWalls(map)]) {
    const gates = (map.props.boundaryGates ?? []).filter(({ at }) =>
      wall.pts.some((p, i) => i > 0 && segDist(...at, ...wall.pts[i - 1], ...p) <= 0.65));
    const clearPoint = (x: number, z: number): boolean => !ctx.nearRoad(x, z, 0.4) &&
      !campusPaths.near(x, z).some(({ a, b, r }) => segDist(x, z, ...a, ...b) < r) &&
      !gates.some(({ at, w }) => Math.hypot(x - at[0], z - at[1]) < w / 2) &&
      !(map.civic ?? []).some((s) => onPlot(s, x, z, 2)) &&
      !ctx.inBuilding(x, z) && !ctx.inWater(x, z);
    for (let i = 1; i < wall.pts.length; i++) {
      const line = densify([wall.pts[i - 1], wall.pts[i]], 1);
      for (const run of clipRuns(line, clearPoint)) {
        for (const [a, b] of pieces(run, 6)) {
          const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.2 || !clearPoint(mx, mz)) continue;
          const bottom = Math.min(groundY(...a), groundY(...b));
          const top = Math.max(groundY(...a), groundY(...b)) + wall.h;
          out.compoundWalls.push({ a, b, h: wall.h, fence: wall.kind === 'fence' });
          out.walls.push({ pts: [a, b], lo: bottom - 0.2, hi: top, top: wall.h });
        }
      }
    }
  }

  /* R.4: railway walls round the station, fences along the line in the city. */
  const station = map.landmarks.find((l) => l.id === 'station');
  const crossings = map.props.crossings;
  const platforms = map.props.platforms;
  const approaches = stationWalkway(map).filter((span) => span.ramp);
  // The women's college looks onto the road beside the line: no railway wall between its gate and that road.
  const inFront = (x: number, z: number): boolean => (map.civic ?? []).some((s) => {
    const [px, pz] = toPlot(s, x, z);
    return Math.abs(px) < s.plot[0] / 2 && pz > -1 && pz < 8;
  });
  for (const run of map.rail) {
    if (run.bridge && run.overWater) continue;
    const line = densify(run.pts, 3);
    for (const side of [1, -1]) {
      const edge = offsetLine(line, side * FENCE_OFF);
      const keep = (x: number, z: number): boolean =>
        ctx.city(x, z) &&
        ctx.trackDist(x, z) > FENCE_OFF - 0.8 &&
        !ctx.nearRoad(x, z, 2.5) &&
        !crossings.some((c) => Math.hypot(c.x - x, c.z - z) < c.hw + 5) &&
        !inFront(x, z) &&
        !approaches.some(({ a, b }) => segDist(x, z, a[0], a[1], b[0], b[1]) < STATION_BRIDGE_WIDTH / 2 + 1) &&
        !platforms.some((p) => pointInRing(x, z, p.pts)) &&
        !ctx.inBuilding(x, z) &&
        !ctx.inWater(x, z);
      for (const r of clipRuns(edge, keep)) {
        const mid = r[Math.floor(r.length / 2)];
        const nearStation = station && Math.hypot(mid[0] - station.x, mid[1] - station.z) < STATION_R;
        if (nearStation) {
          out.stationWalls.push(r);
          for (let i = 1; i < r.length; i++) {
            const top = Math.max(groundY(...r[i - 1]), groundY(...r[i])) + 2.35;
            out.walls.push({ pts: [r[i - 1], r[i]], hi: top, top: 2.35 });
          }
        } else for (const [a, b] of pieces(r, FENCE_PANEL)) addBreak('fence', a, b, groundY((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), true);
      }
    }
  }

  /* R.5: canal railings, river embankments and ghats, stone edges, bridge railings. */
  const canals = map.waterways.filter((w) => w.kind === 'canal' && !w.part);
  const namedBank = (name = ''): boolean => /tungabhadra|handri|cudd?app?ah/i.test(name);
  const bankChannels = new Grid<{ a: Pt; b: Pt; r: number }>(64);
  for (const w of map.waterways.filter(w => !w.part && namedBank(w.name))) {
    for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1], b = w.pts[i], r = w.w / 2 + (w.kind === 'canal' ? 12 : 110);
      bankChannels.add({ a, b, r }, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r,
        Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r);
    }
  }
  const closedBanks: [Pt, Pt][] = [];
  const canalSegs = new Grid<{ a: Pt; b: Pt; r: number }>(32);
  for (const c of canals) {
    for (let i = 1; i < c.pts.length; i++) {
      const a = c.pts[i - 1], b = c.pts[i], r = c.w / 2 + 6;
      canalSegs.add({ a, b, r }, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r);
    }
  }
  const canalNear = (x: number, z: number): boolean => canalSegs.near(x, z).some((c) => segDist(x, z, c.a[0], c.a[1], c.b[0], c.b[1]) < c.r);
  for (const c of canals) {
    if (namedBank(c.name)) continue;
    for (const side of [1, -1]) {
      const edge = offsetLine(densify(c.pts, 8), side * (c.w / 2 + 0.125));
      const keep = (x: number, z: number): boolean => ctx.city(x, z) && !ctx.nearRoad(x, z, 2) && ctx.nearRoad(x, z, 25);
      for (const r of clipRuns(edge, keep)) railings(r, (x, z) => groundY(x, z) + 0.45, true);
    }
  }
  // Water edges in 4 m pieces (like the collision banks): stone edge by roads, embankment elsewhere on the rivers.
  const bankSpots: { x: number; z: number; nx: number; nz: number }[] = [];
  for (const w of map.water) {
    for (const rng of [w.pts, ...(w.holes ?? [])]) {
      for (let i = 0; i < rng.length; i++) {
        const p = rng[i], q = rng[(i + 1) % rng.length];
        const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len < 0.01) continue;
        const n = Math.max(1, Math.ceil(len / 4));
        for (let k = 0; k < n; k++) {
          const a: Pt = [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n];
          const b: Pt = [p[0] + ((q[0] - p[0]) * (k + 1)) / n, p[1] + ((q[1] - p[1]) * (k + 1)) / n];
          const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
          if (bankChannels.near(mx, mz).some(c => segDist(mx, mz, ...c.a, ...c.b) < c.r)) {
            const nx = -(q[1] - p[1]) / len, nz = (q[0] - p[0]) / len;
            const wetLeft = ctx.inWater(mx + nx * 0.35, mz + nz * 0.35);
            const wetRight = ctx.inWater(mx - nx * 0.35, mz - nz * 0.35);
            if (wetLeft && wetRight) continue; // internal edge between overlapping water strips
            const bridge = ctx.roadSegs.some(mx, mz, 18, s => map.roads[s.road].bridge &&
              segDist(mx, mz, s.ax, s.az, s.bx, s.bz) < s.hw + 0.75);
            if (!bridge) {
              closedBanks.push([a, b]);
              if (wetLeft !== wetRight && ctx.city(mx, mz)) {
                const side = wetLeft ? -1 : 1;
                bankSpots.push({ x: mx, z: mz, nx: side * nx, nz: side * nz });
              }
            }
            continue;
          }
          if (!ctx.city(mx, mz) || ctx.nearRoad(mx, mz, 1)) continue; // roads crossing: gaps, as the banks
          if (!canalNear(mx, mz) && ctx.nearRoad(mx, mz, 12) && !ctx.inBuilding(mx, mz)) {
            out.stoneEdges.push([a, b]);
            out.walls.push({ pts: [a, b], hi: Math.max(groundY(...a), groundY(...b)) + 0.8, top: 0.8 });
            continue;
          }
          if (canalNear(mx, mz)) continue;
          // Embankment on the land side.
          const dx = (b[0] - a[0]) / (len / n), dz = (b[1] - a[1]) / (len / n);
          let nx = -dz, nz = dx;
          if (ctx.inWater(mx + nx * 2, mz + nz * 2)) {
            nx = -nx;
            nz = -nz;
          }
          if (ctx.inWater(mx + nx * 2, mz + nz * 2) || ctx.inBuilding(mx + nx * BUND_OFF, mz + nz * BUND_OFF)) continue;
          bankSpots.push({ x: mx, z: mz, nx, nz });
          const a2: Pt = [a[0] + nx * BUND_OFF, a[1] + nz * BUND_OFF], b2: Pt = [b[0] + nx * BUND_OFF, b[1] + nz * BUND_OFF];
          out.bunds.push([a2, b2]);
          out.raised.push({ ax: a2[0], az: a2[1], bx: b2[0], bz: b2[1], hw: BUND_HW, h: BUND_H, bump: true });
        }
      }
    }
  }
  // Ghats on the real water's edge; no embankment right there.
  out.ghats.push(...pickGhats(map, bankSpots));
  const clear = (x: number, z: number): boolean => !out.ghats.some((g) => Math.hypot(g.x - x, g.z - z) < 10);
  for (const [a, b] of closedBanks) {
    if (!clear((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
    out.stoneEdges.push([a, b]);
    out.walls.push({ pts: [a, b], hi: Math.max(groundY(...a), groundY(...b)) + 0.8, top: 0.8 });
  }
  out.bunds = out.bunds.filter(([a, c]) => clear((a[0] + c[0]) / 2, (a[1] + c[1]) / 2));
  out.raised = out.raised.filter((r) => !r.bump || r.hw !== BUND_HW || clear((r.ax + r.bx) / 2, (r.az + r.bz) / 2));
  for (const road of map.roads) {
    if ((!road.bridge && !road.lift) || road.id === -1) continue;
    const p = roadProfile(road);
    const hw = road.width / 2 + 0.3;
    for (const side of [1, -1]) {
      const edge = offsetLine(p.pts, side * hw);
      if (road.bridge) out.bridgeRails.push({ pts: edge, y: p.y });
      else for (let i = 1; i < edge.length; i++) {
        if (Math.min(p.y[i] - groundY(...p.pts[i]), p.y[i - 1] - groundY(...p.pts[i - 1])) < 0.85) continue;
        out.bridgeRails.push({ pts: edge.slice(i - 1, i + 1), y: p.y.slice(i - 1, i + 1) });
      }
    }
  }

  /* R.6: barricades and cones. */
  const rng = makeRng(20261127);
  const nearReviewed = (x: number, z: number): boolean => ctx.roadSegs.some(x, z, 24, (s) =>
    !!map.roads[s.road].reviewed && segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.hw + 18
  );
  for (const j of junctionsOf(map).list) {
    if (j.police || nearReviewed(j.x, j.z) || nearTunnel(j.x, j.z, 20)) continue;
    // Channel the widest way in: a short row on its centre line before the stop line.
    const ap = j.approaches.reduce((p, q) => (q.hw > p.hw ? q : p), j.approaches[0]);
    if (!ap) continue;
    const road = roadOfEdge(map, ap.edge);
    if (!road || road.oneway || out.dividedRoads.has(map.roads.indexOf(road)) || out.dividedEdges.has(ap.edge)) continue;
    const off = road.width * 0.25; // the stop point is on the left lane; the centre is this far right
    const cx = ap.stop[0] - Math.cos(ap.heading) * off, cz = ap.stop[1] + Math.sin(ap.heading) * off;
    for (let k = 0; k < 3; k++) {
      const x = cx - Math.sin(ap.heading) * (2 + k * 3), z = cz - Math.cos(ap.heading) * (2 + k * 3);
      addItem('barrier', x, z, ap.heading, 1.4, groundY(x, z) + 0.12);
    }
  }
  // Road works: one lane closed for 24 m.
  const worksSpots: Pt[] = [];
  const candidates = map.roads.map((r, i) => ({ r, i })).filter(({ r }) => !r.reviewed && MAJOR.test(r.kind) && !r.oneway && !r.bridge && !r.lift && r.width >= 9 && r.id !== -1 && polyLen(r.pts) > 120);
  for (let tries = 0; tries < 400 && worksSpots.length < WORKS && candidates.length; tries++) {
    const { r } = candidates[Math.floor(rng() * candidates.length)];
    const s = 40 + rng() * (polyLen(r.pts) - 80);
    const [x, z] = pointAt(r.pts, s);
    if (!ctx.city(x, z) || jGrid.near(x, z) || nearReviewed(x, z) || nearTunnel(x, z, 24) ||
      worksSpots.some((w) => Math.hypot(w[0] - x, w[1] - z) < 800)) continue;
    worksSpots.push([x, z]);
    const h = headingAt(r.pts, s);
    const ux = Math.sin(h), uz = Math.cos(h);
    const lx = Math.cos(h), lz = -Math.sin(h); // left of travel
    const lane = r.width * 0.25;
    const y = groundY(x, z) + roadY(r.kind, false);
    const c = (t: number, off: number): Pt => [x + ux * t + lx * off, z + uz * t + lz * off];
    out.works.push([c(-WORKS_LEN / 2 + 2, lane - 1.6), c(WORKS_LEN / 2 - 2, lane - 1.6), c(WORKS_LEN / 2 - 2, lane + 1.6), c(-WORKS_LEN / 2 + 2, lane + 1.6)]);
    for (let t = -WORKS_LEN / 2; t <= WORKS_LEN / 2; t += 3) {
      const [px, pz] = c(t, 0.4);
      addItem('cone', px, pz, h, 0.4, y);
    }
    for (const t of [-WORKS_LEN / 2, WORKS_LEN / 2]) {
      const [px, pz] = c(t, lane);
      addItem('barrier', px, pz, h + Math.PI / 2, 1.4, y);
    }
  }
  // Police checkposts where the highways leave the city.
  const exits: { x: number; z: number; h: number; road: Road; d: number }[] = [];
  for (const road of map.roads) {
    if (!/^trunk$/.test(road.kind) || road.bridge || road.lift || road.id === -1) continue;
    const pts = densify(road.pts, 20);
    for (let k = 1; k < pts.length; k++) {
      const inA = ctx.city(pts[k - 1][0], pts[k - 1][1]);
      const inB = ctx.city(pts[k][0], pts[k][1]);
      if (inA === inB) continue;
      const [x, z] = inA ? pts[k - 1] : pts[k];
      exits.push({ x, z, h: Math.atan2(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]), road, d: Math.hypot(x - map.spawn.x, z - map.spawn.z) });
    }
  }
  exits.sort((p, q) => q.d - p.d);
  const posts: typeof exits = [];
  for (const e of exits) {
    if (posts.length >= CHECKPOSTS) break;
    if (jGrid.near(e.x, e.z) || nearReviewed(e.x, e.z) || posts.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < 1000)) continue;
    posts.push(e);
  }
  for (const e of posts) {
    const lane = e.road.oneway ? 0 : e.road.width * 0.25;
    const lx = Math.cos(e.h), lz = -Math.sin(e.h);
    const ux = Math.sin(e.h), uz = Math.cos(e.h);
    const y = groundY(e.x, e.z) + roadY(e.road.kind, false);
    // Staggered: one barricade on each lane, 8 m apart, so traffic weaves through.
    addItem('barrier', e.x + lx * lane, e.z + lz * lane, e.h + Math.PI / 2, 1.4, y);
    addItem('barrier', e.x - lx * lane + ux * 8, e.z - lz * lane + uz * 8, e.h + Math.PI / 2, 1.4, y);
    const bx = e.x + lx * (e.road.width / 2 + 3), bz = e.z + lz * (e.road.width / 2 + 3);
    if (!ctx.inBuilding(bx, bz)) {
      out.booths.push({ x: bx, z: bz, a: e.h });
      const ring = boxRing(bx, bz, e.h, BOOTH, BOOTH), g = groundY(bx, bz);
      out.walls.push({ pts: [...ring, ring[0]], lo: g - 1, hi: g + 2.5 });
    }
  }
  // Every other U-turn opening on the divided roads is closed with barricades.
  openings.forEach((o, k) => {
    if (k % 2) return;
    for (const t of [-4, 0, 4]) {
      const x = o.x + Math.sin(o.a) * t, z = o.z + Math.cos(o.a) * t;
      addItem('barrier', x, z, o.a, 1.4, groundY(x, z) + o.y);
    }
  });
  return out;
}

type AddDivider = (style: DividerStyle, l: Pt[], r: Pt[], c: Pt[], y: number, finish: Median['finish'], fence: boolean) => void;
type NearTunnel = (x: number, z: number, margin: number) => boolean;

const styleOf = (kind: string): DividerStyle | null =>
  kind === 'trunk' ? 'highway' : kind === 'primary' || kind === 'secondary' ? 'main' : kind === 'tertiary' ? 'link' : null;

/** A stretch of divider between two one-way roads; `l` is on the left going along it. */
interface Chain {
  style: DividerStyle;
  l: Pt[];
  r: Pt[];
  c: Pt[];
  road: Road;
  partner: Road;
}

/**
 * R.2 (a): the space between the two ways of a highway, main road or connecting road. It is cut only
 * where another road really crosses it, so a side street that joins one way does not open it.
 */
function twinDividers(map: MapData, ctx: Context, nearTunnel: NearTunnel, zebraNear: (x: number, z: number) => boolean, out: Borders, add: AddDivider, lightsAlong: (line: Pt[], y: number) => void): void {
  const twins = map.roads.map((r, i) => ({ r, i })).filter(({ r }) => r.oneway && r.carriageway && !r.roundabout && !r.bridge && !r.tunnel && r.id !== -1 && styleOf(r.kind));
  const samples = new Grid<{ road: number; x: number; z: number; dx: number; dz: number }>(24);
  type Twin = { road: number; x: number; z: number; d: number };
  const sampleOf = new Map<number, { x: number; z: number; dx: number; dz: number; up: boolean }[]>();
  for (const { r, i } of twins) {
    const pts = densify(r.pts, 5);
    const list = pts.map((p, k) => {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return { x: p[0], z: p[1], dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l, up: false };
    });
    // A way up to a flyover: only its flat part gets a divider (the ramp has its own sides).
    if (r.lift) for (const s of list) {
      s.up = r.lift.some((h, k) => k > 0 && (h > 0.05 || r.lift![k - 1] > 0.05) &&
        segDist(s.x, s.z, r.pts[k - 1][0], r.pts[k - 1][1], r.pts[k][0], r.pts[k][1]) < 3);
    }
    for (const s of list) if (!s.up) samples.add({ road: i, x: s.x, z: s.z, dx: s.dx, dz: s.dz }, s.x, s.z, s.x, s.z);
    sampleOf.set(i, list);
  }
  /** Does a road cross the divider at (x, z), which runs along (dx, dz)? */
  const crossed = (x: number, z: number, dx: number, dz: number): boolean =>
    ctx.roadSegs.some(x, z, CROSSING_ROOM, (s) => {
      if (segDist(x, z, s.ax, s.az, s.bx, s.bz) > s.hw + CROSSING_ROOM) return false;
      const road = map.roads[s.road];
      const l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
      if (road.oneway && road.carriageway && Math.abs((s.bx - s.ax) * dx + (s.bz - s.az) * dz) / l > 0.85) return false;
      const a = (s.ax - x) * dz - (s.az - z) * dx, b = (s.bx - x) * dz - (s.bz - z) * dx;
      return Math.min(a, b) < 0.3 && Math.max(a, b) > -0.3;
    });
  const shut = (x: number, z: number, dx: number, dz: number): boolean =>
    zebraNear(x, z) || crossed(x, z, dx, dz) || ctx.inBuilding(x, z) || ctx.inWater(x, z) || nearTunnel(x, z, 8);

  let chains: Chain[] = [];
  for (const { r, i } of twins) {
    const style = styleOf(r.kind)!;
    let cur: Chain | null = null;
    let last: { a: Pt; b: Pt; open: boolean } | null = null;
    for (const s of sampleOf.get(i)!) {
      if (s.up) {
        cur = last = null;
        continue;
      }
      let found: Twin | null = null;
      samples.each(s.x, s.z, TWIN_MAX_GAP + 11, (o) => {
        if (o.road === i || o.dx * s.dx + o.dz * s.dz > -0.85 || styleOf(map.roads[o.road].kind) !== style) return;
        if (Math.abs((o.x - s.x) * s.dx + (o.z - s.z) * s.dz) > 4) return;
        const d = Math.hypot(o.x - s.x, o.z - s.z);
        if (!found || d < found.d) found = { road: o.road, x: o.x, z: o.z, d };
      });
      const best = found as Twin | null;
      const other = best && map.roads[best.road];
      const gap = best && other ? best.d - r.width / 2 - other.width / 2 : -1;
      const mx = best ? (s.x + best.x) / 2 : 0, mz = best ? (s.z + best.z) / 2 : 0;
      const open = !best || gap < TWIN_MIN_GAP || gap > TWIN_MAX_GAP || shut(mx, mz, s.dx, s.dz);
      // Where the divider is open, asphalt joins the two ways instead of bare earth.
      // A main road's divider is slim: road surface fills the rest of a wide gap.
      const most = style === 'main' ? MAIN_DIVIDER_W : style === 'link' ? LINK_DIVIDER_W : Infinity;
      const slim = gap > most + 0.15;
      if (best && other && gap > 0 && gap < (slim ? TWIN_MAX_GAP : FILL_MAX_GAP) && (!open || (!ctx.inBuilding(mx, mz) && !ctx.inWater(mx, mz) && !nearTunnel(mx, mz, 8)))) {
        const t = (r.width / 2 - 0.2) / best.d, u = 1 - (other.width / 2 - 0.2) / best.d;
        const a: Pt = [s.x + (best.x - s.x) * t, s.z + (best.z - s.z) * t], b: Pt = [s.x + (best.x - s.x) * u, s.z + (best.z - s.z) * u];
        if (last && (open || last.open || slim)) out.fills.push({ l: [last.a, a], r: [last.b, b], y: roadY(r.kind, false) });
        last = { a, b, open };
      } else last = null;
      // Each pair once, from the road that comes first in the map.
      if (!best || !other || best.road < i || open) {
        cur = null;
        continue;
      }
      const edge = Math.max(Math.min(0.03, (gap - 0.4) / 2), (gap - most) / 2);
      const ux = (best.x - s.x) / best.d, uz = (best.z - s.z) / best.d;
      const a: Pt = [s.x + ux * (r.width / 2 + edge), s.z + uz * (r.width / 2 + edge)];
      const b: Pt = [best.x - ux * (other.width / 2 + edge), best.z - uz * (other.width / 2 + edge)];
      if (!cur) chains.push((cur = { style, l: [], r: [], c: [], road: r, partner: other }));
      cur.l.push(a);
      cur.r.push(b);
      cur.c.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      out.dividedRoads.add(i);
      out.dividedRoads.add(best.road);
    }
  }

  // The map cuts roads into many pieces: join the dividers that run on from one piece to the next.
  const turned = (c: Chain): Chain => ({ ...c, l: c.r.slice().reverse(), r: c.l.slice().reverse(), c: c.c.slice().reverse() });
  chains = chains.filter((c) => c.c.length > 1);
  const joined: Chain[] = [];
  while (chains.length) {
    let cur = chains.shift()!;
    for (let end = 0; end < 2; end++) {
      for (;;) {
        const p = cur.c[cur.c.length - 1], q = cur.c[cur.c.length - 2];
        const L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
        const dx = (p[0] - q[0]) / L, dz = (p[1] - q[1]) / L;
        let best: { k: number; next: Chain; d: number } | null = null;
        chains.forEach((other, k) => {
          if (other.style !== cur.style) return;
          for (const next of [other, null]) {
            const from = next ? other.c[0] : other.c[other.c.length - 1];
            const d = Math.hypot(from[0] - p[0], from[1] - p[1]);
            if (d > JOIN || (best && d >= best.d) || (from[0] - p[0]) * dx + (from[1] - p[1]) * dz < -0.5) continue;
            const n = next ?? turned(other);
            const nx = n.c[1][0] - n.c[0][0], nz = n.c[1][1] - n.c[0][1];
            if ((nx * dx + nz * dz) / (Math.hypot(nx, nz) || 1) < 0.7) continue;
            if (d > 1 && shut((from[0] + p[0]) / 2, (from[1] + p[1]) / 2, dx, dz)) continue;
            best = { k, next: n, d };
          }
        });
        const hit = best as { k: number; next: Chain; d: number } | null;
        if (!hit) break;
        chains.splice(hit.k, 1);
        const skip = hit.d < 1 ? 1 : 0;
        cur = { ...cur, l: [...cur.l, ...hit.next.l.slice(skip)], r: [...cur.r, ...hit.next.r.slice(skip)], c: [...cur.c, ...hit.next.c.slice(skip)] };
      }
      cur = turned(cur);
    }
    joined.push(cur);
  }

  for (const chain of joined) {
    const parts = chain.style === 'highway' ? openUp(chain) : [chain];
    parts.forEach((p, k) => {
      const q = parts[k + 1];
      if (q) out.fills.push({ l: [p.l[p.l.length - 1], q.l[0]], r: [p.r[p.r.length - 1], q.r[0]], y: roadY(chain.road.kind, false) });
    });
    for (const { l, r, c } of parts.map(thin)) {
      if (c.length < 2 || polyLen(c) < 6) continue;
      const { road, partner, style } = chain;
      const y = roadY(road.kind, false);
      const wide = l.reduce((s, p, k) => s + Math.hypot(p[0] - r[k][0], p[1] - r[k][1]), 0) / l.length;
      const surveyed = !!(road.reviewed || partner.reviewed);
      roundNose(l, r, c);
      for (const line of [l, r, c]) line.reverse();
      roundNose(l, r, c);
      for (const line of [l, r, c]) line.reverse();
      const finish = style !== 'main' ? 'blocks' : surveyed && road.carriageway !== 'SH27' ? 'flowers' : 'triangles';
      // A surveyed street keeps its garden; other main roads get the low fence unless there is room for plants.
      add(style, l, r, c, y, finish, style === 'main' && !surveyed && wide < TWIN_RAIL_GAP);
      if (style !== 'link' && wide < 8) lightsAlong(c, y);
    }
  }
}

/** Cuts U-turn gaps into a long highway divider. */
function openUp(chain: Chain): { l: Pt[]; r: Pt[]; c: Pt[] }[] {
  const total = polyLen(chain.c);
  const n = Math.floor(total / HIGHWAY_OPENING_EVERY);
  const out: { l: Pt[]; r: Pt[]; c: Pt[] }[] = [];
  let cur: { l: Pt[]; r: Pt[]; c: Pt[] } = { l: [], r: [], c: [] };
  let along = 0;
  chain.c.forEach((p, k) => {
    if (k) along += Math.hypot(p[0] - chain.c[k - 1][0], p[1] - chain.c[k - 1][1]);
    const step = total / (n + 1);
    const nearest = Math.round(along / step);
    if (nearest > 0 && nearest <= n && Math.abs(along - nearest * step) < HIGHWAY_OPENING / 2) {
      if (cur.c.length) out.push(cur);
      cur = { l: [], r: [], c: [] };
      return;
    }
    cur.l.push(chain.l[k]);
    cur.r.push(chain.r[k]);
    cur.c.push(p);
  });
  if (cur.c.length) out.push(cur);
  return out;
}

/** Leaves out points a straight stretch does not need (at most 15 m apart, so it follows the ground). */
function thin({ l, r, c }: { l: Pt[]; r: Pt[]; c: Pt[] }): { l: Pt[]; r: Pt[]; c: Pt[] } {
  const keep = [0];
  const straight = (from: number, to: number): boolean => {
    if (Math.hypot(c[to][0] - c[from][0], c[to][1] - c[from][1]) > 15) return false;
    for (const line of [l, r]) for (let k = from + 1; k < to; k++) {
      if (segDist(line[k][0], line[k][1], line[from][0], line[from][1], line[to][0], line[to][1]) > 0.06) return false;
    }
    return true;
  };
  for (let k = 2; k < c.length; k++) if (!straight(keep[keep.length - 1], k)) keep.push(k - 1);
  if (c.length > 1) keep.push(c.length - 1);
  const pick = (line: Pt[]): Pt[] => keep.map((k) => line[k]);
  return { l: pick(l), r: pick(r), c: pick(c) };
}

/** Rounds the start of a divider, inside its own outline. Collision and paint share these points. */
function roundNose(l: Pt[], r: Pt[], c: Pt[]): void {
  const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const edge of [l, r]) {
    const nose = [[0, 0.16], [0.05, 0.58], [0.14, 0.86], [0.28, 1]]
      .map(([t, w]) => mix(mix(c[0], c[1], t), mix(edge[0], edge[1], t), w));
    edge.splice(0, 1, ...nose);
  }
  c.splice(0, 1, ...[0, 0.05, 0.14, 0.28].map((t) => mix(c[0], c[1], t)));
}

/** The small divider: on a two-way connecting road, only where it meets a main road or a highway. */
function junctionDividers(map: MapData, ctx: Context, nearTunnel: NearTunnel, zebraNear: (x: number, z: number) => boolean, out: Borders, add: AddDivider): void {
  const rank = (kind: string): number => (kind === 'trunk' ? 3 : kind === 'primary' ? 2 : kind === 'secondary' ? 1 : 0);
  const at = new Map<number, { rank: number; hw: number }>();
  map.graph.edges.forEach((e) => {
    const road = map.roads[e.road];
    for (const n of [e.a, e.b]) {
      const was = at.get(n) ?? { rank: 0, hw: 0 };
      at.set(n, { rank: Math.max(was.rank, rank(road.kind)), hw: Math.max(was.hw, road.width / 2) });
    }
  });
  map.graph.edges.forEach((e, ei) => {
    const road = map.roads[e.road];
    if (road.oneway || road.divider || road.bridge || road.lift || road.tunnel || road.id === -1 || road.reviewed || road.pilot) return;
    if (!/^(tertiary|secondary)$/.test(road.kind) || road.width < 7) return;
    for (const start of [true, false]) {
      const here = at.get(start ? e.a : e.b)!, there = at.get(start ? e.b : e.a)!;
      // The road it meets is a bigger one, and this road ends or crosses there.
      if (here.rank <= rank(road.kind)) continue;
      const line = road.pts.slice(e.i0, e.i1 + 1);
      if (!start) line.reverse();
      let from = here.hw + CROSSING_ROOM;
      // At the lights it starts behind the zebra.
      for (let s = from; s < from + 30 && s < polyLen(line); s++) if (zebraNear(...pointAt(line, s))) from = s + 1;
      const to = Math.min(from + LINK_DIVIDER_LEN, polyLen(line) - there.hw - CROSSING_ROOM);
      if (to - from < 7) continue;
      const c: Pt[] = [];
      for (let k = 0, n = Math.ceil((to - from) / 4); k <= n; k++) c.push(pointAt(line, from + ((to - from) * k) / n));
      if (c.some(([x, z]) => ctx.nearRoad(x, z, 1, e.road) || nearTunnel(x, z, 8) || ctx.inWater(x, z))) continue;
      const l = offsetLine(c, LINK_DIVIDER_W / 2), r = offsetLine(c, -LINK_DIVIDER_W / 2);
      add('link', l, r, c, roadY(road.kind, false), 'blocks', false);
      out.dividedEdges.add(ei);
    }
  });
}

/** Does a path run the same way as a strip, at the point of the path nearest (x, z)? */
function along(pts: Pt[], x: number, z: number, r: Raised): boolean {
  let best = Infinity, cos = 0;
  const L = Math.hypot(r.bx - r.ax, r.bz - r.az) || 1;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = segDist(x, z, a[0], a[1], b[0], b[1]);
    if (d >= best) continue;
    best = d;
    cos = Math.abs((b[0] - a[0]) * (r.bx - r.ax) + (b[1] - a[1]) * (r.bz - r.az)) / (L * (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1));
  }
  return cos > 0.94;
}

function zebraFinder(map: MapData): (x: number, z: number) => boolean {
  const zebras = junctionsOf(map).list.flatMap((j) => j.zebras);
  return (x, z) => zebras.some((c) => Math.abs(c.from[0] - x) < 60 && Math.abs(c.from[1] - z) < 60 && onZebra(c, x, z, 0.8));
}

function pointAt(pts: Pt[], s: number): Pt {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (s <= l && l > 0) {
      const t = Math.max(0, s / l);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    s -= l;
  }
  return pts[pts.length - 1];
}

function headingAt(pts: Pt[], s: number): number {
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (s <= l || i === pts.length - 1) return Math.atan2(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    s -= l;
  }
  return 0;
}

function roadOfEdge(map: MapData, edge: number): Road | null {
  const e = map.graph.edges[edge];
  return e ? map.roads[e.road] : null;
}

/** Ghats (Bunny OK'd the proposal): two on the Tungabhadra near the old city, one on the Handri, on bank pieces. */
function pickGhats(map: MapData, banks: { x: number; z: number; nx: number; nz: number }[]): { x: number; z: number; a: number }[] {
  const fort = map.landmarks.find((l) => l.id === 'fort');
  const rv = map.landmarks.find((l) => l.id === 'rajvihar');
  const out: { x: number; z: number; a: number }[] = [];
  const riverDist = (name: RegExp, x: number, z: number): number => {
    let d = Infinity;
    for (const w of map.waterways) {
      if (w.kind !== 'river' || !name.test(w.name ?? '')) continue;
      for (let i = 1; i < w.pts.length; i++) d = Math.min(d, segDist(x, z, w.pts[i - 1][0], w.pts[i - 1][1], w.pts[i][0], w.pts[i][1]) - w.w / 2);
    }
    return d;
  };
  const pick = (name: RegExp, reach: number, near: { x: number; z: number } | undefined, count: number): void => {
    if (!near) return;
    const cand = banks.filter((b) => riverDist(name, b.x, b.z) < reach).sort((p, q) => Math.hypot(p.x - near.x, p.z - near.z) - Math.hypot(q.x - near.x, q.z - near.z));
    let added = 0;
    for (const c of cand) {
      if (added >= count) break;
      if (out.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 400)) continue;
      // Steps lead from the bank down towards the water (away from the land side).
      out.push({ x: c.x, z: c.z, a: Math.atan2(-c.nx, -c.nz) });
      added++;
    }
  };
  pick(/tungabhadra/i, 900, fort, 2);
  pick(/handri/i, 80, rv, 1);
  return out;
}

const cache = new WeakMap<MapData, Borders>();

/** The borders of a map (built once). */
export function bordersOf(map: MapData): Borders {
  let b = cache.get(map);
  if (!b) cache.set(map, (b = build(map)));
  return b;
}
