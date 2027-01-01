import * as THREE from 'three';
import type { Kit, Tint, V } from '../police/kit';
import { block, post } from '../police/stations';
import type { StationLook } from '../police/sites';
import type { CivicPlan } from './plans';
import type { CivicSite } from './sites';
import { CREAM, IRON, LEAF, SIDES, STONE, WHITE, board, hull, slab } from './parts';

// What the eight government buildings (offices.ts) are put together from: one family of walls,
// roof edges, gates and gardens, so that everybody sees at once that a building is the government's.

export type Look = StationLook;
export const GOLD = 0xd9ac3c, GRASS = 0x7da052, KERB = 0xe6dfce, WATER = 0x7cc6da, TILE = 0xb5492c, WOOD = 0x6e452b, STEEL = 0xaeb4bc;
/** Cream walls and white edges with a deep red or a deep blue band. */
export const REDS: Look = { wall: CREAM, trim: 0xfbf5e6, band: 0x9c342c }, BLUES: Look = { wall: CREAM, trim: 0xfbf5e6, band: 0x23467f };

const css = (hex: number): string => `#${hex.toString(16).padStart(6, '0')}`;

/** The name as it stands on a gate or over a door. */
export function nameSign(k: Kit, s: string | string[], w: number, h: number, at: V, c: Look, turn = 0): void {
  k.sign(w, h, at, [0, turn, 0], c.band, board(s, '#fff6dc', css(c.band), '#e3bd55'));
}

/** Pieces of about `long` metres, so that a long thing on the ground follows it. */
function pieces(from: number, to: number, long: number, put: (mid: number, size: number, i: number) => void): void {
  const n = Math.max(1, Math.round((to - from) / long)), size = (to - from) / n;
  for (let i = 0; i < n; i++) put(from + (i + 0.5) * size, size, i);
}

/** Which way each face of a box looks: +x, -x, up, down, +z, -z. */
const FACES = 'xXyYzZ';
/** A box with only the `faces` that anybody can see: what stands against a wall or in the ground needs no more, and there are thousands of them. */
export function part(k: Kit, w: number, h: number, d: number, tint: Tint, at: V, faces: string, turn?: V): void {
  const g = new THREE.BoxGeometry(w, h, d), all = g.index!;
  g.setIndex([...FACES].flatMap((f, i) => (faces.includes(f) ? Array.from({ length: 6 }, (_, j) => all.getX(i * 6 + j)) : [])));
  k.add(g, tint, at, turn);
}

// Walls and roofs.

type Side = 0 | 1 | -1 | 2;
/** A window with a frame and a sunshade; `y` is its middle. `turn`: 0 looks to the front, 1 and -1 to the sides, 2 to the back. */
export function windowAt(k: Kit, x: number, y: number, z: number, w: number, h: number, trim: number, o: { turn?: Side; shade?: boolean; roof?: number } = {}): void {
  const a = ((o.turn ?? 0) * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a), turn: V = [0, a, 0];
  const put = (W: number, H: number, D: number, tint: Tint, up: number, out: number, faces: string, along = 0): void => part(k, W, H, D, tint, [x + s * out + c * along, y + up, z + c * out - s * along], faces, turn);
  put(w + 0.18, h + 0.18, 0.1, trim, 0, 0.02, 'xXyYz');
  put(w, h, 0.05, 'pane', 0, 0.075, 'z');
  for (let i = 1, n = Math.max(2, Math.round(w / 0.95)); i < n; i++) put(0.06, h, 0.03, trim, 0, 0.11, 'z', -w / 2 + (i * w) / n);
  if (o.shade !== false) put(w + 0.5, 0.1, 0.55, o.roof ?? trim, h / 2 + 0.2, 0.27, 'xXyYz');
}

/** `n` windows along a wall between `from` and `to`; `y` is their lower edge. */
export function windows(p: CivicPlan, from: number, to: number, n: number, wall: number, y: number, w: number, h: number, trim: number, o: { turn?: Side; shade?: boolean; roof?: number } = {}): void {
  const side = o.turn === 1 || o.turn === -1;
  for (let i = 0; i < n; i++) {
    const at = from + ((i + 0.5) * (to - from)) / n;
    windowAt(p.house, side ? wall : at, y + h / 2, side ? at : wall, w, h, trim, o);
  }
}

/** A low wall round the edge of a flat roof, with a coloured top. */
export function rim(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, h: number, wall: Tint, cap: Tint): void {
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, t = 0.24;
  for (const s of SIDES) {
    const z = s > 0 ? z1 - t / 2 : z0 + t / 2, x = s > 0 ? x1 - t / 2 : x0 + t / 2;
    k.box(x1 - x0, h, t, wall, [mx, y + h / 2, z], undefined, 0).box(x1 - x0 + 0.12, 0.12, t + 0.12, cap, [mx, y + h + 0.06, z], undefined, 0);
    k.box(t, h, z1 - z0 - t * 2, wall, [x, y + h / 2, mz], undefined, 0).box(t + 0.12, 0.12, z1 - z0 - t * 2 - 0.12, cap, [x, y + h + 0.06, mz], undefined, 0);
  }
}

/** A closed part of a building with its floors: a coloured foot, a line at each floor, a coloured band under the roof edge, and a low wall round the roof. */
export function mass(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, h: number, c: Look, o: { y?: number; floors?: number; edge?: number } = {}): void {
  const k = p.house, y = o.y ?? 0, floors = o.floors ?? 1, edge = o.edge ?? 0.65;
  hull(p, x0, x1, z0, z1, y, h, c.wall);
  if (y <= 0) k.box(x1 - x0 + 0.14, 0.85 - p.deep, z1 - z0 + 0.14, c.band, [(x0 + x1) / 2, (0.85 + p.deep) / 2, (z0 + z1) / 2], undefined, 0);
  for (let i = 1; i < floors; i++) slab(p, x0 - 0.14, x1 + 0.14, z0 - 0.14, z1 + 0.14, y + ((h - y) * i) / floors - 0.12, 0.24, c.trim);
  slab(p, x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1, h - 0.45, 0.36, c.band);
  slab(p, x0 - 0.4, x1 + 0.4, z0 - 0.4, z1 + 0.4, h - 0.1, 0.28, c.trim);
  if (!edge) return;
  slab(p, x0 + 0.1, x1 - 0.1, z0 + 0.1, z1 - 0.1, h, 0.26, STONE);
  rim(k, x0 - 0.05, x1 + 0.05, z0 - 0.05, z1 + 0.05, h + 0.18, edge, c.wall, c.band);
}

/** Flat upright strips between the windows of a wall that looks to the front (or, with `turn`, to the side). */
export function strips(p: CivicPlan, from: number, to: number, n: number, wall: number, y0: number, y1: number, tint: Tint, turn: 0 | 1 | -1 = 0, w = 0.34): void {
  for (let i = 0; i <= n; i++) {
    const at = from + ((to - from) * i) / n, h = y1 - y0, y = (y0 + y1) / 2;
    if (turn) part(p.house, 0.36, h, w, tint, [wall, y, at], turn > 0 ? 'xzZ' : 'XzZ');
    else part(p.house, w, h, 0.36, tint, [at, y, wall], 'xXz');
  }
}

/** Windows on a wall that looks to the back. */
export const backWindows = (p: CivicPlan, from: number, to: number, n: number, wall: number, y: number, w: number, h: number, c: Look): void => windows(p, from, to, n, wall, y, w, h, c.trim, { turn: 2, roof: c.band });

/** An air conditioner on a wall: `out` is the way it hangs, along x or z. */
export function ac(k: Kit, x: number, y: number, z: number, axis: 'x' | 'z', out: 1 | -1): void {
  const a = axis === 'x';
  k.box(a ? 0.4 : 0.95, 0.65, a ? 0.95 : 0.4, 0xe9e8e2, [x + (a ? out * 0.24 : 0), y, z + (a ? 0 : out * 0.24)], undefined, 0);
  k.drum(0.24, 0.03, 0x565b62, [x + (a ? out * 0.45 : 0.16), y, z + (a ? 0.16 : out * 0.45)], axis, undefined, 11);
}

/** Sun panels on a flat roof, leaning to the front. */
export function solar(k: Kit, x0: number, x1: number, y: number, z: number, n: number): void {
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + 0.5);
    part(k, w - 0.12, 0.07, 1.7, 0xd4d9de, [x, y + 0.62, z], FACES, [0.42, 0, 0]);
    part(k, w - 0.24, 0.05, 1.56, 0x1c3a74, [x, y + 0.66, z + 0.014], 'y', [0.42, 0, 0]);
    part(k, 0.1, 0.9, 0.1, IRON, [x, y + 0.42, z - 0.5], 'xXzZ');
  }
}

/** A round pillar with a square foot and head, solid at the bottom. */
export function column(p: CivicPlan, x: number, z: number, y0: number, y1: number, r: number, c: Look, o: { seg?: number; ring?: Tint } = {}): void {
  const k = p.house, lo = y0 <= 0 ? p.deep : y0, foot = r * 1.1;
  k.box(r * 2.7, foot + y0 - lo, r * 2.7, c.trim, [x, (y0 + foot + lo) / 2, z], undefined, 0);
  k.drum(r * 0.86, y1 - y0 - foot - r * 0.7, c.trim, [x, (y0 + foot + y1 - r * 0.7) / 2, z], 'y', r, o.seg ?? 16);
  k.box(r * 2.6, r * 0.7, r * 2.6, c.trim, [x, y1 - r * 0.35, z], undefined, 0);
  if (o.ring !== undefined) k.drum(r * 1.12, 0.22, o.ring, [x, y0 + foot + 0.4, z], 'y', undefined, o.seg ?? 16);
  post(p, x, z, r * 2.7, y1 + p.rise);
}

/** A wall with round arches cut out of it, looking to the front. */
export function arcade(k: Kit, x0: number, x1: number, z: number, y0: number, y1: number, n: number, deep: number, tint: number, o: { pier?: number; over?: number } = {}): void {
  const s = new THREE.Shape(), bay = (x1 - x0) / n, r = (bay - (o.pier ?? 0.8)) / 2, up = y1 - (o.over ?? 0.7) - r;
  s.moveTo(x0, y0);
  for (let i = 0; i < n; i++) {
    const m = x0 + bay * (i + 0.5);
    s.lineTo(m - r, y0);
    s.absarc(m, up, r, Math.PI, 0, true);
    s.lineTo(m + r, y0);
  }
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  k.add(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: k.fine ? 12 : 8 }).translate(0, 0, -deep / 2), tint, [0, 0, z]);
}

/** The outline of a window or door with a round top. */
function archShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
  return s;
}
/** A window with a round top on a wall that looks to the front; `y` is its lower edge. */
export function archWindow(k: Kit, x: number, y: number, z: number, w: number, h: number, trim: number): void {
  const flat = (a: number, b: number, deep: number): THREE.BufferGeometry => new THREE.ExtrudeGeometry(archShape(a, b), { depth: deep, bevelEnabled: false, curveSegments: k.fine ? 10 : 6 });
  k.add(flat(w + 0.36, h + 0.18, 0.1), trim, [x, y, z]).add(flat(w, h, 0.05), 'pane', [x, y, z + 0.09]);
  k.box(0.07, h, 0.04, trim, [x, y + h / 2, z + 0.15], undefined, 0).box(w, 0.07, 0.04, trim, [x, y + h - w / 2, z + 0.15], undefined, 0).box(w + 0.6, 0.12, 0.3, trim, [x, y - 0.06, z + 0.12], undefined, 0);
}

/** A gable that looks to the front: a three-cornered block from `z0` to `z1`. */
export function gable(k: Kit, x: number, w: number, z0: number, z1: number, y: number, h: number, tint: number): void {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  k.add(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }), tint, [x, y, z0]);
}

/** A roof with four sloping sides in rows of tiles. `ridge` is the length of the top edge (0: a point). */
export function tiles(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, high: number, ridge: number, tint = TILE): void {
  const rows = k.fine ? 6 : 4, dark = new THREE.Color(tint).multiplyScalar(0.86).getHex(), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const ring = (t: number, up: number): number[][] => {
    const w = ((x1 - x0) * (1 - t) + ridge * t) / 2, d = ((z1 - z0) * (1 - t) + 0.1 * t) / 2, h = high * t + up;
    return [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]];
  };
  for (let i = 0; i < rows; i++) {
    const low = ring(i / rows, 0), lip = ring(i / rows, 0.09), up = ring((i + 1) / rows, 0.06), pos: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]): void => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4;
      quad(low[e], low[f], lip[f], lip[e]);
      quad(lip[e], lip[f], up[f], up[e]);
    }
    if (i === 0) quad(low[3], low[2], low[1], low[0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    k.add(g, i % 2 ? tint : dark, [cx, y, cz]);
  }
  if (ridge) k.box(ridge + 0.3, 0.2, 0.3, dark, [cx, y + high + 0.08, cz], undefined, 0);
}

export function dome(k: Kit, x: number, y: number, z: number, r: number, high: number, tint: Tint, seg = 26): void {
  const n = Math.max(10, Math.round(seg * (k.fine ? 0.8 : 0.55)));
  k.add(new THREE.SphereGeometry(r, n, Math.max(4, Math.round(n / 3.4)), 0, Math.PI * 2, 0, Math.PI / 2).scale(1, high / r, 1), tint, [x, y, z]);
}

/** A round part of a building, solid. */
export function drumHouse(p: CivicPlan, x: number, z: number, r: number, h: number, c: Look, seg = 34): void {
  const k = p.house, pts: [number, number][] = [];
  k.drum(r, h - p.deep, c.wall, [x, (h + p.deep) / 2, z], 'y', undefined, seg).drum(r + 0.08, 0.85 - p.deep, c.band, [x, (0.85 + p.deep) / 2, z], 'y', undefined, seg);
  k.drum(r + 0.1, 0.36, c.band, [x, h - 0.27, z], 'y', undefined, seg).drum(r + 0.4, 0.28, c.trim, [x, h + 0.04, z], 'y', undefined, seg);
  for (let i = 0; i <= 10; i++) pts.push([x + Math.sin((i / 10) * Math.PI * 2) * r, z + Math.cos((i / 10) * Math.PI * 2) * r]);
  p.solids.push({ pts, h: h + p.rise });
}

/** Puts a box on the outside of a round wall, `a` round from the front. */
export function onRound(k: Kit, x: number, z: number, r: number, a: number, w: number, h: number, d: number, y: number, tint: Tint, faces = 'xXyYz'): void {
  part(k, w, h, d, tint, [x + Math.sin(a) * r, y, z + Math.cos(a) * r], faces, [0, a, 0]);
}

/** Tall windows round a round wall, from angle `a0` to `a1`. */
export function roundWindows(p: CivicPlan, x: number, z: number, r: number, a0: number, a1: number, n: number, y: number, w: number, h: number, c: Look, shade = true): void {
  const k = p.house;
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + 0.5) * (a1 - a0)) / n;
    onRound(k, x, z, r, a, w + 0.18, h + 0.18, 0.14, y + h / 2, c.trim);
    onRound(k, x, z, r + 0.06, a, w, h, 0.08, y + h / 2, 'pane', 'z');
    onRound(k, x, z, r + 0.1, a, 0.06, h, 0.06, y + h / 2, c.trim, 'xXz');
    if (shade) onRound(k, x, z, r + 0.24, a, w + 0.5, 0.1, 0.6, y + h + 0.2, c.band);
  }
}

/** A clock on a wall, lit at night. `turn`: 0 looks to the front, 1 and -1 to the sides, 2 to the back. */
export function clock(k: Kit, x: number, y: number, z: number, r: number, turn: 0 | 1 | -1 | 2, edge: number): void {
  const side = turn === 1 || turn === -1, out = turn === 0 || turn === 1 ? 1 : -1, axis = side ? 'x' : 'z';
  const at = (o: number, a = 0, b = 0): V => (side ? [x + out * o, y + b, z - out * a] : [x + out * a, y + b, z + out * o]);
  k.drum(r, 0.16, edge, at(0.04), axis, undefined, 24).drum(r * 0.86, 0.06, 'head', at(0.12), axis, undefined, 24);
  const hand = (long: number, w: number, a: number): void => {
    const lean = -a * out, m = at(0.18, Math.sin(a) * long * 0.5, Math.cos(a) * long * 0.5);
    if (side) k.box(0.03, long, w, 0x23262c, m, [lean, 0, 0], 0);
    else k.box(w, long, 0.03, 0x23262c, m, [0, 0, lean], 0);
  };
  hand(r * 0.5, r * 0.1, -0.95);
  hand(r * 0.72, r * 0.07, 0.95);
  for (let i = 0; i < 4; i++) part(k, side ? 0.03 : r * 0.1, r * 0.1, side ? r * 0.1 : 0.03, edge, at(0.165, Math.sin((i * Math.PI) / 2) * r * 0.7, Math.cos((i * Math.PI) / 2) * r * 0.7), side ? (out > 0 ? 'x' : 'X') : out > 0 ? 'z' : 'Z');
}

/** An entrance that stands open: a lit hall behind a frame, two door leaves folded out, a lamp and a red mat. */
export function openDoor(p: CivicPlan, x: number, z: number, w: number, h: number, c: Look, y = 0, leaf: number = WOOD): void {
  const k = p.house;
  k.box(w + 0.5, h + 0.25, 0.16, c.trim, [x, y + (h + 0.25) / 2, z + 0.02], undefined, 0).box(w, h, 0.1, 'pane', [x, y + h / 2, z + 0.08], undefined, 0);
  k.box(w, 0.08, 0.06, c.trim, [x, y + h * 0.76, z + 0.14], undefined, 0);
  for (const s of SIDES) k.box(0.08, h * 0.74, w * 0.44, leaf, [x + s * (w / 2 + 0.02), y + h * 0.37, z + 0.1 + w * 0.22], undefined, 0).box(0.1, 0.3, 0.06, GOLD, [x + s * (w / 2 + 0.02), y + 1.1, z + w * 0.42], undefined, 0);
  k.box(w * 0.8, 0.03, 1, 0xa8322f, [x, y + 0.025, z + 0.75], undefined, 0).box(0.7, 0.12, 0.2, 'head', [x, y + h + 0.36, z + 0.14], undefined, 0);
}

/** Wide steps up to a floor at height `top`, starting at the edge `z`. Too high to walk through, so they are solid. Gives back how far they reach out. */
export function stair(p: CivicPlan, x: number, z: number, w: number, top: number, tint: Tint = 0xd8ccb2): number {
  const n = Math.max(1, Math.ceil((top + p.rise) / 0.2)), run = 0.36;
  for (let i = 1; i <= n; i++) {
    const y = top - (i * (top + p.rise)) / (n + 1);
    p.house.box(w, y - p.deep, run + 0.02, tint, [x, (y + p.deep) / 2, z + (i - 0.5) * run], undefined, 0);
  }
  block(p, x - w / 2, x + w / 2, z, z + n * run, top + p.rise);
  return n * run;
}

// The yard.

/** The wall round the plot: a cream wall with coloured piers, an iron railing along the road, and the gate folded back. Lighter than the police's: these plots are up to 400 m round. */
export function fence(p: CivicPlan, [w, d]: readonly [number, number], [mid, wide]: readonly [number, number], c: Look): void {
  const k = p.yard, x = w / 2 - 0.22, z = -0.35, back = -d + 0.22, big = w > 100, huge = w > 150, bars = (k.fine ? 0.5 : 1) * (big ? 1.7 : w > 60 ? 1.3 : 0.8);
  const run = (a: number, b: number, at: number, across: boolean, rail: boolean): void => {
    const h = rail ? 0.8 : 1.7;
    p.solids.push({ pts: across ? [[a, at], [b, at]] : [[at, a], [at, b]], h: 1.7 });
    const sides = across ? 'zZ' : 'xX';
    const box = (l: number, high: number, deep: number, tint: Tint, m: number, y: number, faces: string): void => part(k, across ? l : deep, high, across ? deep : l, tint, across ? [m, y, at] : [at, y, m], faces);
    pieces(a, b, big && (huge || !rail) ? 7 : w > 60 ? 5 : 4, (m, l, i) => {
      box(l, h + 0.7, 0.2, c.wall, m, h / 2 - 0.35, sides);
      box(l, 0.1, 0.3, c.trim, m, h + 0.05, `${sides}y`);
      if (rail) {
        box(l, 0.06, 0.06, IRON, m, 1.62, 'zZy');
        for (let q = -l / 2 + bars / 2; q < l / 2; q += bars) box(0.05, 0.86, 0.05, IRON, m + q, 1.24, huge ? 'zZ' : 'xXzZ');
      }
      if (rail || i % 3 === 0) box(0.42, h + (rail ? 1.9 : 1), 0.42, c.band, m - l / 2, (h + (rail ? 0.5 : -0.4)) / 2, 'xXzZy');
      if (rail) box(0.54, 0.12, 0.54, c.trim, m - l / 2, h + 1.24, 'xXzZy');
    });
  };
  run(-x, mid - wide / 2 - 0.9, z, true, true);
  run(mid + wide / 2 + 0.9, x, z, true, true);
  run(back, z, -x, false, false);
  run(back, z, x, false, false);
  run(-x, x, back, true, false);
  for (const s of SIDES) k.box(0.42, 3, 0.42, c.band, [s * x, 0.6, z], undefined, 0).box(0.54, 0.12, 0.54, c.trim, [s * x, 2.14, z], undefined, 0);
}

/** The big gate: two piers with a beam and the name over them, high enough for a lorry. */
export function gateway(p: CivicPlan, s: CivicSite, [mid, wide]: readonly [number, number], c: Look, o: { high?: number; sign?: number } = {}): void {
  const k = p.yard, z = -0.45, high = o.high ?? 4.7, w = wide + 2.1;
  for (const q of SIDES) {
    const x = mid + q * (wide / 2 + 0.45), leaf = mid + q * (wide / 2 - 0.08);
    k.box(0.9, high + 0.9, 0.8, c.wall, [x, (high - 0.9) / 2, z], undefined, 0).box(1.02, 1.7, 0.92, c.band, [x, 0.05, z], undefined, 0).box(1.06, 0.16, 0.96, c.trim, [x, 0.98, z], undefined, 0);
    k.box(0.5, high - 2.2, 0.06, c.trim, [x, 2.5, z + 0.42], undefined, 0).box(0.22, high - 2.6, 0.06, c.band, [x, 2.5, z + 0.46], undefined, 0);
    k.box(0.5, 0.34, 0.5, 'head', [x, high + 1.72, z], undefined, 0).box(0.66, 0.1, 0.66, IRON, [x, high + 1.94, z], undefined, 0);
    for (let i = 0; i < (k.fine ? 8 : 5); i++) k.box(0.05, 1.9, 0.05, IRON, [leaf, 1.1, z - 0.6 - i * (k.fine ? 0.3 : 0.48)], undefined, 0);
    for (const y of [0.25, 1.2, 2]) k.box(0.06, 0.07, 2.3, IRON, [leaf, y, z - 1.55], undefined, 0);
    post(p, x, z, 0.9, high + 1);
    p.solids.push({ pts: [[leaf, z - 0.4], [leaf, z - 2.7]], h: 2 });
  }
  k.box(w, 1.24, 0.6, c.band, [mid, high + 0.62, z], undefined, 0).box(w + 0.5, 0.18, 1, c.trim, [mid, high + 1.33, z], undefined, 0).box(w + 0.2, 0.14, 0.8, c.trim, [mid, high - 0.02, z], undefined, 0);
  nameSign(k, s.name, o.sign ?? w - 0.3, 1.04, [mid, high + 0.64, z + 0.335], c);
}

/** Grass with a light kerb. It follows the ground, high enough over it that the yard never shows through from far away. */
export function lawn(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, tint: number = GRASS): void {
  const k = p.yard, w = x1 - x0, d = z1 - z0;
  k.add(new THREE.PlaneGeometry(w, d, Math.ceil(w / 4), Math.ceil(d / 4)).rotateX(-Math.PI / 2), tint, [(x0 + x1) / 2, 0.2, (z0 + z1) / 2]);
  for (const s of SIDES) {
    pieces(x0, x1, 7, (m, l) => part(k, l, 0.6, 0.22, KERB, [m, -0.05, s > 0 ? z1 : z0], 'yzZ'));
    pieces(z0, z1, 7, (m, l) => part(k, 0.22, 0.6, l, KERB, [s > 0 ? x1 : x0, -0.05, m], 'yxX'));
  }
}

/** A round bed of grass with a kerb. */
export function roundBed(p: CivicPlan, x: number, z: number, r: number, tint: number = GRASS): void {
  p.yard.drum(r, 0.7, KERB, [x, -0.15, z], 'y', undefined, 32).drum(r - 0.25, 0.7, tint, [x, -0.11, z], 'y', undefined, 32);
}

export function hedge(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, h = 0.8, tint = LEAF): void {
  const k = p.yard, along = x1 - x0 > z1 - z0;
  pieces(along ? x0 : z0, along ? x1 : z1, 5, (m, l) => part(k, along ? l : x1 - x0, h + 0.3, along ? z1 - z0 : l, tint, along ? [m, h / 2 - 0.15, (z0 + z1) / 2] : [(x0 + x1) / 2, h / 2 - 0.15, m], 'xXyzZ'));
  block(p, x0, x1, z0, z1, h);
}

/** A row of flowers in a bed. */
export function flowers(k: Kit, x0: number, z0: number, x1: number, z1: number, n: number, colours: readonly number[]): void {
  if (!k.fine) n = Math.ceil(n * 0.6);
  // They stand in a strip of green.
  const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0);
  k.box(w + 0.7, 0.5, d + 0.7, 0x4a7f38, [(x0 + x1) / 2, 0.08, (z0 + z1) / 2], undefined, 0);
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    k.ball([0.62, 0.42, 0.62], colours[i % colours.length], [x0 + (x1 - x0) * t, 0.36, z0 + (z1 - z0) * t], undefined, 7);
  }
}

/** A big old tree with a wide top. */
export function oldTree(p: CivicPlan, x: number, z: number, h: number, r: number, seg = r > 3.5 ? 12 : 10): void {
  const k = p.yard, bark = 0x64452f;
  k.drum(0.3 + r * 0.03, h * 0.78, bark, [x, h * 0.35, z], 'y', 0.4 + r * 0.07, 12);
  for (const [a, b] of [[0.62, 0.2], [-0.6, 0.35], [0.05, -0.65]]) k.bar([x, h * 0.42, z], [x + a * r, h * 0.7, z + b * r], 0.2, bark, 7);
  for (const [a, y, b, s, t] of [[0, 0.84, 0, 1.25, LEAF], [0.62, 0.72, 0.18, 0.95, 0x5c9a45], [-0.6, 0.74, 0.3, 0.98, 0x437a35], [0.05, 0.73, -0.62, 0.95, 0x4a8439], [0.12, 0.7, 0.66, 0.85, 0x5f9c48], [-0.2, 0.99, -0.1, 0.75, 0x66a64e]] as const) {
    k.ball([r * s, r * s * 0.62, r * s], t, [x + a * r, h * y, z + b * r], undefined, seg);
  }
  post(p, x, z, 1.3, 5);
}

/** A tall palm, as along the drive of an old government house. */
export function palm(p: CivicPlan, x: number, z: number, h: number, turn = 0): void {
  const k = p.yard, n = k.fine ? 9 : 7;
  k.drum(0.16, h, 0x9b8a74, [x, h / 2 - 0.2, z], 'y', 0.27, 9).drum(0.2, 1.1, 0x6f9a48, [x, h + 0.2, z], 'y', 0.24, 9);
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2, tint = i % 2 ? 0x4f8a3c : 0x5f9c48, up = i % 2 ? 0.45 : 0.15;
    // Two leaves folded along the middle, seen from above and below.
    const leaf = (wide: number, lean: number, y: number, out: number): void => { for (const q of [0, Math.PI]) k.add(new THREE.PlaneGeometry(wide, 1.5).rotateX(-Math.PI / 2).rotateZ(q).translate(0, q ? -0.03 : 0.03, 0.75).rotateX(lean).translate(0, y, out).rotateY(a), tint, [x, h + 0.7, z]); };
    leaf(0.46, -up, 0, 0);
    leaf(0.36, 0.65, Math.sin(up) * 1.46, Math.cos(up) * 1.46);
  }
  post(p, x, z, 0.5, 5);
}

export function bench(p: CivicPlan, x: number, z: number, w = 2, tint: number = WOOD): void {
  const k = p.yard;
  k.box(w, 0.1, 0.5, tint, [x, 0.48, z], undefined, 0).box(w, 0.4, 0.08, tint, [x, 0.82, z - 0.25], undefined, 0);
  for (const s of SIDES) k.box(0.12, 0.75, 0.46, STONE, [x + s * (w / 2 - 0.25), 0.08, z], undefined, 0);
  block(p, x - w / 2, x + w / 2, z - 0.3, z + 0.28, 0.9);
}

/** A street lamp; `arms` 1 leans over to +x (or, turned over, -x), 2 to both sides. */
export function lampPost(p: CivicPlan, x: number, z: number, h: number, arms: 1 | -1 | 2 = 2): void {
  const k = p.yard;
  k.drum(0.07, h + 0.3, IRON, [x, h / 2 - 0.15, z], 'y', 0.11, 8).drum(0.24, 0.5, IRON, [x, 0.1, z], 'y', undefined, 9);
  for (const s of arms === 2 ? SIDES : ([arms] as const)) k.box(1.1, 0.07, 0.08, IRON, [x + s * 0.55, h, z], undefined, 0).box(0.66, 0.06, 0.24, 'head', [x + s * 0.95, h - 0.07, z], undefined, 0);
  post(p, x, z, 0.3, h);
}

/** A board on two legs, with writing to the front. */
export function noticeBoard(p: CivicPlan, x: number, z: number, w: number, words: string | string[], c: Look, h = 0.7): void {
  const k = p.yard;
  for (const s of SIDES) k.box(0.1, 2.3, 0.1, IRON, [x + s * (w / 2 - 0.15), 0.85, z], undefined, 0);
  k.box(w, h + 0.1, 0.1, c.band, [x, 1.6, z + 0.06], undefined, 0);
  k.sign(w - 0.08, h, [x, 1.6, z + 0.13], [0, 0, 0], c.band, board(words, '#fff6dc', css(c.band)));
  block(p, x - w / 2, x + w / 2, z - 0.1, z + 0.15, 2);
}

// Parked things. Each stands at `x`, `z` and is turned by quarter turns; its own front is +z.

export class Rig {
  constructor(private readonly p: CivicPlan, private readonly x: number, private readonly z: number, private readonly q: 0 | 1 | 2 | 3) {}
  private at([a, y, b]: V): V {
    const [c, s] = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)[this.q];
    return [this.x + a * c + b * s, y, this.z - a * s + b * c];
  }
  box(w: number, h: number, d: number, tint: Tint, at: V, round = 0): this {
    const o = this.q % 2;
    this.p.yard.box(o ? d : w, h, o ? w : d, tint, this.at(at), undefined, round);
    return this;
  }
  drum(r: number, long: number, tint: Tint, at: V, axis: 'x' | 'y' | 'z', r2 = r, seg = 14): this {
    this.p.yard.drum(r, long, tint, this.at(at), axis === 'y' || this.q % 2 === 0 ? axis : axis === 'x' ? 'z' : 'x', r2, seg);
    return this;
  }
  ball(size: V, tint: Tint, at: V): this {
    this.p.yard.ball(size, tint, this.at(at), undefined, 8);
    return this;
  }
  bar(a: V, b: V, r: number, tint: Tint): this {
    this.p.yard.bar(this.at(a), this.at(b), r, tint, 6);
    return this;
  }
  /** A side view (z, y) pulled out to a width. */
  cut(pts: readonly (readonly [number, number])[], width: number, tint: Tint, x = 0): this {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((v) => new THREE.Vector2(...v))), { depth: width, bevelEnabled: false });
    this.p.yard.add(g.translate(0, 0, -width / 2 - x).rotateY(-Math.PI / 2 + (this.q * Math.PI) / 2), tint, [this.x, 0, this.z]);
    return this;
  }
  /** Wheels on both sides at each `z`. */
  wheels(zs: readonly number[], half: number, r: number, w = 0.26, hub = STEEL): this {
    for (const z of zs) for (const s of SIDES) this.drum(r, w, 0x1f2024, [s * half, r, z], 'x', r, 14).drum(r * 0.5, w + 0.05, hub, [s * half, r, z], 'x', r * 0.5, 8);
    return this;
  }
  solid(half: number, z0: number, z1: number, h: number): this {
    const a = this.at([-half, 0, z0]), b = this.at([half, 0, z1]);
    block(this.p, Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[2], b[2]), h);
    return this;
  }
}

/** A car of an officer: white, with a lamp on the roof if it is the Collector's. */
export function officeCar(p: CivicPlan, x: number, z: number, q: 0 | 1 | 2 | 3, o: { tint?: number; beacon?: boolean } = {}): void {
  const t = o.tint ?? WHITE, r = new Rig(p, x, z, q);
  r.cut([[-2.2, 0.35], [2.2, 0.35], [2.25, 0.8], [1.15, 1.02], [-2.2, 1.02]], 1.76, t).cut([[-1.95, 1], [1, 1], [0.35, 1.62], [-1.55, 1.62]], 1.5, 0x27323c).cut([[-1.6, 1.6], [0.4, 1.6], [0.28, 1.72], [-1.5, 1.72]], 1.5, t);
  for (const s of SIDES) {
    r.box(0.04, 0.62, 0.12, t, [s * 0.76, 1.3, -0.5]).box(0.4, 0.16, 0.06, 'head', [s * 0.6, 0.72, 2.24]).box(0.36, 0.16, 0.06, 0xc8242a, [s * 0.62, 0.8, -2.2]);
  }
  r.box(1.7, 0.16, 0.14, STEEL, [0, 0.45, 2.24]).box(1.7, 0.16, 0.14, STEEL, [0, 0.45, -2.2]).wheels([-1.35, 1.4], 0.8, 0.34, 0.24);
  if (o.beacon) r.drum(0.13, 0.2, 'red', [0, 1.82, -0.4], 'y', 0.16, 10).bar([-0.75, 0.9, 2], [-0.75, 1.45, 2], 0.02, STEEL).box(0.02, 0.2, 0.32, 0xf2b632, [-0.75, 1.36, 1.84]);
  r.solid(0.95, -2.3, 2.3, 1.7);
}

/** A closed van with a sloping nose. */
export function van(p: CivicPlan, x: number, z: number, q: 0 | 1 | 2 | 3, tint: number, stripe: number): void {
  const r = new Rig(p, x, z, q);
  r.cut([[-2.4, 0.4], [2.3, 0.4], [2.4, 1.05], [1.75, 1.3], [1.15, 2.2], [-2.4, 2.25]], 1.86, tint);
  r.box(1.88, 0.24, 4, stripe, [0, 1.12, -0.4]).cut([[1.28, 1.36], [1.72, 1.36], [1.18, 2.08], [1.05, 2.08]], 1.9, 0x27323c).box(1.9, 0.62, 0.7, 0x27323c, [0, 1.72, 0.62]);
  for (const s of SIDES) r.box(0.36, 0.2, 0.06, 'head', [s * 0.66, 0.82, 2.37]).box(0.24, 0.4, 0.06, 0xc8242a, [s * 0.76, 1, -2.4]);
  r.box(0.05, 1.5, 0.04, stripe, [0, 1.3, -2.41]).box(1.9, 0.2, 0.16, IRON, [0, 0.5, 2.34]).wheels([-1.5, 1.45], 0.84, 0.36);
  r.solid(1, -2.5, 2.5, 2.2);
}

/** The front part of a lorry with its frame and wheels; what it carries is put on by the caller. */
function lorry(r: Rig, cab: number, back: number): Rig {
  r.box(1, 0.3, 2.3 - back, IRON, [0, 0.75, (back + 2.3) / 2]).cut([[1.2, 0.55], [2.95, 0.55], [2.95, 1.5], [2.7, 2.5], [1.2, 2.5]], 2.1, cab).cut([[2.62, 1.55], [2.99, 1.55], [2.74, 2.35], [2.5, 2.35]], 1.8, 0x27323c);
  r.box(2.14, 0.65, 0.8, 0x27323c, [0, 1.95, 2]).box(2.2, 0.35, 0.2, WHITE, [0, 0.65, 2.95]);
  for (const s of SIDES) r.box(0.4, 0.22, 0.06, 'head', [s * 0.75, 1.05, 2.98]);
  return r.wheels([back + 1, 2], 0.95, 0.48, 0.32);
}

/** The waste lorry: green, with a tail that takes the bins. */
export function wasteLorry(p: CivicPlan, x: number, z: number, q: 0 | 1 | 2 | 3): void {
  const r = lorry(new Rig(p, x, z, q), 0xf08a24, -3);
  r.cut([[-2.5, 0.95], [1.05, 0.95], [1.05, 2.85], [-2.2, 2.85]], 2.2, 0x3f9455).cut([[-3.4, 0.8], [-2.45, 0.8], [-2.15, 2.75], [-2.7, 2.6], [-3.5, 1.5]], 2, 0x2c6e3e);
  for (const w of [-1.4, -0.4, 0.6]) r.box(2.3, 1.8, 0.14, 0x2c6e3e, [0, 1.9, w]);
  r.box(2.24, 0.22, 3.2, 0xf4f1ea, [0, 1.25, -0.6]).drum(0.1, 0.16, 'amber', [0, 2.6, 1.8], 'y');
  r.solid(1.15, -3.5, 3.05, 2.8);
}

/** The water tanker: blue, for the streets the pipes do not reach. */
export function tanker(p: CivicPlan, x: number, z: number, q: 0 | 1 | 2 | 3): void {
  const r = lorry(new Rig(p, x, z, q), 0xf4f1ea, -2.9);
  r.drum(1.02, 3.8, 0x2f7fc4, [0, 1.95, -0.95], 'z', undefined, 20).drum(0.32, 0.2, 0x1d5a94, [0, 3, -0.95], 'y');
  for (const w of [-2.5, -0.95, 0.6]) r.drum(1.06, 0.14, 0xf4f1ea, [0, 1.95, w], 'z', undefined, 20);
  r.box(1.6, 0.3, 3.4, IRON, [0, 0.98, -0.95]).drum(0.12, 0.3, 0xd9ac3c, [0, 1.2, -2.98], 'z');
  r.solid(1.1, -3, 3.05, 2.9);
}

/** A tractor; with a `load`, a trolley behind it. */
export function tractor(p: CivicPlan, x: number, z: number, q: 0 | 1 | 2 | 3, tint: number, load?: readonly number[]): void {
  const r = new Rig(p, x, z, q);
  r.cut([[-0.2, 0.75], [1.75, 0.75], [1.75, 1.35], [-0.2, 1.5]], 0.76, tint).box(0.8, 0.5, 0.06, IRON, [0, 1.05, 1.77]).box(0.6, 0.35, 2.6, IRON, [0, 0.7, 0.3]);
  r.box(1.3, 0.12, 0.9, tint, [0, 0.85, -0.6]).box(0.5, 0.14, 0.45, 0x23262c, [0, 1.15, -0.75]).box(0.5, 0.45, 0.1, 0x23262c, [0, 1.4, -1]);
  r.bar([0, 1.4, -0.05], [0, 1.65, -0.3], 0.03, IRON).drum(0.22, 0.04, 0x23262c, [0, 1.68, -0.32], 'y').bar([0.25, 1.3, 1], [0.25, 2.2, 1], 0.05, IRON);
  for (const s of SIDES) r.drum(0.74, 0.42, 0x1f2024, [s * 0.75, 0.74, -0.75], 'x', 0.74, 18).drum(0.42, 0.46, 0xf2c230, [s * 0.75, 0.74, -0.75], 'x', 0.42, 12).drum(0.4, 0.24, 0x1f2024, [s * 0.62, 0.4, 1.3], 'x').drum(0.2, 0.28, 0xf2c230, [s * 0.62, 0.4, 1.3], 'x', 0.2, 9).box(0.44, 0.08, 1.2, tint, [s * 0.75, 1.54, -0.75]).box(0.16, 0.16, 0.06, 'head', [s * 0.25, 1.22, 1.78]).bar([s * 0.55, 1.5, -1.1], [s * 0.55, 2.35, -1.1], 0.04, IRON);
  r.box(1.5, 0.08, 1.7, tint, [0, 2.38, -0.6]).solid(1, -1.6, 1.85, 2.3);
  if (!load) return;
  r.box(0.12, 0.12, 1.1, IRON, [0, 0.7, -1.9]).box(1.9, 0.14, 3.2, IRON, [0, 0.85, -3.9]).wheels([-4.1], 0.95, 0.42);
  for (const s of SIDES) r.box(0.08, 0.6, 3.2, tint, [s * 0.94, 1.2, -3.9]).box(1.9, 0.6, 0.08, tint, [0, 1.2, -3.9 + s * 1.58]);
  load.forEach((t, i) => r.ball([0.95, 0.8, 0.95], t, [i % 2 ? 0.42 : -0.42, 1.42, -5 + i * 0.5]));
  r.solid(1.05, -5.6, -2.2, 1.6);
}

/** A bicycle on its stand, side on to the front. */
export function bicycle(p: CivicPlan, x: number, z: number, tint: number, bag?: number): void {
  const k = p.yard, r = 0.34, wheel = (dx: number): void => { k.add(new THREE.TorusGeometry(r, 0.03, 4, k.fine ? 14 : 10), 0x23262c, [x + dx, r, z]).box(0.03, r * 1.9, 0.02, STEEL, [x + dx, r, z], undefined, 0).box(r * 1.9, 0.03, 0.02, STEEL, [x + dx, r, z], undefined, 0); };
  wheel(-0.55);
  wheel(0.55);
  const n = (a: number, b: number, c: number, d: number): void => { k.bar([x + a, b, z], [x + c, d, z], 0.028, tint, 5); };
  n(-0.55, r, -0.2, 0.85); n(-0.55, r, -0.02, 0.32); n(-0.02, 0.32, -0.22, 0.95); n(-0.2, 0.82, 0.42, 0.85); n(-0.02, 0.32, 0.42, 0.8); n(0.55, r, 0.4, 1);
  k.box(0.3, 0.07, 0.16, 0x23262c, [x - 0.23, 0.98, z], undefined, 0).box(0.06, 0.05, 0.56, 0x23262c, [x + 0.4, 1.02, z], undefined, 0);
  if (bag !== undefined) k.box(0.42, 0.36, 0.5, bag, [x - 0.62, 0.86, z], undefined, 0);
}
