import type { CollisionWorld } from '../map/collision';

/** No wall between two points (sampled every `step` m and at least at the middle, at height y). */
export function clearLine(world: CollisionWorld, x0: number, z0: number, x1: number, z1: number, y: number, step = 1.5): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
  for (let k = 1; k < n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    const z = z0 + ((z1 - z0) * k) / n;
    if (world.collide(x, z, 0.3, y).hit) return false;
  }
  return true;
}
