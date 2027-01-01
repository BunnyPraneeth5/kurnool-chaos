// Aiming on foot (throws: task P.1; guns and the new throws: plan 11, January 2027). Shots and
// throws go to the crosshair in the middle of the screen. Something close to it may pull them
// in a little, enemies before people in the street. These are the pure parts; the ray and the
// targets come from combat.ts.

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Shortest throw (m): closer aims are pushed out to this. */
export const MIN_THROW_M = 2;

/** Flight time for a throw of `d` metres: short throws are quick, long ones lob higher. */
export function flightTime(d: number): number {
  return Math.max(0.35, Math.min(1, 0.28 + d * 0.028));
}

/**
 * Launch velocity from `from` that lands exactly on `to` with gravity g (no air drag in the
 * game, so the arc is a plain parabola).
 */
export function solveThrow(from: P3, to: P3, g: number): { vx: number; vy: number; vz: number; t: number } {
  const dx = to.x - from.x, dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  const t = flightTime(d);
  return { vx: dx / t, vz: dz / t, vy: (to.y - from.y + 0.5 * g * t * t) / t, t };
}

/** Pull an aim point in (or out) so it is between MIN_THROW_M and `reach` from (x, z). */
export function clampReach(x: number, z: number, at: P3, reach: number): P3 {
  const dx = at.x - x, dz = at.z - z;
  const d = Math.hypot(dx, dz);
  if (d >= MIN_THROW_M && d <= reach) return at;
  const k = d < 1e-6 ? 0 : Math.max(MIN_THROW_M, Math.min(reach, d)) / d;
  return { x: x + dx * k, y: at.y, z: z + dz * k };
}

/**
 * Walk a ray (origin, unit direction) until it goes under the ground or into a wall, at most
 * `max` metres. Returns the point where it stopped (the end of the ray if nothing was hit).
 */
export function marchRay(o: P3, dir: P3, max: number, ground: (x: number, z: number, y: number) => number, wall: (x: number, z: number, y: number) => boolean): P3 {
  const step = 0.6;
  let px = o.x, py = o.y, pz = o.z;
  for (let s = step; s <= max; s += step) {
    const x = o.x + dir.x * s, y = o.y + dir.y * s, z = o.z + dir.z * s;
    const gy = ground(x, z, py);
    if (y <= gy) return { x, y: gy, z };
    if (s > 1.5 && wall(x, z, y)) return { x: px, y: ground(px, pz, py), z: pz };
    px = x;
    py = y;
    pz = z;
  }
  return { x: px, y: ground(px, pz, py), z: pz };
}

/** What a shot can hit: an upright cylinder on its feet, or a vehicle's box. */
export interface Body {
  x: number;
  /** feet or wheels */
  y: number;
  z: number;
  r: number;
  h: number;
  box?: { a: number; w: number; len: number };
}

/** Narrow [lo, hi] to where o + d*t lies between `from` and `to`; false when that leaves nothing. */
function slab(o: number, d: number, from: number, to: number, span: [number, number]): boolean {
  if (Math.abs(d) < 1e-9) return o >= from && o <= to;
  const a = (from - o) / d, b = (to - o) / d;
  span[0] = Math.max(span[0], Math.min(a, b));
  span[1] = Math.min(span[1], Math.max(a, b));
  return span[0] <= span[1];
}

/** Metres along a ray (unit direction) to a body, or Infinity when it passes by or is over `max` away. */
export function rayBody(o: P3, d: P3, b: Body, max: number): number {
  const span: [number, number] = [0, max];
  if (!slab(o.y, d.y, b.y, b.y + b.h, span)) return Infinity;
  const dx = o.x - b.x, dz = o.z - b.z;
  if (b.box) {
    const s = Math.sin(b.box.a), c = Math.cos(b.box.a);
    if (!slab(dx * s + dz * c, d.x * s + d.z * c, -b.box.len / 2, b.box.len / 2, span)) return Infinity;
    if (!slab(dx * c - dz * s, d.x * c - d.z * s, -b.box.w / 2, b.box.w / 2, span)) return Infinity;
    return span[0];
  }
  const A = d.x * d.x + d.z * d.z, B = dx * d.x + dz * d.z, C = dx * dx + dz * dz - b.r * b.r;
  if (A < 1e-9) return C <= 0 ? span[0] : Infinity;
  const q = B * B - A * C;
  if (q < 0) return Infinity;
  const w = Math.sqrt(q);
  const lo = Math.max(span[0], (-B - w) / A), hi = Math.min(span[1], (-B + w) / A);
  return lo <= hi ? lo : Infinity;
}

/** How far off a ray a body is (radians, 0 when nearly on it), and the point on it to aim at instead. */
export function offRay(o: P3, d: P3, b: Body): { off: number; at: P3 } {
  const dx = b.x - o.x, dz = b.z - o.z;
  const flat = Math.hypot(d.x, d.z);
  const along = flat < 1e-6 ? 0 : Math.max(0, (dx * d.x + dz * d.z) / (flat * flat));
  const y = Math.max(b.y + b.h * 0.2, Math.min(b.y + b.h * 0.85, o.y + d.y * along));
  const at = { x: b.x, y, z: b.z };
  const dy = y - o.y, l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) return { off: 0, at };
  const cos = Math.max(-1, Math.min(1, (dx * d.x + dy * d.y + dz * d.z) / l));
  return { off: Math.max(0, Math.acos(cos) - Math.atan2(b.r, l)), at };
}

/**
 * Which of these the crosshair helps with: the nearest to it inside its cone, enemies before
 * everybody else however much nearer those are. `cone` is for enemies, `streetCone` for the rest.
 */
export function pickHelp(c: readonly { off: number; enemy: boolean }[], cone: number, streetCone: number): number {
  let best = -1;
  c.forEach((t, i) => {
    if (t.off > (t.enemy ? cone : streetCone)) return;
    const b = best < 0 ? null : c[best];
    if (!b || (t.enemy !== b.enemy ? t.enemy : t.off < b.off)) best = i;
  });
  return best;
}

/** Metres along a ray to the first wall or the ground, or Infinity within `max`. */
export function firstSolid(o: P3, d: P3, max: number, ground: (x: number, z: number, y: number) => number, wall: (x: number, z: number, y: number) => boolean): number {
  const step = 0.5;
  for (let s = step / 2; s <= max; s += step) {
    const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
    if (wall(x, z, y) || y < ground(x, z, y + 0.5)) return s;
  }
  return Infinity;
}

/** Where a moving target will be when a throw from `from` gets there. */
export function leadPoint(from: P3, at: P3, vx: number, vz: number): P3 {
  let x = at.x, z = at.z;
  for (let i = 0; i < 3; i++) {
    const t = flightTime(Math.hypot(x - from.x, z - from.z));
    x = at.x + vx * t;
    z = at.z + vz * t;
  }
  return { x, y: at.y, z };
}
