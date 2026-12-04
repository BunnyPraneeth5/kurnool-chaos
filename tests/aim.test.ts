import { describe, expect, it } from 'vitest';
import { MIN_THROW_M, clampReach, marchRay, pickLock, solveThrow } from '../src/combat/aim';

// Task P.1: throws land on the crosshair point or the locked-on target.
describe('throw aiming', () => {
  const g = 20;
  const land = (from: { x: number; y: number; z: number }, v: { vx: number; vy: number; vz: number; t: number }) => ({
    x: from.x + v.vx * v.t,
    y: from.y + v.vy * v.t - 0.5 * g * v.t * v.t,
    z: from.z + v.vz * v.t,
  });

  it('a throw lands exactly where it was aimed, near or far, up or down', () => {
    const from = { x: 1, y: 1.7, z: 2 };
    for (const to of [{ x: 11, y: 0, z: 2 }, { x: 1, y: 0, z: 24 }, { x: -6, y: 3, z: -4 }, { x: 3, y: -2, z: 3 }]) {
      const l = land(from, solveThrow(from, to, g));
      expect(l.x).toBeCloseTo(to.x);
      expect(l.y).toBeCloseTo(to.y);
      expect(l.z).toBeCloseTo(to.z);
    }
  });

  it('aims too far or too close are kept within reach', () => {
    const far = clampReach(0, 0, { x: 0, y: 0, z: 80 }, 22);
    expect(far.z).toBeCloseTo(22);
    const near = clampReach(0, 0, { x: 0.5, y: 0, z: 0 }, 22);
    expect(near.x).toBeCloseTo(MIN_THROW_M);
    const ok = { x: 3, y: 1, z: 4 };
    expect(clampReach(0, 0, ok, 22)).toBe(ok);
  });

  it('the crosshair ray stops at the ground or before a wall', () => {
    const flat = () => 0;
    const noWall = () => false;
    // From 3 m up, looking down at 45 degrees: the ground 3 m ahead.
    const p = marchRay({ x: 0, y: 3, z: 0 }, { x: 0, y: -Math.SQRT1_2, z: Math.SQRT1_2 }, 50, flat, noWall);
    expect(p.z).toBeGreaterThan(2.5);
    expect(p.z).toBeLessThan(3.6);
    expect(p.y).toBe(0);
    // A wall at z = 10 stops a level ray before it.
    const w = marchRay({ x: 0, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 50, flat, (_x, z) => z >= 10);
    expect(w.z).toBeLessThan(10);
    expect(w.z).toBeGreaterThan(9);
  });

  it('locks on the target nearest the crosshair, not ones behind, out of reach or far off it', () => {
    const c = [
      { sx: 0.3, sy: 0, d: 10, behind: false },
      { sx: 0.05, sy: 0.02, d: 10, behind: false },
      { sx: 0, sy: 0, d: 10, behind: true },
      { sx: 0, sy: 0.01, d: 40, behind: false },
    ];
    expect(pickLock(c, 0, 0, 0.3, 1, 22)).toBe(1);
    expect(pickLock([c[0]], 0, 0, 0.2, 1, 22)).toBe(-1);
    expect(pickLock([c[2], c[3]], 0, 0, 0.3, 1, 22)).toBe(-1);
  });
});
