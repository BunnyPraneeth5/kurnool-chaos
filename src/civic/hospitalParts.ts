import * as THREE from 'three';
import { groundY } from '../map/terrain';
import { text, type Kit, type Tint } from '../police/kit';
import { fromPlot } from '../police/sites';
import { block, post } from '../police/stations';
import { board, IRON, LEAF, SIDES, STONE, WHITE } from './parts';
import type { CivicPlan } from './plans';
import type { CivicSite } from './sites';

// Pieces the ten hospitals share. Everything that comes in rows (windows, bars, tiles) is put
// together as one shape, without the faces nobody sees: a big hospital stays light and quick to make.

/** From and to along x, y and z. */
export type Box = readonly [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];
/** The faces of a box: f front (+z), k back, l left (+x), r right, t top, b bottom. */
const FACES: Record<string, readonly [n: readonly number[], c: readonly (readonly number[])[]]> = {
  f: [[0, 0, 1], [[0, 2, 5], [1, 2, 5], [1, 3, 5], [0, 3, 5]]],
  k: [[0, 0, -1], [[1, 2, 4], [0, 2, 4], [0, 3, 4], [1, 3, 4]]],
  l: [[1, 0, 0], [[1, 2, 5], [1, 2, 4], [1, 3, 4], [1, 3, 5]]],
  r: [[-1, 0, 0], [[0, 2, 4], [0, 2, 5], [0, 3, 5], [0, 3, 4]]],
  t: [[0, 1, 0], [[0, 3, 5], [1, 3, 5], [1, 3, 4], [0, 3, 4]]],
  b: [[0, -1, 0], [[0, 2, 4], [1, 2, 4], [1, 2, 5], [0, 2, 5]]],
};

function shape(pos: number[], nor?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  else g.computeVertexNormals();
  return g;
}

/** Many boxes of one colour as one shape. */
export function many(k: Kit, tint: Tint, list: readonly Box[], faces = 'fklrtb'): void {
  if (!list.length) return;
  const pos: number[] = [], nor: number[] = [];
  for (const b of list) for (const f of faces) {
    const [n, c] = FACES[f];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(b[c[i][0]], b[c[i][1]], b[c[i][2]]);
      nor.push(...n);
    }
  }
  k.add(shape(pos, nor), tint);
}

export type Side = 'front' | 'back' | 'left' | 'right';
/** Along the wall, up, and out from it. */
type Patch = readonly [a0: number, a1: number, y0: number, y1: number, o0: number, o1: number];
const TURNED: Record<Side, Record<string, string>> = {
  front: { f: 'f', l: 'l', r: 'r', t: 't', b: 'b' }, back: { f: 'k', l: 'l', r: 'r', t: 't', b: 'b' },
  left: { f: 'l', l: 'f', r: 'k', t: 't', b: 'b' }, right: { f: 'r', l: 'f', r: 'k', t: 't', b: 'b' },
};

/** One flat wall of a building, `at` its x or z. What is put on it is measured along the wall (x or z) and out from it. */
export class Wall {
  constructor(readonly k: Kit, readonly side: Side, readonly at: number) {}

  /** `faces`: f looks out, l and r are the ends, t and b top and bottom; the back is never drawn. */
  put(tint: Tint, list: readonly Patch[], faces = 'flrtb'): this {
    const s = this.side === 'front' || this.side === 'left' ? 1 : -1, across = this.side === 'front' || this.side === 'back';
    many(this.k, tint, list.map(([a0, a1, y0, y1, o0, o1]): Box => {
      const p = this.at + s * o0, q = this.at + s * o1, lo = Math.min(p, q), hi = Math.max(p, q);
      return across ? [a0, a1, y0, y1, lo, hi] : [lo, hi, y0, y1, a0, a1];
    }), [...faces].map((f) => TURNED[this.side][f]).join(''));
    return this;
  }

  /** `n` windows between `from` and `to`, their sills at `y`. `split`: glass panes side by side. */
  row(from: number, to: number, n: number, y: number, w: number, h: number, trim: Tint, o: { split?: number; shade?: Tint | false; skip?: (i: number) => boolean } = {}): this {
    const mids = Array.from({ length: n }, (_, i) => from + ((i + 0.5) * (to - from)) / n).filter((_, i) => !o.skip?.(i)), split = o.split ?? 2;
    this.put(trim, mids.map((a) => [a - w / 2 - 0.12, a + w / 2 + 0.12, y - 0.12, y + h + 0.12, 0, 0.08]), 'flrt');
    this.put('pane', mids.map((a) => [a - w / 2, a + w / 2, y, y + h, 0, 0.14]), 'f');
    this.put(trim, mids.flatMap((a) => Array.from({ length: split - 1 }, (_, i): Patch => { const m = a - w / 2 + (w * (i + 1)) / split; return [m - 0.04, m + 0.04, y, y + h, 0, 0.19]; })), 'flr');
    if (o.shade !== false) this.put(o.shade ?? trim, mids.map((a) => [a - w / 2 - 0.3, a + w / 2 + 0.3, y + h + 0.2, y + h + 0.32, 0, 0.65]), 'ftb');
    return this;
  }

  /** A wall of glass with thin bars, `nx` by `ny` panes. */
  glass(a0: number, a1: number, y0: number, y1: number, nx: number, ny: number, trim: Tint, out = 0.12): this {
    const bars: Patch[] = [];
    for (let i = 0; i <= nx; i++) { const a = a0 + ((a1 - a0) * i) / nx; bars.push([a - 0.05, a + 0.05, y0, y1, 0, out + 0.1]); }
    for (let i = 0; i <= ny; i++) { const y = y0 + ((y1 - y0) * i) / ny; bars.push([a0 - 0.05, a1 + 0.05, y - 0.05, y + 0.05, 0, out + 0.08]); }
    this.put('pane', [[a0, a1, y0, y1, 0, out]], 'f');
    return this.put(trim, bars, 'flrt');
  }

  /** Double glass doors in a frame, with long handles. `out`: this far in front of the wall (on a wall of glass). */
  door(a: number, w: number, h: number, trim: Tint, y = 0, out = 0): this {
    this.put(trim, [[a - w / 2 - 0.2, a + w / 2 + 0.2, y, y + h + 0.2, 0, out + 0.12]]);
    this.put('pane', [[a - w / 2, a + w / 2, y + 0.05, y + h, 0, out + 0.18]], 'f');
    this.put(trim, [[a - 0.05, a + 0.05, y, y + h, 0, out + 0.24], [a - w / 2, a + w / 2, y + h * 0.78, y + h * 0.78 + 0.08, 0, out + 0.24]], 'flrt');
    return this.put(0xe8eaec, [[a - 0.28, a - 0.2, y + 0.8, y + 1.5, 0, out + 0.3], [a + 0.2, a + 0.28, y + 0.8, y + 1.5, 0, out + 0.3]]);
  }

  /** Pierced concrete: a panel with rows of small holes. */
  screen(a0: number, a1: number, y0: number, y1: number, tint: number, hole: number, out = 0.2, cell = 0.42): this {
    const nx = Math.max(1, Math.round((a1 - a0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell)), holes: Patch[] = [], w = (a1 - a0) / nx, h = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) holes.push([a0 + w * (i + 0.22), a0 + w * (i + 0.78), y0 + h * (j + 0.22), y0 + h * (j + 0.78), 0, out + 0.06]);
    return this.put(tint, [[a0, a1, y0, y1, 0, out]]).put(hole, holes, 'f');
  }

  /** Air conditioners under the windows: [along, height]. */
  ac(list: readonly (readonly [number, number])[]): this {
    this.put(0xe9e7e0, list.map(([a, y]) => [a - 0.45, a + 0.45, y, y + 0.6, 0.1, 0.5]));
    this.put(0x4a4f56, list.map(([a, y]) => [a - 0.36, a + 0.12, y + 0.08, y + 0.52, 0.4, 0.55]), 'f');
    return this;
  }
}

/** The four walls of a block. */
export const walls = (k: Kit, x0: number, x1: number, z0: number, z1: number): Record<Side, Wall> => ({ front: new Wall(k, 'front', z1), back: new Wall(k, 'back', z0), left: new Wall(k, 'left', x1), right: new Wall(k, 'right', x0) });

/** A flat band right round a block. */
export function band(k: Kit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, out: number, tint: Tint): void {
  many(k, tint, [[x0 - out, x1 + out, y0, y1, z0 - out, z1 + out]]);
}

/** A flat roof with a low wall round it. */
export function parapet(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, h: number, tint: number, cap: number): void {
  const t = 0.26, ring = (o: number, i: number, a: number, b: number): Box[] => [[x0 - o, x1 + o, a, b, z1 - i, z1 + o], [x0 - o, x1 + o, a, b, z0 - o, z0 + i], [x0 - o, x0 + i, a, b, z0 + i, z1 - i], [x1 - i, x1 + o, a, b, z0 + i, z1 - i]];
  many(k, tint, ring(0.04, t, y - 0.1, y + h), 'fklr');
  many(k, cap, ring(0.12, t + 0.06, y + h, y + h + 0.12));
  many(k, 0xa39c90, [[x0 + t, x1 - t, y - 0.1, y + 0.06, z0 + t, z1 - t]], 't');
}

/** An outline on the ground [x, z] pulled up from `y0` to `y1`: round and many-cornered buildings. */
export function prism(k: Kit, tint: Tint, pts: readonly (readonly [number, number])[], y0: number, y1: number, caps = true): void {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
  if (caps) { k.add(g, tint); return; }
  // Only the sides: the ends come first in the list.
  const caps0 = g.groups[0].count, p = g.attributes.position.array as Float32Array, n = g.attributes.normal.array as Float32Array;
  k.add(shape([...p.subarray(caps0 * 3)], [...n.subarray(caps0 * 3)]), tint);
}
/** Points round a circle (or part of it), from the front going to the left. */
export const round = (cx: number, cz: number, rx: number, rz: number, n: number, from = 0, to = Math.PI * 2): [number, number][] => Array.from({ length: n }, (_, i) => { const a = from + ((to - from) * i) / (to - from >= Math.PI * 2 ? n : n - 1); return [cx + Math.sin(a) * rx, cz + Math.cos(a) * rz]; });

/** An upright outline [x, y], from `z0` to `z1`: gables, stars, a moon. `hole` is cut out. */
export function plate(k: Kit, tint: Tint, pts: readonly (readonly [number, number])[], z0: number, z1: number, hole?: readonly (readonly [number, number])[]): void {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  k.add(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0), tint);
}
/** Points of an upright arc [x, y], from the left (angle 0) over the top. */
export const arc = (cx: number, cy: number, rx: number, ry: number, n: number, from = 0, to = Math.PI): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
export const star = (cx: number, cy: number, r: number, inner = 0.42, points = 5): [number, number][] => Array.from({ length: points * 2 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / points, q = i % 2 ? r * inner : r; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });

/** A tiled roof in rows of two reds: `a` x `b` at the eaves, `ta` x `tb` at the ridge. */
export function tiles(k: Kit, x: number, z: number, y: number, a: number, b: number, ta: number, tb: number, high: number, tints: readonly [number, number], ridge: number): void {
  const ROWS = k.fine ? 8 : 5, rows: [number[], number[]] = [[], []];
  const quad = (pos: number[], p: number[], q: number[], r: number[], s: number[]): void => { pos.push(...p, ...q, ...r, ...p, ...r, ...s); };
  const ring = (t: number, up: number): number[][] => {
    const w = (a * (1 - t) + ta * t) / 2, d = (b * (1 - t) + tb * t) / 2, h = y + high * t + up;
    return [[x - w, h, z + d], [x + w, h, z + d], [x + w, h, z - d], [x - w, h, z - d]];
  };
  for (let i = 0; i < ROWS; i++) {
    const low = ring(i / ROWS, 0), lip = ring(i / ROWS, 0.08), up = ring((i + 1) / ROWS, 0.06), pos = rows[i % 2];
    for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; quad(pos, low[e], low[f], lip[f], lip[e]); quad(pos, lip[e], lip[f], up[f], up[e]); }
    if (i === 0) quad(pos, low[3], low[2], low[1], low[0]);
  }
  rows.forEach((pos, i) => k.add(shape(pos), tints[i]));
  many(k, ridge, [[x - ta / 2 - 0.15, x + ta / 2 + 0.15, y + high, y + high + 0.2, z - tb / 2 - 0.15, z + tb / 2 + 0.15]]);
}

/** How far the ground at a spot lies under the house's floor (m). */
export const drop = (p: CivicPlan, s: CivicSite, x: number, z: number): number => groundY(...fromPlot(s, 0, -s.plot[1] * 0.25)) + p.rise - groundY(...fromPlot(s, x, z));

/** A low floor in front of a door. People step up onto it, vehicles do not. */
export function platform(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, y: number, tint = STONE): void {
  many(p.house, tint, [[x0, x1, p.deep, y, z0, z1]], 'fklrt');
  block(p, x0, x1, z0, z1, Math.max(0.3, y), true);
  p.floors.push({ x0, x1, z0, z1, y });
}

/** Steps from the floor at `top` down to the ground, whatever the slope, starting at `z`. */
export function stairs(p: CivicPlan, s: CivicSite, x: number, z: number, w: number, top = 0, tint = 0xa39b8e): void {
  const high = top + drop(p, s, x, z + 1), n = Math.ceil(high / 0.17);
  if (n < 1) return;
  many(p.house, tint, Array.from({ length: n }, (_, i): Box => [x - w / 2, x + w / 2, p.deep, top - (i * high) / n - 0.02, z, z + 0.32 * (i + 1)]), 'flrt');
  block(p, x - w / 2, x + w / 2, z, z + 0.32 * n, 0.4, true);
}

/** A sloping way beside the steps, along x from height `a` (at x0) to `b` (at x1), with railings. */
export function ramp(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, a: number, b: number, tint: number, rail: Tint, o: { posts?: number; low?: number } = {}): void {
  const k = p.house, low = o.low ?? p.deep, n = o.posts ?? Math.max(2, Math.round(Math.abs(x1 - x0) / (k.fine ? 1.3 : 2.4)));
  plate(k, tint, [[x0, low], [x1, low], [x1, b], [x0, a]], z0, z1);
  for (const z of [z0 + 0.08, z1 - 0.08]) {
    many(k, rail, Array.from({ length: n + 1 }, (_, i): Box => { const t = i / n, x = x0 + 0.05 + (x1 - x0 - 0.1) * t, y = a + (b - a) * t; return [x - 0.04, x + 0.04, y - 0.05, y + 1, z - 0.04, z + 0.04]; }), 'fklr');
    for (const h of [0.55, 1]) k.bar([x0, a + h, z], [x1, b + h, z], 0.045, rail, 6);
  }
}

/** A railing along x or z: `a` to `b` [x, z], standing on `y`. */
export function rail(k: Kit, a: readonly [number, number], b: readonly [number, number], y: number, h: number, tint: Tint, gap = 0.4): void {
  const alongX = a[1] === b[1], lo = alongX ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]), hi = alongX ? Math.max(a[0], b[0]) : Math.max(a[1], b[1]), at = alongX ? a[1] : a[0];
  const n = Math.max(1, Math.round((hi - lo) / (k.fine ? gap : gap * 2.2)));
  const put = (c0: number, c1: number, y0: number, y1: number, t: number): Box => (alongX ? [c0, c1, y0, y1, at - t, at + t] : [at - t, at + t, y0, y1, c0, c1]);
  many(k, tint, Array.from({ length: n + 1 }, (_, i) => { const c = lo + ((hi - lo) * i) / n; return put(c - 0.025, c + 0.025, y, y + h, 0.025); }), 'fklr');
  many(k, tint, [put(lo, hi, y + h, y + h + 0.07, 0.05), put(lo, hi, y + 0.12, y + 0.17, 0.03)]);
}

/** Paint on the yard, in pieces so that it follows the ground. */
export function mark(p: CivicPlan, tint: Tint, list: readonly (readonly [x0: number, x1: number, z0: number, z1: number])[], up = 0.1): void {
  many(p.yard, tint, list.flatMap(([x0, x1, z0, z1]) => {
    const nx = Math.ceil((x1 - x0) / 3), nz = Math.ceil((z1 - z0) / 3), out: Box[] = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([x0 + ((x1 - x0) * i) / nx, x0 + ((x1 - x0) * (i + 1)) / nx, 0, up, z0 + ((z1 - z0) * j) / nz, z0 + ((z1 - z0) * (j + 1)) / nz]);
    return out;
  }), 't');
}

/** The wall along the road with a railing and open gates, and plain walls at the sides and the back. */
export function fence(p: CivicPlan, [w, d]: readonly [number, number], gates: readonly (readonly [mid: number, wide: number])[], c: { wall: number; trim: number; pier: number; rail?: Tint; lamp?: Tint; gap?: number }, sides = true): void {
  const k = p.yard, X = w / 2 - 0.2, z = -0.35, back = -d + 0.2, low: Box[] = [], cap: Box[] = [], pier: Box[] = [], bars: Box[] = [], rails: Box[] = [];
  const run = (a: number, b: number, at: number, alongX: boolean, open: boolean): void => {
    if (b - a < 0.3) return;
    const n = Math.max(1, Math.round((b - a) / (open ? 2.8 : 5.2))), h = open ? 0.75 : 1.6;
    const put = (c0: number, c1: number, y0: number, y1: number, t: number): Box => (alongX ? [c0, c1, y0, y1, at - t, at + t] : [at - t, at + t, y0, y1, c0, c1]);
    p.solids.push({ pts: alongX ? [[a, at], [b, at]] : [[at, a], [at, b]], h: 1.6 });
    for (let i = 0; i <= n; i++) {
      const c0 = a + ((b - a) * i) / n, c1 = a + ((b - a) * (i + 1)) / n;
      pier.push(put(c0 - 0.17, c0 + 0.17, -0.4, 1.75, 0.17));
      if (i === n) break;
      low.push(put(c0, c1, -0.4, h, 0.1));
      cap.push(put(c0, c1, h, h + 0.09, 0.15));
      if (!open) continue;
      rails.push(put(c0, c1, 1.5, 1.56, 0.03));
      const m = Math.round((c1 - c0) / ((c.gap ?? 0.3) * (k.fine ? 1 : 2)));
      for (let q = 1; q < m; q++) { const x = c0 + ((c1 - c0) * q) / m; bars.push(put(x - 0.022, x + 0.022, h, 1.68, 0.018)); }
    }
  };
  let from = -X;
  for (const [mid, wide] of [...gates].sort((a, b) => a[0] - b[0])) {
    run(from, mid - wide / 2, z, true, true);
    from = mid + wide / 2;
    for (const s of SIDES) {
      const x = mid + (s * wide) / 2;
      k.box(0.55, 2.8, 0.55, c.pier, [x, 1, z], undefined, 0).box(0.72, 0.14, 0.72, c.trim, [x, 2.46, z], undefined, 0).box(0.34, 0.34, 0.34, c.lamp ?? 'gold', [x, 2.7, z], undefined, 0);
      post(p, x, z, 0.6, 2.8);
    }
  }
  run(from, X, z, true, true);
  if (sides) { run(back, z, -X, false, false); run(back, z, X, false, false); run(-X, X, back, true, false); }
  many(k, c.wall, low, 'fklr');
  many(k, c.trim, cap, 'fklrt');
  many(k, c.pier, pier, 'fklrt');
  many(k, c.rail ?? IRON, bars, 'fk');
  many(k, c.rail ?? IRON, rails, 'fkt');
}

/** A white ambulance with a red band. `turn` 0: it looks at the road. */
export function ambulance(p: CivicPlan, x: number, z: number, turn = 0): void {
  const k = p.yard, RED = 0xc62f2c, GLASS = 0x22303b, c = Math.cos(turn), s = Math.sin(turn);
  const put = (g: THREE.BufferGeometry, tint: Tint): void => { k.add(g.rotateY(turn).translate(x, 0, z), tint); };
  const box = (tint: Tint, w: number, h: number, d: number, a: number, b: number, e: number, tilt = 0): void => put(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(a, b, e), tint);
  const side = new THREE.Shape([[-2.6, 0.45], [2.5, 0.45], [2.6, 0.62], [2.56, 1.12], [2.0, 1.38], [1.5, 2.2], [1.25, 2.36], [-2.5, 2.46], [-2.6, 2.36]].map(([a, b]) => new THREE.Vector2(a, b)));
  put(new THREE.ExtrudeGeometry(side, { depth: 1.96, bevelEnabled: false }).translate(0, 0, -0.98).rotateY(-Math.PI / 2), 0xf6f6f2);
  box(RED, 2.02, 0.3, 4.95, 0, 1.0, -0.08);
  box(RED, 2.02, 0.07, 4.2, 0, 1.24, -0.45);
  box(0x2b2e33, 1.99, 0.2, 5.24, 0, 0.5, 0);
  box(GLASS, 1.7, 0.8, 0.05, 0, 1.82, 1.8, -0.55);
  box(GLASS, 2.0, 0.55, 0.85, 0, 1.8, 0.95);
  box(GLASS, 1.5, 0.6, 0.05, 0, 1.85, -2.6);
  for (const a of SIDES) {
    box(RED, 0.04, 0.6, 0.2, a * 1.0, 1.82, -1.9);
    box(RED, 0.04, 0.2, 0.6, a * 1.0, 1.82, -1.9);
    box('head', 0.42, 0.2, 0.06, a * 0.68, 0.86, 2.58);
    box(0xc8242a, 0.2, 0.4, 0.05, a * 0.82, 0.95, -2.6);
    box(a > 0 ? 'red' : 'blue', 0.6, 0.18, 0.3, a * 0.42, 2.5, 1.0);
    for (const e of [1.65, -1.6]) {
      put(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 12).rotateZ(Math.PI / 2).translate(a * 0.9, 0.4, e), 0x1c1d21);
      put(new THREE.CylinderGeometry(0.2, 0.2, 0.28, 8).rotateZ(Math.PI / 2).translate(a * 0.91, 0.4, e), 0xb9bfc6);
    }
    const out = a * 1.0, along = -0.5;
    k.sign(1.7, 0.3, [x + out * c + along * s, 1.5, z - out * s + along * c], [0, turn + (a * Math.PI) / 2, 0], 0xf6f6f2, board('Ambulance', '#c62f2c', '#f6f6f2'));
  }
  const hx = Math.abs(1.02 * c) + Math.abs(2.65 * s), hz = Math.abs(1.02 * s) + Math.abs(2.65 * c);
  block(p, x - hx, x + hx, z - hz, z + hz, 2.4);
}

/** The roof over the emergency door, wide and high enough for an ambulance: from the wall `z0` to `z1`, its underside at `y`. */
export function bay(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, y: number, o: { roof?: number; face?: number; back?: string; post?: number; legs?: readonly (readonly [number, number])[]; ink?: string } = {}): void {
  const k = p.house, face = o.face ?? 0xc62f2c, mid = (x0 + x1) / 2, legs = o.legs ?? [[x0 + 0.4, z1 - 0.5], [x1 - 0.4, z1 - 0.5]], wide = x1 - x0 + 0.16;
  many(k, o.roof ?? WHITE, [[x0, x1, y, y + 0.35, z0, z1]]);
  many(k, face, [[x0 - 0.08, x1 + 0.08, y - 0.12, y + 0.85, z1 - 0.1, z1 + 0.12], [x0 - 0.1, x0 + 0.12, y - 0.12, y + 0.85, z0, z1 - 0.1], [x1 - 0.12, x1 + 0.1, y - 0.12, y + 0.85, z0, z1 - 0.1]]);
  many(k, 'ice', [[x0 + 0.5, x1 - 0.5, y - 0.06, y - 0.01, z1 - 1.3, z1 - 1.1], [x0 + 0.5, x1 - 0.5, y - 0.06, y - 0.01, z0 + 1, z0 + 1.2]]);
  k.sign(wide, 0.97, [mid, y + 0.365, z1 + 0.16], [0, 0, 0], face, text('EMERGENCY', o.ink ?? '#ffffff', { back: o.back ?? '#c62f2c', round: 0, fill: 0.78 }));
  many(k, o.post ?? WHITE, legs.map(([x, z]): Box => [x - 0.2, x + 0.2, p.deep, y, z - 0.2, z + 0.2]), 'fklr');
  many(k, 0xf2b920, legs.map(([x, z]): Box => [x - 0.25, x + 0.25, p.deep, 1.1, z - 0.25, z + 0.25]), 'fklrt');
  many(k, 0x22252a, legs.flatMap(([x, z]) => [0.25, 0.75].map((a): Box => [x - 0.27, x + 0.27, a, a + 0.22, z - 0.27, z + 0.27])));
  for (const [x, z] of legs) post(p, x, z, 0.5, y);
  // Yellow lines where nobody parks.
  const lines: [number, number, number, number][] = [[x0 + 0.7, x0 + 0.85, z0 + 0.6, z1 - 0.6], [x1 - 0.85, x1 - 0.7, z0 + 0.6, z1 - 0.6]];
  mark(p, 0xf2b920, lines);
}

/** A garden bench. `turn` 0 looks at the road, 1 to the left, -1 to the right. */
export function bench(p: CivicPlan, x: number, z: number, turn: 0 | 1 | -1 = 0, wood = 0x8a5a36, w = 1.8): void {
  const at = (a0: number, a1: number, y0: number, y1: number, o0: number, o1: number): Box => (turn ? [x + Math.min(turn * o0, turn * o1), x + Math.max(turn * o0, turn * o1), y0, y1, z + a0, z + a1] : [x + a0, x + a1, y0, y1, z + o0, z + o1]);
  many(p.yard, wood, [at(-w / 2, w / 2, 0.44, 0.5, -0.24, -0.02), at(-w / 2, w / 2, 0.44, 0.5, 0.02, 0.24), at(-w / 2, w / 2, 0.62, 0.8, -0.32, -0.26), at(-w / 2, w / 2, 0.86, 1.0, -0.34, -0.28)], turn ? 'lrt' : 'fkt');
  many(p.yard, IRON, [-1, 1].flatMap((q) => [at(q * (w / 2 - 0.2) - 0.04, q * (w / 2 - 0.2) + 0.04, -0.2, 0.44, -0.24, 0.24), at(q * (w / 2 - 0.2) - 0.04, q * (w / 2 - 0.2) + 0.04, 0.44, 1.0, -0.4, -0.32)]), 'fklr');
  const [hx, hz] = turn ? [0.35, w / 2] : [w / 2, 0.35];
  block(p, x - hx, x + hx, z - hz, z + hz, 0.6);
}

/** A flower bed: a low kerb with bushes, and blossoms if `bloom` is given. */
export function bed(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, h = 0.8, bloom?: number, leaf = LEAF): void {
  const n = Math.max(1, Math.round((x1 - x0) / 1.1)), m = Math.max(1, Math.round((z1 - z0) / 1.1)), a: Box[] = [], b: Box[] = [], c: Box[] = [], k0 = p.yard.fine;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const X0 = x0 + ((x1 - x0) * i) / n, X1 = x0 + ((x1 - x0) * (i + 1)) / n, Z0 = z0 + ((z1 - z0) * j) / m, Z1 = z0 + ((z1 - z0) * (j + 1)) / m, top = h * (0.84 + 0.16 * Math.sin(i * 2.3 + j * 1.7));
    ((i + j) % 2 ? a : b).push([X0 + 0.08, X1 - 0.08, 0.2, top, Z0 + 0.1, Z1 - 0.1]);
    if (bloom !== undefined) for (const [u, v] of k0 ? [[0.25, 0.3], [0.68, 0.7]] : [[0.5, 0.5]]) { const x = X0 + (X1 - X0) * u, z = Z0 + (Z1 - Z0) * v; c.push([x - 0.09, x + 0.09, top - 0.02, top + 0.12, z - 0.09, z + 0.09]); }
  }
  many(p.yard, 0xb9ab97, [[x0, x1, -0.4, 0.24, z0, z1]], 'fklrt');
  many(p.yard, leaf, a, 'fklrt');
  many(p.yard, 0x5f9c48, b, 'fklrt');
  if (bloom !== undefined) many(p.yard, bloom, c, 'ftl');
  block(p, x0, x1, z0, z1, h);
}

/** Black water tanks on legs, on a roof. */
export function tanks(k: Kit, list: readonly (readonly [number, number])[], y: number): void {
  many(k, STONE, list.map(([x, z]): Box => [x - 0.6, x + 0.6, y, y + 0.45, z - 0.6, z + 0.6]), 'fklr');
  for (const [x, z] of list) k.drum(0.62, 1.1, 0x23262b, [x, y + 1, z], 'y', undefined, 14).drum(0.26, 0.16, 0x23262b, [x, y + 1.62, z], 'y', 0.56, 14);
}

/** Sun panels on a roof, leaning to the south. */
export function solar(k: Kit, x0: number, x1: number, z0: number, y: number, rows = 1): void {
  for (let i = 0; i < rows; i++) {
    const z = z0 - i * 2.1, w = x1 - x0, mid = (x0 + x1) / 2;
    k.add(new THREE.BoxGeometry(w, 0.08, 1.5), 0x1c3560, [mid, y + 0.62, z], [0.42, 0, 0]);
    many(k, 0xc9ced4, Array.from({ length: Math.round(w / 1.2) + 1 }, (_, j): Box => { const x = x0 + (w * j) / Math.round(w / 1.2); return [x - 0.03, x + 0.03, y, y + 0.95, z - 0.66, z - 0.6]; }), 'fklr');
  }
}

/** A name board: the writing fills the whole front, so the board has one colour by day and by night. */
export function nameBoard(p: CivicPlan, x: number, y: number, z: number, w: number, h: number, name: string | string[], ink: string, back: number): void {
  many(p.house, back, [[x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - 0.2, z]]);
  const css = `#${back.toString(16).padStart(6, '0')}`, lines = (Array.isArray(name) ? name : [name]).map((s) => s.toUpperCase());
  p.house.sign(w, h, [x, y, z + 0.04], [0, 0, 0], back, text(lines, ink, { back: css, round: 0, fill: 0.74 }));
}
