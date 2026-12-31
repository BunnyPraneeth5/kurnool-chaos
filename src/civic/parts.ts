import type { Draw, Tint } from '../police/kit';
import { text } from '../police/kit';
import { block, post, windowAt } from '../police/stations';
import type { CivicPlan } from './plans';

// Pieces the public buildings share. Plot axes: x to the left as the building looks at the road,
// z 0 at the front edge and going back along -z, y up. `house` stands level (its floor is y 0),
// `yard` follows the ground.

export const WHITE = 0xf4f1ea, CREAM = 0xf0e2c0, STONE = 0x8d857a, IRON = 0x3c4149, RED = 0xc62f2c, LEAF = 0x4f8a3c;
export const SIDES = [1, -1] as const;

/** A closed part of the building from `y0` to `y1` (0 goes down into the ground), solid unless it is an upper floor. */
export function hull(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, tint: Tint): void {
  const lo = y0 <= 0 ? Math.min(y0, p.deep) : y0;
  p.house.box(x1 - x0, y1 - lo, z1 - z0, tint, [(x0 + x1) / 2, (y1 + lo) / 2, (z0 + z1) / 2], undefined, 0);
  if (y0 <= 0) block(p, x0, x1, z0, z1, y1 + p.rise);
}

/** A thin flat piece: a floor edge, a cornice, a sunshade. Nobody bumps into it. */
export function slab(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, y: number, thick: number, tint: Tint): void {
  p.house.box(x1 - x0, thick, z1 - z0, tint, [(x0 + x1) / 2, y + thick / 2, (z0 + z1) / 2], undefined, 0);
}

/** A row of windows along a wall that looks to the front (`turn` 0), or to the left or right side (1, -1): `n` of them between `from` and `to`. */
export function windows(p: CivicPlan, from: number, to: number, n: number, wall: number, y: number, w: number, h: number, trim: number, o: { turn?: 0 | 1 | -1; bars?: boolean; shade?: boolean } = {}): void {
  for (let i = 0; i < n; i++) {
    const at = from + ((i + 0.5) * (to - from)) / n;
    windowAt(p.house, o.turn ? wall : at, y + h / 2, o.turn ? at : wall, w, h, trim, { bars: false, ...o });
  }
}

/** Steps from the ground up to the floor in front of a door at `z` (its wall), `w` wide. Draws at least one. */
export function steps(p: CivicPlan, x: number, z: number, w: number, tint = STONE): void {
  const high = Math.max(p.rise, 0.16), n = Math.max(1, Math.ceil(high / 0.18));
  for (let i = 0; i < n; i++) {
    const deep = 1.2 + i * 0.34, top = -(i * high) / n;
    p.house.box(w + i * 0.3, top - p.deep, deep, tint, [x, (top + p.deep) / 2, z + deep / 2], undefined, 0);
  }
  p.solids.push({ pts: [[x - w / 2, z], [x - w / 2, z + 1.2], [x + w / 2, z + 1.2], [x + w / 2, z]], h: 0.4, step: true });
}

/** A cross that glows, `size` high, flat against a wall that looks to the front. */
export function cross(p: CivicPlan, x: number, y: number, z: number, size: number, tint: Tint = 'red', back?: Tint): void {
  const k = p.house, t = size * 0.3;
  if (back !== undefined) k.drum(size * 0.72, 0.1, back, [x, y, z], 'z', undefined, 22);
  k.box(t, size, 0.12, tint, [x, y, z + 0.1], undefined, 0).box(size, t, 0.12, tint, [x, y, z + 0.1], undefined, 0);
}

/** The city's flag (made up: gold and blue) on a pole with a stepped foot. */
export function cityFlag(p: CivicPlan, x: number, z: number, h: number): void {
  const k = p.yard;
  k.box(1.6, 0.7, 1.6, WHITE, [x, -0.1, z], undefined, 0).box(1, 0.3, 1, CREAM, [x, 0.4, z], undefined, 0).bar([x, 0.4, z], [x, h, z], 0.05, 0xe5e6e8, 8).ball([0.18, 0.18, 0.18], 0xd9ac3c, [x, h + 0.06, z], undefined, 8);
  for (let i = 0; i < 6; i++) {
    const wave = Math.sin(i * 1.1) * 0.12, turn = -Math.cos(i * 1.1) * 0.3;
    for (const [j, c] of [0xf2b632, 0xf7f3e6, 0x1f4694].entries()) k.box(0.36, 0.42, 0.02, c, [x + 0.22 + i * 0.34, h - 0.35 - j * 0.42, z + wave], [0, turn, 0], 0);
  }
  post(p, x, z, 1.6, 6);
}

/** Words for a board: `ink` on `back`, both as CSS colours. */
export const board = (name: string | string[], ink = '#ffffff', back = '#1b3f8f', edge?: string): Draw => text(Array.isArray(name) ? name.map((s) => s.toUpperCase()) : name.toUpperCase(), ink, { back, edge, round: 0.08, fill: 0.66 });
