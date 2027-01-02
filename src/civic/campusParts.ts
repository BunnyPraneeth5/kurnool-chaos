import * as THREE from 'three';
import type { Look as Person } from '../people/figure';
import type { Kit, V } from '../police/kit';
import { block, post } from '../police/stations';
import { bed, bench, many, type Box } from './hospitalParts';
import { oldTree, palm, Rig, WATER } from './officeParts';
import { board, SIDES } from './parts';
import type { CivicPlan } from './plans';
import { lay, round } from './schoolParts';
import type { Mark, Patch } from './wear';

// Pieces that stand all over the hospital campus (Hospital Side): kerb stones, gardens with a pond,
// tea stalls, autos that only stand there, weeds and wires. All of them follow the ground.

export const TAR = 0x6b6663, GRASS = 0x87994f, SAND = 0xc4b48f;
const CLOTH = 0x5c4436, WOOD = 0x8a5a36;

/** A stain, a crack or a poster; `yard` ones follow the ground. */
export const put = (p: CivicPlan, kind: Mark, x: number, y: number, z: number, w: number, h: number, more: Partial<Patch> = {}): void => { p.marks.push({ kind, x, y, z, w, h, ...more }); };

/** Yellow and black kerb stones round a lawn, faded by the sun. */
export function kerbs(p: CivicPlan, x0: number, x1: number, z0: number, z1: number): void {
  const long = p.yard.fine ? 1.25 : 2.5, rows: Record<string, Box[]>[] = [{ x: [], z: [] }, { x: [], z: [] }];
  const run = (a: number, b: number, add: (from: number, to: number, i: number) => void): void => { const n = Math.round((b - a) / long); for (let i = 0; i < n; i++) add(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n - 0.05, i % 2); };
  for (const z of [z0, z1]) run(x0, x1, (a, b, i) => rows[i].x.push([a, b, -0.2, 0.26, z - 0.1, z + 0.1]));
  for (const x of [x0, x1]) run(z0, z1, (a, b, i) => rows[i].z.push([x - 0.1, x + 0.1, -0.2, 0.26, a, b]));
  rows.forEach((r, i) => { const tint = i ? 0x55524e : 0xd0b258; many(p.yard, tint, r.x, 'fkt'); many(p.yard, tint, r.z, 'lrt'); });
}

export function lawn(p: CivicPlan, x0: number, x1: number, z0: number, z1: number): void {
  lay(p, x0, x1, z0, z1, GRASS, 0.13);
  kerbs(p, x0, x1, z0, z1);
}

/** A garden people sit in: four lawns, paths that meet at a round pond, old trees, benches and flowers. */
export function garden(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, turn = 0): void {
  const y = p.yard, x = (x0 + x1) / 2, z = (z0 + z1) / 2, way = 1.3, R = 3.1, blooms = [0xe2558c, 0xf2b632, 0xd8433c, 0xf4f1ea];
  lay(p, x0, x1, z0, z1, SAND, 0.07);
  for (const a of SIDES) for (const b of SIDES) {
    const [lx0, lx1] = a > 0 ? [x + way, x1] : [x0, x - way], [lz0, lz1] = b > 0 ? [z + way, z1] : [z0, z - way], i = (a > 0 ? 1 : 0) + (b > 0 ? 2 : 0);
    lay(p, lx0, lx1, lz0, lz1, GRASS, 0.12);
    const tx = x + a * (x1 - x0) * 0.3, tz = z + b * (z1 - z0) * 0.29;
    if ((i + turn) % 4 === 3) palm(p, tx, tz, 8, i);
    else oldTree(p, tx, tz, 7.6 + ((i + turn) % 3) * 0.9, 3 + ((i + turn) % 3) * 0.35, 8);
    bed(p, x + a * ((x1 - x0) * 0.5 - 3.6) - 2.2, x + a * ((x1 - x0) * 0.5 - 3.6) + 2.2, z + b * ((z1 - z0) * 0.5 - 1.5) - 0.6, z + b * ((z1 - z0) * 0.5 - 1.5) + 0.6, 0.6, blooms[i], 0x5c8438);
    bench(p, x + a * 5.6, z + b * (way + 0.75), 0);
  }
  kerbs(p, x0, x1, z0, z1);
  round(p, x, z, R + 1.5, SAND, 0.14);
  y.drum(R, 0.9, 0xd9ccb0, [x, 0.1, z], 'y', undefined, 24).drum(R - 0.3, 0.1, WATER, [x, 0.52, z], 'y', undefined, 22).drum(0.36, 1.7, 0xd9ccb0, [x, 0.9, z], 'y', 0.5, 10).drum(1.15, 0.28, 0xd9ccb0, [x, 1.5, z], 'y', 0.45, 16).drum(0.98, 0.06, WATER, [x, 1.66, z], 'y', undefined, 14);
  p.solids.push({ pts: Array.from({ length: 9 }, (_, i): [number, number] => [x + Math.sin((i * Math.PI) / 4) * R, z + Math.cos((i * Math.PI) / 4) * R]), h: 0.9 });
}

/** A tea or tiffin stall looking at the road, with its stove, jars and a bench. Its keeper and two guests stand there. */
export function stall(p: CivicPlan, x: number, z: number, name: string, roof: number, who: readonly Person[]): void {
  const y = p.yard, w = 3.2, high: Box[] = [], low: Box[] = [];
  y.box(w, 0.95, 0.95, 0x5c7f9a, [x, 0.5, z], undefined, 0).box(w + 0.16, 0.08, 1.1, 0xc9ced4, [x, 1, z], undefined, 0);
  for (const s of SIDES) y.bar([x + s * (w / 2), 0, z + 0.45], [x + s * (w / 2), 2.3, z + 0.45], 0.035, CLOTH, 5).bar([x + s * (w / 2), 0, z - 1.5], [x + s * (w / 2), 2.65, z - 1.5], 0.035, CLOTH, 5);
  for (let i = 0; i < 8; i++) y.box((w + 0.7) / 8, 0.05, 2.9, i % 2 ? roof : 0xf2efe4, [x - (w + 0.7) / 2 + ((i + 0.5) * (w + 0.7)) / 8, 2.5, z - 0.35], [0.14, 0, 0], 0);
  y.sign(w, 0.5, [x, 2.02, z + 0.5], [0, 0, 0], 0xb3202a, board(name, '#ffe9a8', '#b3202a'));
  y.box(0.5, 0.18, 0.5, 0x33363b, [x - 1.1, 1.13, z], undefined, 0).drum(0.2, 0.3, 0xc8ccd2, [x - 1.1, 1.38, z], 'y', 0.24, 12).bar([x - 0.9, 1.35, z + 0.05], [x - 0.68, 1.52, z + 0.1], 0.035, 0xc8ccd2, 5).drum(0.2, 0.22, 0xb9bfc6, [x - 0.4, 1.16, z - 0.15], 'y', undefined, 12);
  for (let i = 0; i < 4; i++) y.drum(0.1, 0.26, [0xd9a441, 0xc2773a, 0xe3c27a, 0xb5582f][i], [x + 0.35 + i * 0.28, 1.17, z - 0.2], 'y', undefined, 8);
  for (let i = 0; i < 6; i++) high.push([x + 0.27 + i * 0.13, x + 0.33 + i * 0.13, 1.04, 1.13, z + 0.25, z + 0.31]);
  for (const s of SIDES) low.push([x + 0.1 + s * 0.7 - 0.04, x + 0.1 + s * 0.7 + 0.04, -0.1, 0.43, z + 1.55, z + 1.85]);
  many(y, 0xb06a34, high, 'flrt');
  many(y, WOOD, [[x - 0.75, x + 0.95, 0.43, 0.5, z + 1.53, z + 1.87]], 'fkt');
  many(y, WOOD, low, 'fklr');
  block(p, x - w / 2, x + w / 2, z - 0.5, z + 0.5, 1.1);
  who.forEach((look, i) => p.people.push({ look, x: x + [-0.3, -1.3, 1.4][i], z: z + [-1, 1.2, 1.3][i], turn: [0, 2.8, 3.5][i] }));
}

/** An auto that only stands there; `q`: quarter turns, 0 looks at the road. */
export function auto(p: CivicPlan, x: number, z: number, q: 0 | 1 | 2 | 3, tint = 0xf2c230): void {
  const r = new Rig(p, x, z, q);
  r.cut([[-1.25, 0.36], [0.75, 0.36], [1.3, 0.55], [1.22, 1.05], [0.98, 1.2], [0.6, 0.62], [0.15, 0.62], [0.1, 1.05], [-1.25, 1.05]], 1.24, tint);
  r.cut([[-1.32, 1.03], [-0.55, 1.03], [-0.55, 1.62], [0.72, 1.66], [0.86, 1.72], [0.7, 1.84], [-1.1, 1.84], [-1.32, 1.6]], 1.28, 0x23262b).cut([[0.94, 1.18], [1.0, 1.18], [0.82, 1.7], [0.76, 1.7]], 1.1, 0x5d7480);
  r.box(1.1, 0.5, 0.14, 0x4a2f28, [0, 1.1, -0.5]).box(0.2, 0.16, 0.06, 'head', [0, 0.86, 1.28]).box(0.9, 0.05, 0.05, 0x23262b, [0, 1.2, 0.86]);
  r.wheels([-0.85], 0.56, 0.24, 0.14).drum(0.24, 0.14, 0x1f2024, [0, 0.24, 1.0], 'x', 0.24, 12);
  r.solid(0.65, -1.35, 1.35, 1.7);
}

/** A tuft of weeds at the foot of a wall (on the yard) or on a roof's edge (on the house). */
export function weed(k: Kit, x: number, at: number, z: number, s: number): void {
  for (let i = 0; i < 3; i++) k.add(new THREE.ConeGeometry(0.1 * s, 0.75 * s, 3).translate(0, 0.35 * s, 0).rotateZ((i - 1) * 0.42).rotateY(i * 1.9), i % 2 ? 0x6f8a3a : 0x59782f, [x + (i - 1) * 0.09, at, z]);
}

/** A cable somebody hung up years ago. */
export function wire(k: Kit, a: V, b: V, sag: number, n = 6): void {
  let last = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, q: V = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    k.bar(last, q, 0.02, 0x1d1d20, 4);
    last = q;
  }
}

/** A board on two posts, white on blue like all signs of the hospital. */
export function signPost(p: CivicPlan, x: number, z: number, w: number, name: string | string[], high = 2.5, h = 0.8): void {
  p.yard.box(w, h, 0.1, 0x1f3f9a, [x, high, z], undefined, 0).sign(w - 0.1, h - 0.08, [x, high, z + 0.06], [0, 0, 0], 0x1f3f9a, board(name, '#ffffff', '#1f3f9a'));
  for (const q of SIDES) { p.yard.bar([x + q * (w / 2 - 0.3), -0.2, z - 0.05], [x + q * (w / 2 - 0.3), high + h / 2, z - 0.05], 0.05, 0x6b5a48, 6); post(p, x + q * (w / 2 - 0.3), z - 0.05, 0.2, 2.9); }
}
