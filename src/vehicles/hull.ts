import { VEHICLES, type VehicleType } from './params';

// A vehicle's outline for collisions. Traffic looks ahead with circles along the body (`overlap`,
// see params.ts); real crashes and people use the body's own rectangle (`crash`, `hullDistance`),
// because between and beside the circles a nose went up to 0.9 m into a door.

/** Anything a vehicle bounces off: parked vehicles, traffic, cops, friends' vehicles. */
export interface Bumper {
  x: number;
  z: number;
  /** heading, forward = (sin a, cos a) */
  a: number;
  type: VehicleType;
  /** m/s forwards, where known (people look at it before they cross, F.1) */
  speed?: number;
  /** A friend's vehicle: the driver's player id (you can ride along). */
  id?: string;
  /** Local traffic and cops give way when hit; without this the vehicle does not move. */
  shove?(dx: number, dz: number): void;
  /** Knocked away by something much heavier (F.7), at this velocity in m/s. */
  fling?(vx: number, vz: number): void;
}

/** The smallest move of `a` that takes it clear of `b` (deepest pair of circles), or null if apart. */
export function overlap(a: Bumper, b: Bumper): { x: number; z: number } | null {
  const ta = VEHICLES[a.type];
  const tb = VEHICLES[b.type];
  // Quick reject for far apart vehicles.
  const reach = (ta.len + tb.len) / 2 + 2;
  if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach) return null;
  const asx = Math.sin(a.a), acz = Math.cos(a.a);
  const bsx = Math.sin(b.a), bcz = Math.cos(b.a);
  const touch = ta.radius + tb.radius;
  let best: { x: number; z: number } | null = null;
  let deepest = 0;
  for (const i of ta.circles) {
    for (const j of tb.circles) {
      const dx = a.x + asx * i - (b.x + bsx * j);
      const dz = a.z + acz * i - (b.z + bcz * j);
      const d = Math.hypot(dx, dz);
      const pen = touch - d;
      if (pen <= deepest || d < 1e-3) continue;
      deepest = pen;
      best = { x: (dx / d) * pen, z: (dz / d) * pen };
    }
  }
  return best;
}

/** Like `overlap`, but for the two bodies as they are drawn: rectangles (separating axes). */
export function crash(a: Bumper, b: Bumper): { x: number; z: number } | null {
  const ta = VEHICLES[a.type], tb = VEHICLES[b.type];
  const dx = a.x - b.x, dz = a.z - b.z;
  const reach = (ta.len + tb.len) / 2 + 2;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return null;
  const as = Math.sin(a.a), ac = Math.cos(a.a), bs = Math.sin(b.a), bc = Math.cos(b.a);
  let least = Infinity, ox = 0, oz = 0;
  for (let k = 0; k < 4; k++) {
    // The four ways the sides face: along and across each body.
    const x = k === 0 ? as : k === 1 ? ac : k === 2 ? bs : bc, z = k === 0 ? ac : k === 1 ? -as : k === 2 ? bc : -bs;
    const half = (Math.abs(as * x + ac * z) * ta.len + Math.abs(ac * x - as * z) * ta.w + Math.abs(bs * x + bc * z) * tb.len + Math.abs(bc * x - bs * z) * tb.w) / 2;
    const apart = dx * x + dz * z, pen = half - Math.abs(apart);
    if (pen <= 0) return null;
    if (pen >= least) continue;
    least = pen;
    ox = apart < 0 ? -x : x;
    oz = apart < 0 ? -z : z;
  }
  return { x: ox * least, z: oz * least };
}

/** Rounding of a body's corners (m). */
const CORNER = 0.3;

/** Distance from a point to the vehicle's outline (negative inside), and the point inside it that the outline faces away from there. */
export function hullDistance(v: Bumper, x: number, z: number): { d: number; cx: number; cz: number } {
  const t = VEHICLES[v.type];
  const s = Math.sin(v.a), c = Math.cos(v.a);
  const dx = x - v.x, dz = z - v.z;
  const along = dx * s + dz * c, across = dx * c - dz * s;
  const r = Math.min(CORNER, t.w / 2 - 0.05), hl = t.len / 2 - r, hw = t.w / 2 - r;
  let la = Math.max(-hl, Math.min(hl, along)), lc = Math.max(-hw, Math.min(hw, across));
  let d = Math.hypot(along - la, across - lc) - r;
  if (la === along && lc === across) {
    // Deep inside: out by the nearest side.
    const side = Math.abs(across) - t.w / 2, end = Math.abs(along) - t.len / 2;
    if (side >= end) lc = 0;
    else la = 0;
    d = Math.max(side, end);
  }
  return { d, cx: v.x + s * la + c * lc, cz: v.z + c * la - s * lc };
}
