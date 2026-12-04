// Throw aiming (task P.1). The first playtest showed nobody could tell where a throw would
// go: the distance came from how long you held the button. Now a throw lands where the
// crosshair points (phones: the middle of the screen, turned with the camera; laptops: the
// mouse), or on the friend, car or person locked on near it. These are the pure parts; the
// ray and the targets come from combat.ts.

export interface P3 {
  x: number;
  y: number;
  z: number;
}

/** Shortest throw (m): closer aims are pushed out to this. */
export const MIN_THROW_M = 2;

/** Flight time for a throw of `d` metres: short throws are quick, long ones lob higher. */
export function flightTime(d: number): number {
  return Math.max(0.45, Math.min(1.3, 0.4 + d * 0.035));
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

/**
 * Lock-on: of the candidates (already projected to the screen, -1..1 both ways, with their
 * distance from the thrower), the one nearest the crosshair within `radius`, or -1.
 */
export function pickLock(cands: readonly { sx: number; sy: number; d: number; behind: boolean }[], cx: number, cy: number, radius: number, aspect: number, reach: number): number {
  let best = -1;
  let bd = radius;
  cands.forEach((c, i) => {
    if (c.behind || c.d > reach + 1 || c.d < 1) return;
    // Screen distance in the same units across and up (x is stretched by the aspect).
    const s = Math.hypot((c.sx - cx) * aspect, c.sy - cy);
    if (s < bd) {
      bd = s;
      best = i;
    }
  });
  return best;
}
