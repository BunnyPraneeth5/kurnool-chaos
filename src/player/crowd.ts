// People do not walk through each other (Bunny, 2026-12-31). A soft push: you slide past someone,
// nobody is a wall and nobody can shut you in. Tested in tests/crowd.test.ts.

/** Two people standing closer than this (m, middle to middle) are pushed apart. */
export const BODY_GAP = 0.75;
/** How quickly (share of the overlap a second). */
const PUSH = 12;
/** Higher or lower than this (m) they are on another floor, or one jumps over the other. */
const TALL = 1.4;

export interface Body {
  x: number;
  y: number;
  z: number;
}

/** How far `me` moves this frame to come clear of `other`, or null when they do not touch. */
export function bodyPush(me: Body, other: Body, dt: number): { x: number; z: number } | null {
  const dx = me.x - other.x, dz = me.z - other.z;
  if (Math.abs(dx) >= BODY_GAP || Math.abs(dz) >= BODY_GAP || Math.abs(me.y - other.y) > TALL) return null;
  const d = Math.hypot(dx, dz);
  if (d >= BODY_GAP) return null;
  const k = (BODY_GAP - d) * Math.min(1, dt * PUSH);
  return d > 0.01 ? { x: (dx / d) * k, z: (dz / d) * k } : { x: k, z: 0 };
}
