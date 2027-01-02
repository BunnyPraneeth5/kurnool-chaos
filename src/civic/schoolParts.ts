import * as THREE from 'three';
import type { Draw, Kit, Tint } from '../police/kit';
import type { StationLook } from '../police/sites';
import { block, post, tank } from '../police/stations';
import { park } from './level';
import { STONE, WHITE } from './parts';
import type { CivicPlan } from './plans';

// What every government school and college is put together from: classroom wings one room deep with an
// open veranda, plain blocks, stair blocks, porches, roofs, and the things in a school yard.
// A wing can look any way: its pieces are placed on a "side", `u` along the wall, `v` out from it.

/** The floor stands this high over the ground, on a plinth, and a storey is this high (m). */
export const F = 0.55, ST = 3.4;
const RAIL_H = 1.05, DECK = 0xc3bcae, DARK = 0x3a3f48;

export interface Look {
  wall: number;
  trim: number;
  /** the painted band along the foot of the walls */
  band: number;
  post: number;
  rail: number;
  door: number;
}
/** A wall seen from outside: it starts at (x, z) and looks to the front, the left, the back or the right (0 to 3). `u` runs along it to the left hand of somebody inside looking out. */
export interface Side {
  x: number;
  z: number;
  t: 0 | 1 | 2 | 3;
}
type Rect = [x0: number, x1: number, z0: number, z1: number];

export const spot = (s: Side, u: number, v: number): [number, number] => s.t === 0 ? [s.x + u, s.z + v] : s.t === 1 ? [s.x + v, s.z - u] : s.t === 2 ? [s.x - u, s.z - v] : [s.x - v, s.z + u];
export function rect(s: Side, u0: number, u1: number, v0: number, v1: number): Rect {
  const [a, b] = spot(s, u0, v0), [c, d] = spot(s, u1, v1);
  return [Math.min(a, c), Math.max(a, c), Math.min(b, d), Math.max(b, d)];
}
/** The four walls of a block and how long they are: front, left, back, right. */
export const walls = ([x0, x1, z0, z1]: Rect): [Side, number][] => [[{ x: x0, z: z1, t: 0 }, x1 - x0], [{ x: x1, z: z1, t: 1 }, z1 - z0], [{ x: x1, z: z0, t: 2 }, x1 - x0], [{ x: x0, z: z0, t: 3 }, z1 - z0]];

/** The faces of a box, in the order three.js makes them: its two ends, top, under, front, back. */
const FACES = 'lrtufb';
/** A box on a side, from corner to corner, without the faces nobody can see: `hide` names them (l and r the ends, t top, u under, f front, b back). */
export function put(k: Kit, s: Side, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, tint: Tint, hide = ''): void {
  const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0).translate((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2);
  if (hide) {
    const all = [...g.index!.array];
    g.setIndex([...FACES].flatMap((f, i) => (hide.includes(f) ? [] : all.slice(i * 6, i * 6 + 6))));
  }
  place(k, s, g, tint);
}
/** One flat pane that looks out from a side. */
export function pane(k: Kit, s: Side, u0: number, u1: number, y0: number, y1: number, v: number, tint: Tint): void {
  place(k, s, new THREE.PlaneGeometry(u1 - u0, y1 - y0).translate((u0 + u1) / 2, (y0 + y1) / 2, v), tint);
}
/** Any shape made in (u, y, v), put on a side. */
export const place = (k: Kit, s: Side, g: THREE.BufferGeometry, tint: Tint): void => void k.add(g, tint, [s.x, 0, s.z], [0, (s.t * Math.PI) / 2, 0]);
export function solid(p: CivicPlan, s: Side, u0: number, u1: number, v0: number, v1: number, h: number, step?: true): void {
  block(p, ...rect(s, u0, u1, v0, v1), h + (step ? 0 : p.rise), step);
}
export function sign(k: Kit, s: Side, u: number, y: number, v: number, w: number, h: number, back: number, draw: Draw): void {
  const [x, z] = spot(s, u, v);
  k.sign(w, h, [x, y, z], [0, (s.t * Math.PI) / 2, 0], back, draw);
}

/** Flat lines seen from both sides, all in one shape: railings, screens, cycle frames. Four triangles each. */
export function strokes(k: Kit, s: Side, lines: readonly (readonly [u0: number, y0: number, u1: number, y1: number])[], v: number, wide: number, tint: Tint): void {
  const pos: number[] = [];
  for (const [a, b, c, d] of lines) {
    const long = Math.hypot(c - a, d - b) || 1, nx = (-(d - b) / long) * wide / 2, ny = ((c - a) / long) * wide / 2;
    const q = [[a - nx, b - ny], [c - nx, d - ny], [c + nx, d + ny], [a + nx, b + ny]];
    for (const [i, o] of [[[0, 1, 2, 0, 2, 3], 0.012], [[0, 2, 1, 0, 3, 2], -0.012]] as const) for (const j of i) pos.push(q[j][0], q[j][1], v + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  place(k, s, g, tint);
}

/** A stone screen of diamonds between two heights. */
export function jali(k: Kit, s: Side, u0: number, u1: number, y0: number, y1: number, v: number, tint: Tint, gap = 0.5): void {
  const h = y1 - y0, lines: [number, number, number, number][] = [];
  for (let c = u0 - h + gap / 2; c < u1; c += k.fine ? gap : gap * 1.5) {
    const a = Math.max(c, u0), b = Math.min(c + h, u1);
    if (b - a > 0.05) lines.push([a, y0 + a - c, b, y0 + b - c], [a, y1 - (a - c), b, y1 - (b - c)]);
  }
  strokes(k, s, lines, v, 0.09, tint);
}

export type Rail = 'pipe' | 'wall' | 'bars' | 'jali';
export function railing(k: Kit, s: Side, u0: number, u1: number, y: number, v: number, kind: Rail, c: Look): void {
  if (u1 - u0 < 0.3) return;
  put(k, s, u0, u1, y + RAIL_H - 0.07, y + RAIL_H, v - 0.05, v + 0.05, kind === 'wall' ? c.trim : c.rail);
  if (kind === 'wall') put(k, s, u0, u1, y, y + RAIL_H - 0.07, v - 0.07, v + 0.07, c.rail);
  else if (kind === 'pipe') for (const h of [0.25, 0.5, 0.75]) put(k, s, u0, u1, y + h, y + h + 0.045, v - 0.025, v + 0.025, c.rail);
  else if (kind === 'jali') jali(k, s, u0, u1, y + 0.05, y + RAIL_H - 0.05, v, c.rail, 0.52);
  else {
    const lines: [number, number, number, number][] = [], n = Math.round((u1 - u0) / (k.fine ? 0.32 : 0.6));
    for (let i = 0; i <= n; i++) lines.push([u0 + ((u1 - u0) * i) / n, y, u0 + ((u1 - u0) * i) / n, y + RAIL_H - 0.05]);
    strokes(k, s, lines, v, 0.045, c.rail);
  }
}

/** A window: frame, glass, a bar down the middle, and a sunshade when it is out in the sun. */
export function win(k: Kit, s: Side, u: number, y: number, w: number, h: number, c: Look, shade = true, v = 0): void {
  put(k, s, u - w / 2 - 0.09, u + w / 2 + 0.09, y - 0.09, y + h + 0.09, v, v + 0.07, c.trim, shade ? 'b' : 'bu');
  pane(k, s, u - w / 2, u + w / 2, y, y + h, v + 0.09, 'pane');
  for (const q of w > 2.4 ? [-w / 6, w / 6] : [0]) pane(k, s, u + q - 0.04, u + q + 0.04, y, y + h, v + 0.11, c.trim);
  if (shade) put(k, s, u - w / 2 - 0.28, u + w / 2 + 0.28, y + h + 0.18, y + h + 0.28, v, v + 0.62, c.trim, 'b');
}
export function door(k: Kit, s: Side, u: number, y: number, c: Look, w = 1.0, v = 0): void {
  put(k, s, u - w / 2 - 0.1, u + w / 2 + 0.1, y, y + 2.65, v, v + 0.08, c.trim, 'bu');
  pane(k, s, u - w / 2, u + w / 2, y, y + 2.1, v + 0.1, c.door);
  pane(k, s, u - w / 2, u + w / 2, y + 2.2, y + 2.55, v + 0.1, 'pane');
}
/** A wide glass door in a frame. */
export function bigDoor(k: Kit, s: Side, u: number, y: number, w: number, h: number, v: number, c: Look): void {
  put(k, s, u - w / 2 - 0.14, u + w / 2 + 0.14, y, y + h + 0.14, v - 0.03, v + 0.08, c.door);
  put(k, s, u - w / 2, u + w / 2, y + 0.06, y + h, v, v + 0.11, 'pane');
  put(k, s, u - w / 2, u + w / 2, y + 2.15, y + 2.25, v, v + 0.15, c.door);
  for (const q of [-w / 4, 0, w / 4]) put(k, s, u + q - 0.04, u + q + 0.04, y, y + h, v, v + 0.15, c.door);
}

/** A flat roof that lies on its walls and reaches out a little, with a low wall round it. */
export function roof(p: CivicPlan, c: Look, r: Rect, y: number, high = 0.85): void {
  const k = p.house, [x0, x1, z0, z1] = [r[0] - 0.3, r[1] + 0.3, r[2] - 0.3, r[3] + 0.3], flat = { x: 0, z: 0, t: 0 } as const, top = y + 0.24 + high;
  put(k, flat, x0, x1, y, y + 0.24, z0, z1, c.trim);
  put(k, flat, x0 + 0.2, x1 - 0.2, y + 0.24, y + 0.28, z0 + 0.2, z1 - 0.2, DECK, 'lrufb');
  for (const [a, b, d, e] of [[x0 + 0.08, x1 - 0.08, z1 - 0.28, z1 - 0.1], [x0 + 0.08, x1 - 0.08, z0 + 0.1, z0 + 0.28], [x0 + 0.1, x0 + 0.28, z0 + 0.1, z1 - 0.1], [x1 - 0.28, x1 - 0.1, z0 + 0.1, z1 - 0.1]]) {
    put(k, flat, a, b, y + 0.24, top, d, e, c.wall, 'tu');
    put(k, flat, a - 0.05, b + 0.05, top, top + 0.09, d - 0.05, e + 0.05, c.band);
  }
}

/** Red tiles in rows, with four slopes; the ridge runs along the longer way. */
export function tiles(k: Kit, [x0, x1, z0, z1]: Rect, y: number, high: number): void {
  const across = x1 - x0 >= z1 - z0, a = Math.max(x1 - x0, z1 - z0), b = Math.min(x1 - x0, z1 - z0), top = Math.max(0.3, a - b + 0.6), n = k.fine ? 8 : 5;
  const ring = (t: number, up: number): number[][] => {
    const w = (a * (1 - t) + top * t) / 2, d = (b * (1 - t) + 0.12 * t) / 2, h = y + high * t + up;
    return [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]];
  };
  const at = [(x0 + x1) / 2, 0, (z0 + z1) / 2] as const, turn = [0, across ? 0 : Math.PI / 2, 0] as const;
  for (const odd of [0, 1]) {
    const pos: number[] = [], quad = (p: number[], q: number[], r: number[], s: number[]): void => void pos.push(...p, ...q, ...r, ...p, ...r, ...s);
    for (let i = odd; i < n; i += 2) {
      const low = ring(i / n, 0), lip = ring(i / n, 0.07), up = ring((i + 1) / n, 0.06);
      for (let e = 0; e < 4; e++) {
        const f = (e + 1) % 4;
        quad(low[e], low[f], lip[f], lip[e]);
        quad(lip[e], lip[f], up[f], up[e]);
      }
      if (i === 0) quad(low[3], low[2], low[1], low[0]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    k.add(g, odd ? 0xb5492c : 0xa84026, at, turn);
  }
  k.box(across ? top + 0.3 : 0.28, 0.2, across ? 0.28 : top + 0.3, 0x8f3320, [at[0], y + high + 0.08, at[2]], undefined, 0);
}

/** A wall with `n` round arches cut out of it, as one shape. */
export function arcade(k: Kit, s: Side, u0: number, u1: number, n: number, y0: number, y1: number, pier: number, v0: number, v1: number, tint: Tint, spring = 0): void {
  const b = (u1 - u0) / n, r = (b - pier) / 2, up = spring || y1 - 0.4 - r, m = k.fine ? 10 : 6, shape = new THREE.Shape();
  shape.moveTo(u0, y0);
  for (let i = 0; i < n; i++) {
    const mid = u0 + b * (i + 0.5);
    shape.lineTo(mid - r, y0);
    for (let j = 0; j <= m; j++) shape.lineTo(mid - r * Math.cos((j / m) * Math.PI), up + r * Math.sin((j / m) * Math.PI));
    shape.lineTo(mid + r, y0);
  }
  shape.lineTo(u1, y0);
  shape.lineTo(u1, y1);
  shape.lineTo(u0, y1);
  shape.closePath();
  place(k, s, new THREE.ExtrudeGeometry(shape, { depth: v1 - v0, bevelEnabled: false }).translate(0, 0, v0), tint);
}

export interface WingOptions {
  floors: number;
  /** the rooms, back from the veranda, and the veranda itself (m) */
  deep?: number;
  wide?: number;
  rooms?: number;
  /** bays between the columns, when two for each room would put a column in front of the way in */
  bays?: number;
  rail?: Rail;
  /** where people walk in from the yard: no railing there, from `u` to `u` */
  open?: [number, number][];
  /** round arches in place of columns */
  arch?: boolean;
  /** false: the caller makes the roof */
  roof?: false;
  /** windows at the back: two for each room, one wide one, or none */
  back?: 2 | 1 | 0;
  /** the ends that nothing is built against: [at u 0, at the other end] */
  ends?: [boolean, boolean];
}

/**
 * Classrooms in a row, one room deep, with an open veranda on every floor. The columns stand on the
 * plinth, one under each beam, and carry the slab edges up to the roof. `s` is the wall between the
 * rooms and the veranda.
 */
export function wing(p: CivicPlan, c: Look, s: Side, long: number, o: WingOptions): number {
  const k = p.house, deep = o.deep ?? 6.6, V = o.wide ?? 2.3, H = F + o.floors * ST, rooms = o.rooms ?? Math.max(1, Math.round(long / 8)), n = o.bays ?? rooms * 2, L = long / rooms, b = long / n, kind = o.rail ?? 'pipe';
  const ends = o.ends ?? [true, true], open = [...(o.open ?? [])].sort((x, y) => x[0] - y[0]), inOpen = (u: number): boolean => open.some(([x, y]) => u > x && u < y);
  // Nobody walks on the raised veranda, so all of it is one solid.
  solid(p, s, 0, long, -deep, V, H);
  put(k, s, 0, long, p.deep, H, -deep, 0, c.wall, 'tu');
  put(k, s, -0.04, long + 0.04, p.deep, F + 1, -deep - 0.04, 0.04, c.band, 'u');
  put(k, s, 0, long, p.deep, F, 0, V + 0.1, STONE, 'ub');
  const at = (i: number): number => Math.min(long - 0.18, Math.max(0.18, i * b)), vc = V - 0.2;
  for (let f = 0; f < o.floors; f++) {
    const y = F + f * ST, last = f === o.floors - 1, top = y + ST - (last ? 0 : 0.16);
    if (f) {
      put(k, s, 0, long, y - 0.16, y, 0, V + 0.1, c.trim, 'b');
      put(k, s, 0, long, y, y + 0.95, 0, 0.035, c.band, 'ub');
    }
    if (o.arch) {
      arcade(k, s, 0, long, n, y, top, 0.75, V - 0.42, V - 0.02, c.wall);
      put(k, s, 0, long, y + ST - 0.3, y + ST - 0.16, V - 0.04, V + 0.06, c.trim);
    } else put(k, s, 0, long, top - 0.34, top, vc - 0.14, vc + 0.14, c.trim);
    let from = 0;
    for (const [x, z] of [...(f ? [] : open), [long, long]]) {
      railing(k, s, from, x, y, vc, kind, c);
      from = z;
    }
    for (const [i, u] of [0, long].entries()) if (ends[i]) railing(k, endSide(s, u, i), i ? -V + 0.3 : 0, i ? 0 : V - 0.3, y, -0.16, kind, c);
    // Beams from the wall to each column.
    if (!o.arch && k.fine) for (let i = 0; i <= n; i++) put(k, s, at(i) - 0.11, at(i) + 0.11, top - 0.28, top, 0, vc - 0.14, c.trim, 'tfb');
    // Door, two windows, door.
    for (let r = 0; r < rooms; r++) {
      const u = r * L;
      for (const q of [u + 0.95, u + L - 0.95]) if (f || !inOpen(q)) door(k, s, q, y, c);
      for (const q of [u + L * 0.36, u + L * 0.64]) if (f || !inOpen(q)) win(k, s, q, y + 0.98, 1.5, 1.45, c, false);
    }
  }
  if (!o.arch) for (let i = 0; i <= n; i++) {
    put(k, s, at(i) - 0.17, at(i) + 0.17, F, H, vc - 0.17, vc + 0.17, c.post, 'tu');
    put(k, s, at(i) - 0.2, at(i) + 0.2, F, F + 0.95, vc - 0.2, vc + 0.2, c.band, 'u');
  }
  const rear = walls(rect(s, 0, long, -deep, V))[(s.t + 2) % 4][0], each = o.back ?? 2;
  for (let f = 0; f < o.floors && each; f++) for (let r = 0; r < rooms; r++) for (let q = 0; q < each; q++) win(k, rear, r * L + (L * (q + 0.5)) / each, F + f * ST + 1.05, each === 2 ? 1.8 : Math.min(4, L * 0.55), 1.35, c);
  // A flat column on the back wall wherever two rooms meet.
  if (each && k.fine) for (let i = 0; i <= rooms; i++) {
    const u = Math.min(long - 0.28, Math.max(0.28, i * L));
    put(k, rear, u - 0.2, u + 0.2, p.deep, H, 0, 0.12, c.trim, 'tub');
  }
  for (const [i, u] of [0, long].entries()) if (ends[i]) {
    const e = endSide(s, u, i);
    for (let f = 0; f < o.floors; f++) win(k, e, (i ? 1 : -1) * deep * 0.5, F + f * ST + 1.05, 1.8, 1.35, c);
  }
  if (o.roof !== false) roof(p, c, rect(s, 0, long, -deep, V), H);
  return H;
}
/** The wall at the end of a wing: `u` runs out over the veranda from the wall's line at the near end, and the other way at the far end. */
function endSide(s: Side, u: number, i: number): Side {
  const [x, z] = spot(s, u, 0);
  return { x, z, t: ((s.t + (i ? 1 : 3)) % 4) as Side['t'] };
}

/** A closed block with windows: how many on each floor at the front, left, back and right. */
export function hall(p: CivicPlan, c: Look, r: Rect, floors: number, n: readonly [number, number, number, number], o: { roof?: boolean; size?: [number, number]; h?: number } = {}): number {
  const k = p.house, H = o.h ?? F + floors * ST, [w, h] = o.size ?? [1.8, 1.4], flat = { x: 0, z: 0, t: 0 } as const;
  block(p, ...r, H + p.rise);
  put(k, flat, r[0], r[1], p.deep, H, r[2], r[3], c.wall, o.roof === false ? 'u' : 'tu');
  put(k, flat, r[0] - 0.04, r[1] + 0.04, p.deep, F + 1, r[2] - 0.04, r[3] + 0.04, c.band, 'u');
  for (const [i, [s, long]] of walls(r).entries()) {
    for (let f = 0; f < floors; f++) for (let q = 0; q < n[i]; q++) win(k, s, (long * (q + 0.5)) / n[i], F + f * ST + 1.05, w, h, c);
    if (n[i]) for (let f = 1; f < floors; f++) put(k, s, 0, long, F + f * ST - 0.16, F + f * ST, 0, 0.08, c.trim, 'b');
  }
  if (o.roof !== false) roof(p, c, r, H);
  return H;
}

/** The stairs: a block higher than the roofs that end against it, with tall windows on the sides `glass` (0 front, 1 left, 2 back, 3 right) and the water tanks on top. */
export function stairs(p: CivicPlan, c: Look, r: Rect, H: number, glass: readonly number[], tanks = 2): number {
  const k = p.house, top = H + 2.5, flat = { x: 0, z: 0, t: 0 } as const;
  block(p, ...r, top + p.rise);
  put(k, flat, r[0], r[1], p.deep, top, r[2], r[3], c.wall, 'tu');
  put(k, flat, r[0] - 0.05, r[1] + 0.05, p.deep, F + 1, r[2] - 0.05, r[3] + 0.05, c.band, 'u');
  for (const t of glass) {
    const [s, long] = walls(r)[t], u = long / 2, w = Math.min(2, long * 0.42), y0 = F + 2.9;
    put(k, s, u - w / 2 - 0.14, u + w / 2 + 0.14, y0 - 0.14, top - 0.7, -0.03, 0.1, c.trim);
    put(k, s, u - w / 2, u + w / 2, y0, top - 0.84, 0, 0.14, 'pane');
    // The landings behind the glass, half a storey apart.
    for (let y = y0 + 0.9; y < top - 1.2; y += ST / 2) put(k, s, u - w / 2, u + w / 2, y, y + 0.14, 0, 0.18, c.trim);
    for (const q of [-1, 1]) put(k, s, u + q * (w / 2 + 0.34) - 0.1, u + q * (w / 2 + 0.34) + 0.1, F + 1, top, -0.02, 0.3, c.band);
  }
  put(k, flat, r[0] - 0.35, r[1] + 0.35, top, top + 0.24, r[2] - 0.35, r[3] + 0.35, c.trim);
  put(k, flat, r[0] - 0.36, r[1] + 0.36, top + 0.06, top + 0.14, r[2] - 0.36, r[3] + 0.36, c.band);
  for (let i = 0; i < tanks; i++) tank(k, (r[0] + r[1]) / 2 + (i - (tanks - 1) / 2) * 1.6, top + 0.24, (r[2] + r[3]) / 2);
  return top + 0.24;
}

/** Steps from the yard up to the plinth's edge at `v`, with a low wall on both sides. */
export function flight(p: CivicPlan, s: Side, u: number, w: number, v: number): number {
  const k = p.house, high = F + p.rise, n = Math.max(3, Math.ceil(high / 0.17)), run = 0.33, out = v + (n - 1) * run;
  for (let i = 1; i < n; i++) put(k, s, u - w / 2, u + w / 2, p.deep, F - (i * high) / n, v - 0.05, v + i * run, i % 2 ? 0xa69d8f : 0x9a9183);
  for (const q of [-1, 1]) {
    put(k, s, u + q * (w / 2 + 0.16) - 0.16, u + q * (w / 2 + 0.16) + 0.16, p.deep, F + 0.12, v - 0.05, out + 0.1, STONE);
    solid(p, s, u + q * (w / 2 + 0.16) - 0.16, u + q * (w / 2 + 0.16) + 0.16, v, out + 0.1, F + 0.12);
  }
  solid(p, s, u - w / 2, u + w / 2, v, out, 0.4, true);
  return out;
}

/** A roof on columns over the steps to the door, `out` m deep from `v`. The space under it is open. Gives back its top, its front edge on this side, and that edge's z on the plot when it looks to the front. */
export function porch(p: CivicPlan, c: Look, s: Side, u: number, w: number, v: number, out: number, o: { top?: number; cols?: number; round?: number; thick?: number; steps?: number } = {}): { top: number; front: number; z: number } {
  const k = p.house, y = o.top ?? F + ST, r = o.thick ?? 0.42, cols = o.cols ?? 2, vc = v + out - 0.45;
  put(k, s, u - w / 2, u + w / 2, y, y + 0.26, v - 0.05, v + out, c.trim);
  put(k, s, u - w / 2 + 0.15, u + w / 2 - 0.15, y - 0.4, y, vc - 0.16, vc + 0.16, c.trim);
  for (let i = 0; i < cols; i++) {
    const q = u + (i / (cols - 1) - 0.5) * (w - 0.9), [x, z] = spot(s, q, vc);
    put(k, s, q - 0.13, q + 0.13, y - 0.34, y, v - 0.05, vc - 0.1, c.trim);
    if (o.round) {
      const lo = -p.rise + 0.35;
      k.drum(o.round * 0.88, y - 0.65 - lo, c.post, [x, (y - 0.65 + lo) / 2, z], 'y', o.round, 18);
      put(k, s, q - o.round * 1.3, q + o.round * 1.3, p.deep, lo, vc - o.round * 1.3, vc + o.round * 1.3, STONE);
      put(k, s, q - o.round * 1.2, q + o.round * 1.2, y - 0.65, y - 0.4, vc - o.round * 1.2, vc + o.round * 1.2, c.trim);
    } else {
      put(k, s, q - r / 2, q + r / 2, p.deep, y, vc - r / 2, vc + r / 2, c.post);
      put(k, s, q - r / 2 - 0.05, q + r / 2 + 0.05, p.deep, F + 0.7, vc - r / 2 - 0.05, vc + r / 2 + 0.05, c.band);
    }
    post(p, x, z, (o.round ?? r / 2) * 2.2, y + p.rise);
  }
  flight(p, s, u, o.steps ?? w - 2, v);
  return { top: y + 0.26, front: v + out, z: s.z + v + out };
}
/** The name on a board that stands on a porch's edge or hangs on a wall: the board's foot is at `y`. */
export function nameBoard(k: Kit, s: Side, u: number, y: number, v: number, w: number, h: number, back: number, draw: Draw): void {
  put(k, s, u - w / 2 - 0.1, u + w / 2 + 0.1, y, y + h + 0.16, v - 0.16, v, back);
  sign(k, s, u, y + h / 2 + 0.08, v, w, h, back, draw);
}

/** Dark glass panels for power from the sun, tilted on a frame. */
export function solar(k: Kit, x: number, y: number, z: number, long: number, rows = 1): void {
  for (let r = 0; r < rows; r++) {
    const c = z + r * 2.2, n = Math.round(long / 2);
    k.box(long, 0.06, 1.7, 0xdfe3e8, [x, y + 0.75, c], [0.35, 0, 0], 0).box(long - 0.1, 0.06, 1.6, 0x1d2f5c, [x, y + 0.775, c + 0.005], [0.35, 0, 0], 0);
    for (let i = 1; i < n; i++) k.add(new THREE.PlaneGeometry(0.06, 1.6).rotateX(-Math.PI / 2 + 0.35), 0xb9c4d6, [x - long / 2 + (i * long) / n, y + 0.815, c + 0.02]);
    for (const q of [-1, 0, 1]) k.box(0.07, 1.0, 0.07, DARK, [x + q * (long / 2 - 0.3), y + 0.55, c - 0.5], undefined, 0).box(0.07, 0.5, 0.07, DARK, [x + q * (long / 2 - 0.3), y + 0.25, c + 0.6], undefined, 0);
  }
}

// ---- the yard: everything here follows the ground ----

/** Paving, a court or a lawn, in pieces so that it follows the ground. */
export function lay(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, tint: number, y = 0.1): void {
  const w = x1 - x0, d = z1 - z0;
  p.yard.add(new THREE.PlaneGeometry(w, d, Math.ceil(w / 4), Math.ceil(d / 4)).rotateX(-Math.PI / 2), tint, [(x0 + x1) / 2, y, (z0 + z1) / 2]);
}
/** A round lawn, or a ring of paving with `inner`. */
export function round(p: CivicPlan, x: number, z: number, r: number, tint: number, y = 0.1, inner = 0): void {
  p.yard.add(new THREE.RingGeometry(inner, r, p.yard.fine ? 32 : 20, inner ? 1 : 3).rotateX(-Math.PI / 2), tint, [x, y, z]);
}
/** The lines of a court with its middle at (x, z). */
export function court(p: CivicPlan, x: number, z: number, w: number, d: number, tint = 0xf7f3e6, y = 0.15): void {
  for (const q of [-1, 1]) {
    lay(p, x - w / 2, x + w / 2, z + (q * d) / 2 - 0.04, z + (q * d) / 2 + 0.04, tint, y);
    lay(p, x + (q * w) / 2 - 0.04, x + (q * w) / 2 + 0.04, z - d / 2, z + d / 2, tint, y);
  }
}
export function hedge(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, h = 0.7, tint = 0x4a8038): void {
  const along = x1 - x0 > z1 - z0, long = along ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(long / 3)), one = long / n;
  for (let i = 0; i < n; i++) {
    const q = (i + 0.5) * one;
    p.yard.box(along ? one : x1 - x0, h + 0.3, along ? z1 - z0 : one, tint, [along ? x0 + q : (x0 + x1) / 2, h / 2 - 0.15, along ? (z0 + z1) / 2 : z0 + q], undefined, 0);
  }
  block(p, x0, x1, z0, z1, h);
}
/** A long bed of flowers. */
export function flowers(p: CivicPlan, x0: number, x1: number, z: number, tints: readonly number[], n: number): void {
  const m = Math.max(1, Math.round((x1 - x0) / 4)), one = (x1 - x0 + 0.5) / m;
  for (let i = 0; i < m; i++) put(p.yard, { x: x0 - 0.25 + i * one, z, t: 0 }, 0, one, -0.2, 0.3, -0.3, 0.3, 0x4a8038, 'u');
  // Two rows of blooms, one between the other.
  for (let i = 0; i < n * 2 - 1; i++) p.yard.add(new THREE.OctahedronGeometry(0.17, 0), tints[i % tints.length], [x0 + ((x1 - x0) * i) / Math.max(1, n * 2 - 2), 0.36, z + (i % 2 ? 0.13 : -0.13)], [0, i, 0.4]);
}
export function bench(p: CivicPlan, x: number, z: number, along: 'x' | 'z' = 'x', tint = 0x8a5a34): void {
  const k = p.yard, a = along === 'x', b = (w: number, h: number, d: number, c: number, u: number, y: number, v: number): void => void k.box(a ? w : d, h, a ? d : w, c, a ? [x + u, y, z + v] : [x + v, y, z + u], undefined, 0);
  b(1.8, 0.08, 0.5, tint, 0, 0.46, 0);
  b(1.8, 0.4, 0.06, tint, 0, 0.78, -0.26);
  for (const q of [-0.7, 0.7]) b(0.12, 0.7, 0.5, STONE, q, 0.1, 0);
  block(p, x - (a ? 0.9 : 0.3), x + (a ? 0.9 : 0.3), z - (a ? 0.3 : 0.9), z + (a ? 0.3 : 0.9), 0.8);
}

/** Cycles in a row along x, their front wheels to the wall. Flat shapes: about 100 triangles each. */
export function cycles(p: CivicPlan, x0: number, x1: number, z: number, n: number): void {
  const k = p.yard, paint = [0xc8322e, 0x2b62b0, 0x2a8a5a, 0x7a3a94, 0xe08a26];
  for (let i = 0; i < n; i++) {
    const s: Side = { x: x0 + ((x1 - x0) * i) / Math.max(1, n - 1), z, t: i % 2 ? 1 : 3 }, wheels: [number, number, number, number][] = [], m = k.fine ? 7 : 6;
    for (const c of [-0.52, 0.52]) for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2, b = ((j + 1) / m) * Math.PI * 2;
      wheels.push([c + Math.cos(a) * 0.32, 0.36 + Math.sin(a) * 0.32, c + Math.cos(b) * 0.32, 0.36 + Math.sin(b) * 0.32]);
    }
    strokes(k, s, wheels, 0, 0.055, 0x23262b);
    strokes(k, s, [[-0.52, 0.36, -0.2, 0.82], [-0.2, 0.82, 0.34, 0.86], [0.34, 0.86, 0, 0.36], [0, 0.36, -0.2, 0.82], [-0.52, 0.36, 0, 0.36], [0.52, 0.36, 0.32, 1.0]], 0, 0.05, paint[i % paint.length]);
    put(k, s, -0.34, -0.08, 0.86, 0.94, -0.07, 0.07, 0x23262b);
    put(k, s, 0.26, 0.33, 0.98, 1.03, -0.26, 0.26, 0x8d949c);
  }
  block(p, x0 - 0.3, x1 + 0.3, z - 0.85, z + 0.85, 1);
}
/** Of five parked vehicles two can be taken (Bunny, 2027-01-02). */
export const REAL_SHARE = 0.4;
/** Motorbikes in a row along x: the first ones are only drawn, the last ones are real. */
export function motorbikes(p: CivicPlan, x0: number, x1: number, z: number, n: number): void {
  const k = p.yard, paint = [0x23262b, 0xb52a2a, 0x23478c, 0x5a6068];
  const spot = (i: number): number => x0 + ((x1 - x0) * i) / Math.max(1, n - 1), still = n - Math.ceil(n * REAL_SHARE);
  for (let i = still; i < n; i++) park(p, 'bike', spot(i), z);
  for (let i = 0; i < still; i++) {
    const x = spot(i), c = paint[i % paint.length];
    for (const q of [-0.65, 0.65]) k.drum(0.3, 0.12, 0x1c1d21, [x, 0.33, z + q], 'x', undefined, 12);
    k.box(0.26, 0.34, 0.6, 0x4a4f57, [x, 0.48, z], undefined, 0).box(0.3, 0.24, 0.5, c, [x, 0.8, z + 0.22], undefined, 0).box(0.28, 0.12, 0.75, 0x1c1d21, [x, 0.82, z - 0.36], undefined, 0).box(0.7, 0.05, 0.05, 0x8d949c, [x, 1.05, z + 0.5], undefined, 0).box(0.09, 0.75, 0.09, 0x8d949c, [x, 0.68, z + 0.56], [-0.25, 0, 0], 0);
  }
  block(p, x0 - 0.4, spot(still - 1) + 0.4, z - 1, z + 1, 1.1);
}
/** An open roof on posts, along x. */
export function shed(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, h: number, tint: number, iron = 0x6c737c): void {
  const k = p.yard, n = Math.max(1, Math.round((x1 - x0) / 5)), one = (x1 - x0) / n;
  for (let i = 0; i <= n; i++) {
    const x = Math.min(x1 - 0.1, Math.max(x0 + 0.1, x0 + i * one));
    for (const [z, y] of [[z0 + 0.15, h - 0.25], [z1 - 0.15, h]]) {
      k.box(0.11, y + 0.4, 0.11, iron, [x, y / 2 - 0.2, z], undefined, 0);
      post(p, x, z, 0.14, h);
    }
    k.bar([x, h - 0.27, z0 + 0.1], [x, h - 0.02, z1 - 0.1], 0.05, iron, 5);
  }
  // In pieces, so that the roof keeps to its posts on a slope.
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * one, d = z1 - z0 + 0.5;
    k.box(one + 0.02, 0.07, d, tint, [x, h - 0.08, (z0 + z1) / 2], [-Math.atan2(0.25, z1 - z0 - 0.3), 0, 0], 0);
  }
}
/** A low stage for the morning assembly. */
export function stage(p: CivicPlan, x: number, z: number, w: number, d: number, tint: number): void {
  p.yard.box(w, 1.3, d, STONE, [x, 0, z], undefined, 0).box(w + 0.16, 0.12, d + 0.16, tint, [x, 0.67, z], undefined, 0).box(1.4, 0.7, 0.4, WHITE, [x - w / 2 + 1.4, 0, z + d / 2 + 0.2], undefined, 0);
  block(p, x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.73);
}
/** A slim lamp for the yard. */
export function lamp(p: CivicPlan, x: number, z: number): void {
  p.yard.box(0.12, 3.8, 0.12, DARK, [x, 1.7, z], undefined, 0).box(0.42, 0.1, 0.42, DARK, [x, 3.95, z], undefined, 0).box(0.3, 0.3, 0.3, 'gold', [x, 3.75, z], undefined, 0);
  post(p, x, z, 0.2, 3.8);
}
/** A clock on a wall that looks to the front. */
export function clock(k: Kit, x: number, y: number, z: number, r: number, trim: number): void {
  k.drum(r * 1.16, 0.14, trim, [x, y, z + 0.05], 'z', undefined, 26).drum(r, 0.06, 0xfdfcf7, [x, y, z + 0.13], 'z', undefined, 26);
  for (let i = 0; i < 12; i++) k.box(r * 0.07, r * 0.18, 0.03, DARK, [x + Math.sin((i * Math.PI) / 6) * r * 0.82, y + Math.cos((i * Math.PI) / 6) * r * 0.82, z + 0.17], [0, 0, (-i * Math.PI) / 6], 0);
  k.box(r * 0.1, r * 0.56, 0.03, DARK, [x + r * 0.2, y + r * 0.16, z + 0.18], [0, 0, -0.9], 0).box(r * 0.07, r * 0.76, 0.03, DARK, [x - r * 0.12, y + r * 0.32, z + 0.2], [0, 0, 0.36], 0);
}

/** A tree for the yard: lighter than the police stations' one, for places with many. */
export function plant(p: CivicPlan, x: number, z: number, h: number): void {
  const k = p.yard, BARK = 0x6b4a32;
  k.bar([x, -0.3, z], [x + 0.12, h * 0.62, z], 0.16, BARK, 7).bar([x + 0.06, h * 0.4, z], [x - 0.8, h * 0.66, z + 0.2], 0.08, BARK, 6);
  for (const [a, b, c, r, t] of [[0.35, 0.78, 0, 3, 0x4f8a3c], [-0.95, 0.68, 0.3, 2.1, 0x437a35], [0.25, 0.95, -0.25, 1.9, 0x66a64e]] as const) k.ball([r, r * 0.74, r], t, [x + a, h * b, z + c], [0, a * 3, 0], 10);
  post(p, x, z, 0.4, 4);
}

/** The wall round a campus: low with an iron railing along the road, plain at the sides, and a gate that stands open. Like the police stations' one, in far fewer pieces: these plots are up to 90 m wide. */
export function campus(p: CivicPlan, [w, d]: readonly [number, number], [mid, wide]: readonly [number, number], c: Pick<StationLook, 'wall' | 'trim' | 'band'>): void {
  const k = p.yard, x = w / 2 - 0.2, z = -0.3, back = -d + 0.2;
  const run = (s: Side, long: number, rail: boolean): void => {
    if (long < 0.3) return;
    const n = Math.max(1, Math.round(long / (rail ? 3.4 : 5))), one = long / n, h = rail ? 0.75 : 1.5, bars: [number, number, number, number][] = [];
    for (let i = 0; i <= n; i++) {
      put(k, s, i * one - 0.17, i * one + 0.17, -0.5, 1.64, -0.17, 0.17, c.band, 'tu');
      put(k, s, i * one - 0.22, i * one + 0.22, 1.62, 1.74, -0.22, 0.22, c.trim, 'u');
      if (i === n) break;
      put(k, s, i * one, (i + 1) * one, -0.5, h, -0.09, 0.09, c.wall, 'lrtu');
      put(k, s, i * one, (i + 1) * one, h, h + 0.09, -0.13, 0.13, c.trim, 'lru');
      if (!rail) continue;
      bars.push([i * one, 1.45, (i + 1) * one, 1.45]);
      for (let q = 0.3, m = k.fine ? 0.33 : 0.6; q < one - 0.2; q += m) bars.push([i * one + q, h, i * one + q, 1.52]);
    }
    if (rail) strokes(k, s, bars, 0, 0.045, DARK);
    p.solids.push({ pts: [spot(s, 0, 0), spot(s, long, 0)], h: 1.6 });
  };
  run({ x: -x, z, t: 0 }, mid - wide / 2 + x, true);
  run({ x: mid + wide / 2, z, t: 0 }, x - mid - wide / 2, true);
  run({ x, z, t: 1 }, z - back, false);
  run({ x: -x, z: back, t: 3 }, z - back, false);
  run({ x, z: back, t: 2 }, x * 2, false);
  for (const q of [1, -1]) {
    const gx = mid + (q * wide) / 2, leaf: Side = { x: gx - q * 0.2, z: z - 0.25, t: 1 }, long = Math.min(3, wide / 2 - 0.3), bars: [number, number, number, number][] = [[0, 0.2, long, 0.2], [0, 1.15, long, 1.15], [0, 1.8, long, 1.8]];
    k.box(0.6, 3.4, 0.6, c.band, [gx, 1.1, z], undefined, 0).box(0.8, 0.14, 0.8, c.trim, [gx, 2.86, z], undefined, 0).box(0.34, 0.34, 0.34, 'gold', [gx, 3.1, z], undefined, 0);
    for (let u = 0; u <= long + 0.01; u += long / 9) bars.push([u, 0.12, u, 1.86]);
    strokes(k, leaf, bars, 0, 0.06, DARK);
    post(p, gx, z, 0.6, 2.8);
    p.solids.push({ pts: [spot(leaf, 0, 0), spot(leaf, long, 0)], h: 1.8 });
  }
}
