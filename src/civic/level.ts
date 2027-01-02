import { groundY } from '../map/terrain';
import { fromPlot } from '../police/sites';
import type { V } from '../police/kit';
import type { CivicPlan } from './plans';
import type { CivicSite } from './sites';
import type { VehicleType } from '../vehicles/params';

// How high a building stands on its sloping plot, and parts of one that stand somewhere else.

/** The house stands level: at the ground in front, or a little under the highest ground on its piece of the plot. */
const BURIED_M = 0.7;

/** The floor's height for a house on this piece of the plot, how high that is over the ground at `foot`, and how far its walls go down. */
export function level(s: CivicSite, x0: number, x1: number, z0: number, z1: number, foot: readonly [number, number]): { y: number; rise: number; deep: number } {
  const w = x1 - x0, d = z1 - z0, g: number[] = [];
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 6; j++) g.push(groundY(...fromPlot(s, x0 + (w * i) / 8, z1 - (d * j) / 6)));
  const front = groundY(...fromPlot(s, ...foot)), y = Math.max(front, Math.max(...g) - BURIED_M);
  return { y, rise: y - front, deep: Math.min(...g) - y - 0.6 };
}

/** A real vehicle stands here: one you can take (civic/vehicles.ts). */
export function park(p: CivicPlan, type: VehicleType, x: number, z: number, turn = 0): void {
  (p.take ??= []).push({ type, x, z, turn });
}

/** Makes a part of the plan `dx`, `dz` away from where its numbers say; its house `up` m higher. */
export function moved(p: CivicPlan, dx: number, dz: number, make: () => void, up = 0): void {
  const from = [p.solids.length, p.marks.length, p.people.length, p.take?.length ?? 0], old: [V, V] = [p.house.shift, p.yard.shift];
  p.house.shift = [old[0][0] + dx, old[0][1] + up, old[0][2] + dz];
  p.yard.shift = [old[1][0] + dx, old[1][1], old[1][2] + dz];
  make();
  [p.house.shift, p.yard.shift] = old;
  for (const s of p.solids.slice(from[0])) s.pts = s.pts.map(([x, z]) => [x + dx, z + dz]);
  for (const m of p.marks.slice(from[1])) { m.x += dx; m.z += dz; if (!m.yard) m.y += up; }
  for (const q of [...p.people.slice(from[2]), ...(p.take ?? []).slice(from[3])]) { q.x += dx; q.z += dz; }
}

/** A house of its own on the plot (x0..x1, z0..z1), at the height of the ground there; its door is in the middle of its front. */
export function apart(p: CivicPlan, s: CivicSite, x0: number, x1: number, z0: number, z1: number, make: () => void): void {
  const main = groundY(...fromPlot(s, 0, -s.plot[1] * 0.25)) + p.rise, was = { rise: p.rise, deep: p.deep }, own = level(s, x0, x1, z0, z1, [(x0 + x1) / 2, z1 + 0.6]);
  p.rise = own.rise;
  p.deep = own.deep;
  moved(p, 0, 0, make, own.y - main);
  Object.assign(p, was);
}
