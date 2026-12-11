import { makeRng } from '../util/rng';

// Cows on Bellary Road (F.10 event, design section 8). A small herd wanders slowly up and down
// the stretch from the map (FC.4 cowStretch) and across the road. Where each cow is comes from
// the event's seed and the time since it started, so every screen agrees without messages.
// Pure; tested.

export const COW_COUNT = 8;
/** How far a cow wanders to either side of the road's centre line. */
const SIDE_M = 5;
/** Cows stay this far from the ends of the stretch. */
const END_M = 25;

export interface CowPose {
  x: number;
  z: number;
  /** heading, forward = (sin a, cos a) */
  a: number;
  /** walk cycle phase in radians */
  phase: number;
}

interface Herd {
  pts: [number, number][];
  at: number[];
  len: number;
  cows: { s0: number; v: number; ph: number; w: number }[];
}

let cache: { key: string; herd: Herd } | null = null;

function herd(stretch: readonly [number, number][], seed: number): Herd {
  const key = `${seed}:${stretch.length}:${stretch[0]?.[0]}`;
  if (cache?.key === key) return cache.herd;
  const pts = stretch.map(([x, z]) => [x, z] as [number, number]);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = at[at.length - 1] ?? 0;
  const rand = makeRng(seed);
  const cows = Array.from({ length: COW_COUNT }, () => ({
    s0: END_M + rand() * Math.max(0, len - END_M * 2),
    v: (rand() < 0.5 ? -1 : 1) * (0.25 + rand() * 0.35), // m/s along the road
    ph: rand() * Math.PI * 2,
    w: 0.06 + rand() * 0.1, // rad/s across the road
  }));
  const h = { pts, at, len, cows };
  cache = { key, herd: h };
  return h;
}

/** A point on the stretch `s` metres from its start, and the road direction there. */
function along(h: Herd, s: number): { x: number; z: number; dx: number; dz: number } {
  let i = 1;
  while (i < h.pts.length - 1 && h.at[i] < s) i++;
  const [x0, z0] = h.pts[i - 1];
  const [x1, z1] = h.pts[i];
  const seg = h.at[i] - h.at[i - 1] || 1;
  const t = Math.max(0, Math.min(1, (s - h.at[i - 1]) / seg));
  return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, dx: (x1 - x0) / seg, dz: (z1 - z0) / seg };
}

/** Bounce between the ends: distance travelled `d` folded into [lo, hi]. */
function fold(d: number, lo: number, hi: number): number {
  const span = hi - lo;
  if (span <= 0) return lo;
  const m = ((d - lo) % (span * 2) + span * 2) % (span * 2);
  return lo + (m <= span ? m : span * 2 - m);
}

function where(h: Herd, c: Herd['cows'][number], t: number): { x: number; z: number } {
  const s = fold(c.s0 + c.v * t, END_M, Math.max(END_M, h.len - END_M));
  const p = along(h, s);
  const side = Math.sin(c.ph + c.w * t) * SIDE_M;
  // Normal to the road (right of the travel direction).
  return { x: p.x + p.dz * side, z: p.z - p.dx * side };
}

/** Every cow of the herd at `t` seconds after the event started. */
export function cowPoses(stretch: readonly [number, number][], seed: number, t: number): CowPose[] {
  if (stretch.length < 2) return [];
  const h = herd(stretch, seed);
  return h.cows.map((c) => {
    const p = where(h, c, t);
    const q = where(h, c, t + 0.5);
    const dx = q.x - p.x, dz = q.z - p.z;
    const sp = Math.hypot(dx, dz) * 2; // m/s
    return { x: p.x, z: p.z, a: Math.atan2(dx, dz), phase: (c.s0 + t * Math.max(0.3, sp) * 2.2) % (Math.PI * 2) };
  });
}

/** The two ends of the stretch (where the run through the herd starts and finishes). */
export function stretchEnds(stretch: readonly [number, number][]): [{ x: number; z: number }, { x: number; z: number }] | null {
  if (stretch.length < 2) return null;
  const [a, b] = [stretch[0], stretch[stretch.length - 1]];
  return [{ x: a[0], z: a[1] }, { x: b[0], z: b[1] }];
}
