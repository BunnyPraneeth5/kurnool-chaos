import * as THREE from 'three';
import { Kit, text, upright, type Glow, type Sheet, type V } from './kit';
import { townGate, type StationLook, type StationSite } from './sites';

// The three kinds of police station Bunny chose (A.15b, docs/design/police): the big town station,
// the old bungalow and the narrow one for tight lanes. A plot starts at the road (z 0) and goes back
// along -z; the front looks along +z. One list makes what is drawn and what is solid.

/** An upright wall or box you bump into: its outline on the plot, and how high it is. */
export interface Solid {
  pts: [number, number][];
  h: number;
  /** only vehicles: people step over it */
  step?: true;
}

export interface StationPlan {
  /** the building: stands level */
  house: Kit;
  /** the wall, the gate and the yard: follow the ground */
  yard: Kit;
  solids: Solid[];
  /** floors you walk up onto: outline and height */
  floors: { x0: number; x1: number; z0: number; z1: number; y: number }[];
  /** police vehicles that stand there: [x, z, turn] */
  jeeps: V[];
  bikes: V[];
  /** the middle of the building's front, level with the ground there */
  foot: [number, number];
}

const WHITE = 0xf4f1ea, BLUE = 0x1f4694, RED = 0xb92b30, STONE = 0x8d857a, IRON = 0x3c4149, LEAF = 0x4f8a3c;
/** Buildings go this far into the ground, so a slope never shows a gap. */
const DEEP = 1.4;
const SIDES = [1, -1] as const;
const FLAT = 0;

const board = (name: string): ReturnType<typeof text> => text(name.toUpperCase(), '#ffffff', { back: '#1b3f8f', edge: '#ffffff', round: 0.08, fill: 0.62 });
const small = (name: string): ReturnType<typeof text> => text(name.toUpperCase(), '#ffffff', { back: '#1b3f8f', fill: 0.72 });

/** A box you bump into. */
export function block(p: StationPlan, x0: number, x1: number, z0: number, z1: number, h: number, step?: true): void {
  p.solids.push({ pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]], h, step });
}
export const post = (p: StationPlan, x: number, z: number, w: number, h: number): void => block(p, x - w / 2, x + w / 2, z - w / 2, z + w / 2, h);

/** A window with a frame, a sunshade and bars. `turn` 1 or -1: on a side wall. */
export function windowAt(k: Kit, x: number, y: number, z: number, w: number, h: number, trim: number, o: { bars?: boolean; turn?: 0 | 1 | -1; shade?: boolean } = {}): void {
  const t = o.turn ?? 0;
  const put = (a: number, b: number, c: number, tint: number | Glow, along: number, up: number, out: number): void => {
    k.box(t ? c : a, b, t ? a : c, tint, t ? [x + t * out, y + up, z + along] : [x + along, y + up, z + out], undefined, FLAT);
  };
  put(w + 0.16, h + 0.16, 0.08, trim, 0, 0, 0.02);
  put(w, h, 0.05, 'pane', 0, 0, 0.06);
  put(0.05, h, 0.03, trim, 0, 0, 0.09);
  if (o.bars) for (let i = k.fine ? -2 : -1; i <= (k.fine ? 2 : 1); i++) put(0.025, h, 0.025, IRON, (i * w) / 5.4, 0, 0.12);
  if (o.shade !== false) put(w + 0.5, 0.09, 0.55, trim, 0, h / 2 + 0.2, 0.26);
}

/** The compound wall: piers and an iron railing along the road, plain at the sides, the gate folded back into the yard. */
export function compound(p: StationPlan, [w, d]: readonly [number, number], [mid, wide]: readonly [number, number], c: StationLook): void {
  const k = p.yard, x = w / 2 - 0.2, z = -0.3, back = -d + 0.2, step = k.fine ? 0.24 : 0.48;
  const run = (a: [number, number], b: [number, number], rail: boolean): void => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), across = a[1] === b[1], h = rail ? 0.75 : 1.5;
    if (long < 0.3) return;
    p.solids.push({ pts: [a, b], h: 1.6 });
    // In pieces, so that it follows the ground.
    const n = Math.max(1, Math.round(long / 2.6)), piece = long / n;
    for (let i = 0; i <= n; i++) {
      const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [px, pz] = at(i / n);
      k.box(0.32, 2.02, 0.32, c.band, [px, 0.61, pz], undefined, FLAT).box(0.42, 0.1, 0.42, WHITE, [px, 1.66, pz], undefined, FLAT);
      if (i === n) break;
      const [mx, mz] = at((i + 0.5) / n);
      k.box(across ? piece : 0.18, h + 0.4, across ? 0.18 : piece, c.wall, [mx, h / 2 - 0.2, mz], undefined, FLAT);
      k.box(across ? piece : 0.24, 0.08, across ? 0.24 : piece, c.trim, [mx, h, mz], undefined, FLAT);
      if (rail) k.box(piece, 0.05, 0.05, IRON, [mx, 1.42, mz], undefined, FLAT);
    }
    if (rail) for (let q = a[0] + 0.2; q < b[0]; q += step) k.box(0.03, 0.7, 0.03, IRON, [q, 1.12, z], undefined, FLAT);
  };
  run([-x, z], [mid - wide / 2, z], true);
  run([mid + wide / 2, z], [x, z], true);
  run([-x, back], [-x, z], false);
  run([x, back], [x, z], false);
  run([-x, back], [x, back], false);
  for (const s of SIDES) {
    const gx = mid + (s * wide) / 2, leaf = gx - s * 0.12;
    k.box(0.45, 2.7, 0.45, c.band, [gx, 0.95, z]).box(0.6, 0.12, 0.6, WHITE, [gx, 2.36, z]).ball([0.3, 0.3, 0.3], WHITE, [gx, 2.56, z], undefined, 10);
    for (let i = 0; i < 7; i++) k.box(0.04, 1.6, 0.04, IRON, [leaf, 0.95, z - 0.35 - i * 0.26], undefined, FLAT);
    for (const y of [0.25, 1.1, 1.72]) k.box(0.05, 0.05, 1.7, IRON, [leaf, y, z - 1.13], undefined, FLAT);
    post(p, gx, z, 0.5, 2.4);
    p.solids.push({ pts: [[leaf, z], [leaf, z - 2]], h: 1.75 });
  }
}

/** A radio mast on a roof. */
export function mast(k: Kit, x: number, y: number, z: number, h: number): void {
  const RUST = 0xb23a34, PALE = 0xf0efe9;
  for (const s of SIDES) k.bar([x + s * 0.28, y, z + 0.16], [x, y + h, z], 0.025, RUST, 5);
  k.bar([x, y, z - 0.32], [x, y + h, z], 0.025, RUST, 5);
  if (k.fine) for (let i = 1; i < 6; i++) {
    const r = 0.28 * (1 - i / 6), a = y + (h * i) / 6;
    k.bar([x - r, a, z + r * 0.55], [x + r, a, z + r * 0.55], 0.014, i % 2 ? PALE : RUST, 4);
    k.bar([x + r, a, z + r * 0.55], [x, a, z - r * 1.1], 0.014, PALE, 4);
    k.bar([x, a, z - r * 1.1], [x - r, a, z + r * 0.55], 0.014, PALE, 4);
  }
  k.round('red', 0.07, 0.12, [x, y + h + 0.05, z], 'y').drum(0.34, 0.06, 0xe9e9e4, [x + 0.12, y + h * 0.62, z + 0.12], 'z', 0.3);
}

export function tank(k: Kit, x: number, y: number, z: number): void {
  k.drum(0.55, 0.95, 0x1d1f24, [x, y + 0.75, z], 'y', undefined, 14).drum(0.3, 0.14, 0x1d1f24, [x, y + 1.28, z], 'y', 0.52, 14).box(1.2, 0.28, 1.2, STONE, [x, y + 0.14, z], undefined, FLAT);
}

function flag(p: StationPlan, x: number, z: number, h: number): void {
  const k = p.yard;
  k.box(0.9, 0.62, 0.9, WHITE, [x, -0.09, z], undefined, 0.02).box(0.6, 0.22, 0.6, BLUE, [x, 0.33, z], undefined, 0.02).bar([x, 0.3, z], [x, h, z], 0.04, 0xe5e6e8, 8).ball([0.15, 0.15, 0.15], 0xd9ac3c, [x, h + 0.05, z], undefined, 8);
  for (let i = 0; i < 6; i++) {
    const wave = Math.sin(i * 1.1) * 0.09, turn = -Math.cos(i * 1.1) * 0.3;
    k.box(0.285, 0.5, 0.02, RED, [x + 0.18 + i * 0.27, h - 0.35, z + wave], [0, turn, 0], FLAT).box(0.285, 0.5, 0.02, BLUE, [x + 0.18 + i * 0.27, h - 0.85, z + wave], [0, turn, 0], FLAT);
  }
  post(p, x, z, 0.9, 6);
}

export function tree(p: StationPlan, x: number, z: number, h: number): void {
  const k = p.yard, BARK = 0x6b4a32;
  k.bar([x, -0.3, z], [x + 0.15, h * 0.55, z], 0.17, BARK, 7).bar([x + 0.1, h * 0.4, z], [x + 0.9, h * 0.65, z + 0.2], 0.08, BARK, 6).bar([x + 0.1, h * 0.42, z], [x - 0.7, h * 0.66, z - 0.2], 0.08, BARK, 6);
  for (const [a, b, c, r, t] of [[0, 0.78, 0, 2.6, LEAF], [0.95, 0.7, 0.3, 1.9, 0x5c9a45], [-0.9, 0.69, -0.2, 2.0, 0x437a35], [0.1, 0.72, 0.85, 1.8, 0x5f9c48], [0.2, 0.95, -0.2, 1.7, 0x66a64e]] as const) {
    k.ball([r, r * 0.72, r], t, [x + a, h * b, z + c], undefined, 11);
  }
  post(p, x, z, 0.4, 4);
}

export function pot(k: Kit, x: number, z: number, bloom: number): void {
  k.drum(0.19, 0.34, 0xa7552f, [x, 0.13, z], 'y', 0.13, 10).ball([0.5, 0.5, 0.5], LEAF, [x, 0.5, z], undefined, 9).ball([0.24, 0.2, 0.24], bloom, [x + 0.08, 0.7, z + 0.06], undefined, 7);
}

/** The guard's box at the gate, with red and blue stripes. */
function sentry(p: StationPlan, x: number, z: number): void {
  const k = p.yard;
  k.box(1.15, 0.52, 1.15, STONE, [x, -0.14, z], undefined, FLAT).box(1.05, 2.1, 0.07, WHITE, [x, 1.15, z - 0.49], undefined, FLAT);
  for (const s of SIDES) {
    k.box(0.07, 2.1, 1.05, WHITE, [x + s * 0.49, 1.15, z], undefined, FLAT);
    for (let i = 0; i < 4; i++) k.box(0.08, 0.14, 1.06, i % 2 ? BLUE : RED, [x + s * 0.495, 0.45 + i * 0.32, z], undefined, FLAT);
  }
  k.box(1.4, 0.1, 1.4, BLUE, [x, 2.26, z]).box(1.0, 0.1, 1.0, BLUE, [x, 2.35, z]);
  p.solids.push({ pts: [[x - 0.53, z + 0.53], [x - 0.53, z - 0.53], [x + 0.53, z - 0.53], [x + 0.53, z + 0.53]], h: 2.3 });
}

/** Two floors, a stair tower with a clock, a wide porch, and a yard with a wall. */
function town(p: StationPlan, { name, short, look: c, plot }: StationSite): void {
  const k = p.house, [w, d] = plot, H = 7.2, bw = w - 3.4, bd = 8, bx = 0.4, bz = -d + 1.1 + bd / 2, front = bz + bd / 2;
  k.box(bw, H + DEEP, bd, c.wall, [bx, (H - DEEP) / 2, bz], undefined, FLAT).box(bw + 0.14, 0.9 + DEEP, bd + 0.14, c.band, [bx, (0.9 - DEEP) / 2, bz], undefined, FLAT);
  k.box(bw + 0.5, 0.28, bd + 0.5, c.trim, [bx, 3.6, bz], undefined, FLAT).box(bw + 0.36, 0.7, bd + 0.36, c.trim, [bx, H + 0.2, bz], undefined, FLAT).box(bw - 0.3, 0.2, bd - 0.3, STONE, [bx, H + 0.5, bz], undefined, FLAT);
  k.box(bw + 0.4, 0.14, bd + 0.4, BLUE, [bx, H - 0.02, bz], undefined, FLAT).box(bw + 0.4, 0.07, bd + 0.4, RED, [bx, H - 0.14, bz], undefined, FLAT);
  block(p, bx - bw / 2, bx + bw / 2, bz - bd / 2, front, H);
  // The tower on the corner.
  const tx = bx - bw / 2 + 1.7, tz = front - 0.9, TH = 10.4;
  k.box(3.6, TH + DEEP, 3.6, c.band, [tx, (TH - DEEP) / 2, tz], undefined, FLAT).box(4.0, 0.3, 4.0, c.trim, [tx, TH + 0.1, tz], undefined, FLAT).box(3.1, 0.5, 3.1, c.wall, [tx, TH + 0.45, tz], undefined, FLAT);
  k.box(1.2, 5.6, 0.08, c.trim, [tx - 0.95, 4.6, tz + 1.82], undefined, FLAT).box(0.9, 5.3, 0.06, 'pane', [tx - 0.95, 4.6, tz + 1.86], undefined, FLAT);
  for (let i = 0; i < 6; i++) k.box(0.95, 0.06, 0.05, c.trim, [tx - 0.95, 2.4 + i * 0.88, tz + 1.9], undefined, FLAT);
  k.drum(0.85, 0.1, c.trim, [tx, 9.0, tz + 1.83], 'z', undefined, 24).drum(0.72, 0.05, 0xfdfcf7, [tx, 9.0, tz + 1.88], 'z', undefined, 24);
  k.box(0.06, 0.5, 0.03, IRON, [tx + 0.1, 9.18, tz + 1.92], [0, 0, -0.5], FLAT).box(0.05, 0.36, 0.03, IRON, [tx - 0.14, 9.06, tz + 1.92], [0, 0, 1.1], FLAT);
  k.sign(0.86, 5.0, [tx + 0.75, 4.75, tz + 1.815], [0, 0, 0], c.band, upright('POLICE'));
  mast(k, tx, TH + 0.7, tz, 4.2);
  block(p, tx - 1.8, tx + 1.8, tz - 1.8, tz + 1.8, TH);
  // The porch, with four pillars and the name.
  const px = bx + 1.6, pw = 6.6;
  k.box(pw, 0.45, 3.0, c.trim, [px, 3.55, front + 1.4]).box(pw - 0.4, 0.3, 2.9, STONE, [px, 0.15, front + 1.35], undefined, FLAT).box(pw + 0.5, 0.15 + DEEP, 3.6, STONE, [px, (0.15 - DEEP) / 2, front + 1.5], undefined, FLAT);
  p.floors.push({ x0: px - pw / 2 + 0.2, x1: px + pw / 2 - 0.2, z0: front, z1: front + 2.8, y: 0.3 });
  for (const s of [-1, -0.36, 0.36, 1]) {
    const x = px + (s * (pw - 0.7)) / 2;
    k.box(0.42, 3.1, 0.42, WHITE, [x, 1.8, front + 2.55]).box(0.5, 0.7, 0.5, c.band, [x, 0.6, front + 2.55]);
    post(p, x, front + 2.55, 0.5, 3.4);
  }
  k.box(pw + 0.5, 1.2, 0.14, BLUE, [px, 4.3, front + 2.8]).sign(pw + 0.4, 1.12, [px, 4.3, front + 2.875], [0, 0, 0], BLUE, board(name));
  k.box(2.0, 2.4, 0.1, 0x5a3a26, [px, 1.5, front + 0.04], undefined, FLAT).box(1.7, 2.2, 0.06, 'pane', [px, 1.45, front + 0.08], undefined, FLAT);
  k.lamp('red', 0.35, 0.2, 0.2, [px + 0.3, 5.02, front + 2.75]).lamp('blue', 0.35, 0.2, 0.2, [px - 0.3, 5.02, front + 2.75]);
  // Upstairs a long balcony; windows with shades, and bars below.
  const from = tx + 2.6, to = bx + bw / 2 - 0.9, n = Math.max(3, Math.round((to - from) / 2.7)), mid = (from + to) / 2;
  for (let i = 0; i <= n; i++) {
    const x = from + 0.4 + ((to - from - 0.4) * i) / n;
    windowAt(k, x, 5.55, front, 1.25, 1.45, c.trim);
    if (Math.abs(x - px) > pw / 2 + 0.6) windowAt(k, x, 2.05, front, 1.25, 1.2, c.trim, { bars: true });
  }
  k.box(to - from + 1.6, 0.14, 1.2, c.trim, [mid, 3.8, front + 0.6], undefined, FLAT);
  for (const y of [4.1, 4.4, 4.7]) k.box(to - from + 1.5, 0.04, 0.04, IRON, [mid, y, front + 1.14], undefined, FLAT);
  for (let x = from - 0.7; x <= to + 0.75; x += k.fine ? 0.8 : 1.6) k.box(0.05, 0.95, 0.05, IRON, [x, 4.3, front + 1.14], undefined, FLAT);
  for (const s of SIDES) for (const y of [2.05, 5.55]) for (const q of [-1.9, 0.6]) windowAt(k, bx + (s * bw) / 2, y, bz + q, 1.2, 1.2, c.trim, { bars: y < 3, turn: s });
  for (const x of [1.6, 3.1]) tank(k, bx + bw / 2 - x, H + 0.55, bz - 1.8);
  // The yard.
  const gate = townGate({ plot });
  compound(p, plot, gate, c);
  sentry(p, gate[0] - gate[1] / 2 - 1.1, -1.35);
  flag(p, -w / 2 + 7.2, -2.6, 6.6);
  p.yard.sign(1.9, 0.5, [-w / 2 + 3.4, 0.46, -0.1], [0, 0, 0], BLUE, small(short));
  for (const x of [4.6, 5.6, 6.6]) pot(p.yard, -w / 2 + x, -1.1, 0xe24a5a);
  p.jeeps.push([w / 2 - 2.3, -4.6, 0]);
  p.foot = [px, front + 1.5];
}

/** The slopes of a tiled roof with four sides, in rows of tiles. */
function hip(k: Kit, cz: number, y: number, a: number, b: number, top: number, high: number): void {
  const ROWS = k.fine ? 9 : 5;
  const quad = (pos: number[], p: number[], q: number[], r: number[], s: number[]): void => {
    pos.push(...p, ...q, ...r, ...p, ...r, ...s);
  };
  const ring = (t: number, up: number): number[][] => {
    const w = (a * (1 - t) + top * t) / 2, d = (b * (1 - t) + 0.12 * t) / 2, h = y + high * t + up;
    return [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]];
  };
  for (let i = 0; i < ROWS; i++) {
    const low = ring(i / ROWS, 0), lip = ring(i / ROWS, 0.06), up = ring((i + 1) / ROWS, 0.05), pos: number[] = [];
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4;
      quad(pos, low[e], low[f], lip[f], lip[e]);
      quad(pos, lip[e], lip[f], up[f], up[e]);
    }
    if (i === 0) quad(pos, low[3], low[2], low[1], low[0]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    k.add(g, i % 2 ? 0xb5492c : 0xa84026, [0, 0, cz]);
  }
  k.box(top + 0.3, 0.16, 0.26, 0x8f3320, [0, y + high + 0.08, cz]);
}

/** One floor under red tiles, a deep veranda with round pillars, a tree and a garden bench. */
function bungalow(p: StationPlan, { name, short, look: c, plot }: StationSite): void {
  const k = p.house, [w, d] = plot, bw = w - 3, bd = Math.min(7.2, d - 6.6), bz = -d + 0.9 + bd / 2, front = bz + bd / 2, B = 0.55, H = 3.5, V = 2.4;
  k.box(bw + 0.5, B + DEEP, bd + V + 0.5, STONE, [0, (B - DEEP) / 2, bz + V / 2], undefined, FLAT).box(bw, H, bd, c.wall, [0, B + H / 2, bz], undefined, FLAT);
  k.box(bw + 0.08, 0.55, bd + 0.08, c.band, [0, B + 0.27, bz], undefined, FLAT).box(bw + 0.1, 0.18, bd + 0.1, c.trim, [0, B + H - 0.1, bz], undefined, FLAT);
  hip(k, bz, B + H, bw + 1.5, bd + 1.5, bw - bd + 1, 2.3);
  block(p, -bw / 2, bw / 2, bz - bd / 2, front, B + H);
  // The veranda: a lower sloping roof on white pillars. People walk up onto it, vehicles do not.
  const edge = front + V + 0.25, x1 = bw / 2 + 0.25;
  block(p, -x1, x1, bz - bd / 2 - 0.25, edge, B, true);
  p.floors.push({ x0: -x1, x1, z0: front, z1: edge, y: B }, { x0: -1.5, x1: 1.5, z0: edge, z1: edge + 0.85, y: 0.3 });
  k.add(new THREE.BoxGeometry(bw + 1.0, 0.12, V + 0.9), 0xb5492c, [0, B + 3.02, front + V / 2 + 0.12], [0.24, 0, 0]);
  for (let i = 0; i < 4; i++) k.box(bw + 1.02, 0.05, 0.1, 0x8f3320, [0, B + 3.32 - i * 0.2, front + 0.3 + i * 0.8], [0.24, 0, 0], FLAT);
  const vz = front + V - 0.25, cols = Math.round(bw / 2.6);
  for (let i = 0; i <= cols; i++) {
    const x = -bw / 2 + 0.25 + ((bw - 0.5) * i) / cols;
    if (Math.abs(x) < 0.7) continue;
    k.drum(0.15, 2.2, WHITE, [x, B + 1.35, vz], 'y', 0.18, 14).box(0.46, 0.24, 0.46, WHITE, [x, B + 0.12, vz]).box(0.42, 0.14, 0.42, WHITE, [x, B + 2.48, vz]);
    post(p, x, vz, 0.4, 3);
  }
  k.box(bw + 0.2, 0.2, 0.24, c.trim, [0, B + 2.62, vz], undefined, FLAT);
  for (let i = 0; i < 3; i++) k.box(2.6 + (2 - i) * 0.3, 0.18 + DEEP, 0.35, i % 2 ? 0x9c9487 : STONE, [0, 0.18 + i * 0.18 - (0.18 + DEEP) / 2, front + V + 1.0 - i * 0.33], undefined, FLAT);
  k.box(1.7, 2.35, 0.08, c.trim, [0, B + 1.17, front + 0.02], undefined, FLAT).box(1.4, 2.2, 0.06, 0x2e6b52, [0, B + 1.1, front + 0.06], undefined, FLAT).box(0.04, 2.2, 0.03, c.trim, [0, B + 1.1, front + 0.1], undefined, FLAT);
  for (const s of SIDES) {
    for (const q of [0.27, 0.41]) windowAt(k, s * bw * q, B + 1.65, front, 1.05, 1.3, c.trim, { bars: true, shade: false });
    windowAt(k, (s * bw) / 2, B + 1.75, bz, 1.2, 1.3, c.trim, { bars: true, turn: s });
  }
  const sw = Math.min(7.2, bw - 3), sz = front + V + 0.35;
  k.box(sw, 1.15, 0.16, BLUE, [0, B + 3.25, sz]).sign(sw - 0.06, 1.08, [0, B + 3.25, sz + 0.086], [0, 0, 0], BLUE, board(name));
  k.lamp('red', 0.3, 0.18, 0.18, [0.25, B + 3.93, sz]).lamp('blue', 0.3, 0.18, 0.18, [-0.25, B + 3.93, sz]);
  mast(k, bw / 2 - 1.6, B + H + 0.6, bz - 1.6, 5.2);
  compound(p, plot, [0, 4.2], c);
  flag(p, w / 2 - 2.0, -2.0, 6.2);
  tree(p, -w / 2 + 1.9, -2.1, 5.8);
  for (const x of [-2.9, 2.9]) pot(p.yard, x, front + V + 1.0, 0xf0a52e);
  const y = p.yard;
  y.box(1.8, 0.08, 0.45, 0x7a5032, [w / 2 - 4.5, 0.5, -1.4], undefined, FLAT);
  for (const x of [5.2, 3.8]) y.box(0.1, 0.46, 0.4, STONE, [w / 2 - x, 0.23, -1.4], undefined, FLAT);
  block(p, w / 2 - 5.4, w / 2 - 3.6, -1.65, -1.15, 0.55);
  y.sign(1.7, 0.45, [w / 2 - 3.6, 0.46, -0.1], [0, 0, 0], BLUE, small(short));
  p.foot = [0, front + V + 1];
}

/** For tight lanes: narrow, two floors on pillars with parking under them, and a cabin on the roof. */
function lane(p: StationPlan, { name, short, look: c, plot, kind }: StationSite): void {
  const k = p.house, [w, d] = plot, bw = w - 1.0, bd = d - 4.6, bz = -d + 0.5 + bd / 2, front = bz + bd / 2, back = bz - bd / 2, G = 3.2, F = 3.3, H = G + F * 2, right = bw / 2;
  // Below: the office on one side, open for the vehicles on the other.
  const ox = -right + 2.6;
  k.box(5.2, G + DEEP, bd - 0.4, c.wall, [ox, (G - DEEP) / 2, bz - 0.2], undefined, FLAT).box(5.26, 0.7 + DEEP, bd - 0.34, c.band, [ox, (0.7 - DEEP) / 2, bz - 0.2], undefined, FLAT);
  k.box(bw - 5.2, G + DEEP, 0.2, c.trim, [right - (bw - 5.2) / 2, (G - DEEP) / 2, back + 0.1], undefined, FLAT);
  block(p, ox - 2.6, ox + 2.6, back, front - 0.4, G);
  p.solids.push({ pts: [[ox + 2.6, back + 0.1], [right, back + 0.1]], h: G });
  for (const z of [front - 0.3, bz - 0.6]) {
    const x = right - 0.25;
    k.box(0.42, G + DEEP, 0.42, WHITE, [x, (G - DEEP) / 2, z], undefined, FLAT).box(0.46, 0.9, 0.46, 0xf2b920, [x, 0.5, z], undefined, FLAT).box(0.47, 0.25, 0.47, IRON, [x, 0.5, z], undefined, FLAT);
    post(p, x, z, 0.46, G);
  }
  // Two floors that reach out over the front.
  const f = front + 0.9;
  k.box(bw, F * 2, bd + 0.9, c.wall, [0, G + F, bz + 0.45], undefined, FLAT);
  for (const y of [G + 0.1, G + F, H]) k.box(bw + 0.24, 0.24, bd + 1.14, y === H ? c.trim : c.band, [0, y, bz + 0.45], undefined, FLAT);
  k.box(bw + 0.1, 0.75, 0.14, c.wall, [0, H + 0.45, f - 0.07], undefined, FLAT);
  for (const s of SIDES) k.box(0.14, 0.75, bd + 0.9, c.wall, [s * (right - 0.02), H + 0.45, bz + 0.45], undefined, FLAT);
  // A glass stair corner, and long windows with fins.
  const gx = -right + 1.25;
  k.box(2.1, F * 2 - 0.3, 0.12, c.trim, [gx, G + F + 0.05, f + 0.03], undefined, FLAT).box(1.85, F * 2 - 0.55, 0.08, 'pane', [gx, G + F + 0.05, f + 0.08], undefined, FLAT);
  for (let i = 1; i < 6; i++) k.box(1.9, 0.07, 0.06, c.trim, [gx, G + 0.25 + i * 1.02, f + 0.13], undefined, FLAT);
  k.box(0.07, F * 2 - 0.55, 0.06, c.trim, [gx, G + F, f + 0.13], undefined, FLAT);
  const ww = bw - 3.3, wx = gx + 1.4 + ww / 2;
  for (const y of [G + F / 2 + 0.12, G + F * 1.5 + 0.12]) {
    k.box(ww, 1.5, 0.1, c.trim, [wx, y, f + 0.02], undefined, FLAT).box(ww - 0.2, 1.3, 0.06, 'pane', [wx, y, f + 0.06], undefined, FLAT).box(ww + 0.2, 0.1, 0.6, c.trim, [wx, y + 0.85, f + 0.3], undefined, FLAT);
    for (let i = 0; i <= 6; i++) k.box(0.08, 1.5, 0.3, i % 2 ? c.band : WHITE, [wx - ww / 2 + (ww * i) / 6, y, f + 0.18], undefined, FLAT);
  }
  for (const s of SIDES) for (const y of [G + F / 2 + 0.1, G + F * 1.5 + 0.1]) for (const q of [-0.28, 0.12]) windowAt(k, s * right, y, bz + q * bd, 1.3, 1.2, c.trim, { turn: s });
  // The door, the name over it, and a tall sign on the edge that is seen along the lane.
  k.box(1.7, 2.3, 0.1, c.trim, [ox - 0.6, 1.2, front - 0.38], undefined, FLAT).box(1.4, 2.15, 0.08, 'pane', [ox - 0.6, 1.12, front - 0.33], undefined, FLAT).box(2.6, 0.16 + DEEP, 1.5, STONE, [ox - 0.6, 0.18 - (0.16 + DEEP) / 2, front + 0.1], undefined, FLAT);
  windowAt(k, ox + 1.5, 1.75, front - 0.4, 1.3, 1.1, c.trim, { bars: true, shade: false });
  k.box(bw - 0.1, 0.95, 0.2, BLUE, [0, G + 0.02, f + 0.16]).sign(bw - 0.2, 0.86, [0, G + 0.02, f + 0.266], [0, 0, 0], BLUE, board(name));
  k.box(0.22, 4.4, 1.0, BLUE, [right + 0.13, G + F + 0.35, f + 0.55]);
  k.signs(0.8, 4.2, 0.115, G + F + 0.35, f + 0.55, BLUE, upright('POLICE'), 0, right + 0.13);
  k.lamp('red', 0.2, 0.2, 0.3, [right + 0.13, G + F + 2.68, f + 0.75]).lamp('blue', 0.2, 0.2, 0.3, [right + 0.13, G + F + 2.68, f + 0.35]);
  if (kind === 'traffic') lookout(k, H, f, right, c);
  else {
    const rx = -right + 1.9, rz = back + 2.2;
    k.box(3.2, 2.3, 3.2, c.wall, [rx, H + 1.2, rz], undefined, FLAT).box(3.6, 0.18, 3.6, c.band, [rx, H + 2.4, rz], undefined, FLAT);
    mast(k, rx, H + 2.5, rz, 3.6);
    tank(k, right - 1.4, H + 0.1, back + 1.7);
  }
  if (kind === 'women') {
    // Flowers over the edge, a shade on the terrace, and a help number.
    for (let i = 0; i < 9; i++) k.ball([1.0, 0.5, 0.5], LEAF, [-right + 0.6 + (i * (bw - 1.2)) / 8, H + 0.85, f - 0.05], undefined, 8).ball([0.4, 0.3, 0.3], i % 2 ? 0xe2558c : 0xf39ab8, [-right + 0.75 + (i * (bw - 1.4)) / 8, H + 0.98, f + 0.12], undefined, 7);
    for (const s of SIDES) for (const z of [f - 1.0, f - 3.6]) k.bar([1.8 + s * 2.2, H, z], [1.8 + s * 2.2, H + 2.3, z], 0.05, IRON, 6);
    k.box(5.0, 0.1, 3.2, c.band, [1.8, H + 2.35, f - 2.3]);
    k.sign(2.3, 0.55, [right - 2.4, 2.2, back + 0.215], [0, 0, 0], 0xb03a72, text('HELP 24 HOURS', '#ffffff', { back: '#b03a72', fill: 0.62 }));
  }
  for (const s of SIDES) pot(p.yard, s * (w / 2 - 0.5), -0.6, kind === 'women' ? 0xe2558c : 0xf0a52e);
  k.sign(1.3, 0.38, [ox + 1.5, 0.95, front - 0.39], [0, 0, 0], BLUE, small(short));
  p.bikes.push([right - 1.6, front - 1.8, 0], [right - 3.2, front - 1.8, 0]);
  p.foot = [ox - 0.6, front + 0.5];
}

/** On the traffic station's roof: a round glass cabin that watches the crossing, and a signal. */
function lookout(k: Kit, H: number, f: number, right: number, c: StationLook): void {
  const x = -1.4, z = f - 2.4, sx = right - 0.9;
  k.drum(1.75, 0.9, 0xf2b920, [x, H + 0.55, z], 'y', undefined, 20).drum(1.78, 0.22, IRON, [x, H + 0.55, z], 'y', undefined, 20).drum(1.72, 1.35, 'pane', [x, H + 1.67, z], 'y', 1.62, 20);
  k.drum(2.15, 0.2, WHITE, [x, H + 2.45, z], 'y', 1.95, 20).drum(1.2, 0.3, c.band, [x, H + 2.68, z], 'y', 2.0, 20);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, s = Math.sin(a), n = Math.cos(a);
    k.bar([x + s * 1.66, H + 1.0, z + n * 1.66], [x + s * 1.76, H + 2.36, z + n * 1.76], 0.045, WHITE, 5);
  }
  mast(k, x, H + 2.8, z, 2.6);
  k.bar([sx, H + 0.2, f - 0.7], [sx, H + 2.9, f - 0.7], 0.06, IRON).box(0.5, 1.4, 0.35, 0x1b1d22, [sx, H + 2.5, f - 0.6]);
  k.round('red', 0.16, 0.05, [sx, H + 2.95, f - 0.41]).round('amber', 0.16, 0.05, [sx, H + 2.5, f - 0.41]).drum(0.16, 0.05, 0x2faf5a, [sx, H + 2.05, f - 0.41], 'z');
  const n = 12, bw = right * 2;
  for (let i = 0; i < n; i++) k.box(bw / n, 0.24, 0.04, i % 2 ? 0x1b1d22 : 0xf2b920, [-right + (bw / n) * (i + 0.5), H + 0.72, f + 0.02], undefined, FLAT);
}

/** What stands on this plot. `sheet` collects the writing of all of them. */
export function stationPlan(site: StationSite, sheet: Sheet, fine: boolean): StationPlan {
  const kit = (): Kit => new Kit(sheet, fine, 72, true);
  const p: StationPlan = { house: kit(), yard: kit(), solids: [], floors: [], jeeps: [], bikes: [], foot: [0, 0] };
  ({ town, bungalow, lane })[site.style](p, site);
  for (const [x, z] of p.jeeps) block(p, x - 1, x + 1, z - 2, z + 2, 1.9);
  for (const [x, z] of p.bikes) block(p, x - 0.4, x + 0.4, z - 1, z + 1, 1.2);
  return p;
}
