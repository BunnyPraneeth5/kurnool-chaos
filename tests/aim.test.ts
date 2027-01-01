import { describe, expect, it } from 'vitest';
import { MIN_THROW_M, clampReach, firstSolid, flightTime, leadPoint, marchRay, offRay, pickHelp, rayBody, solveThrow } from '../src/combat/aim';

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

  it('a throw at somebody running meets them', () => {
    const from = { x: 0, y: 1.7, z: 0 }, at = { x: 0, y: 1, z: 15 }, v = 5;
    const p = leadPoint(from, at, v, 0);
    const t = flightTime(Math.hypot(p.x, p.z));
    expect(t).toBeLessThan(0.8);
    expect(Math.abs(p.x - v * t)).toBeLessThan(0.05);
  });
});

// Plan 11: guns hit what the crosshair is on.
describe('shots', () => {
  const o = { x: 0, y: 1.35, z: 0 };
  const way = (x: number, y: number, z: number) => {
    const l = Math.hypot(x, y, z);
    return { x: x / l, y: y / l, z: z / l };
  };
  const man = { x: 0, y: 0, z: 20, r: 0.45, h: 1.8 };

  it('hit a person the ray meets, and pass beside, over and behind them', () => {
    expect(rayBody(o, way(0, 0, 1), man, 60)).toBeCloseTo(19.55);
    expect(rayBody(o, way(1, 0, 20), man, 60)).toBe(Infinity);
    expect(rayBody(o, way(0, 2, 20), man, 60)).toBe(Infinity);
    expect(rayBody(o, way(0, 0, -1), man, 60)).toBe(Infinity);
    expect(rayBody(o, way(0, 0, 1), man, 10)).toBe(Infinity);
  });

  it('reach somebody on a roof when aimed up', () => {
    const up = { ...man, y: 8 };
    expect(rayBody(o, way(0, 0, 1), up, 60)).toBe(Infinity);
    expect(rayBody(o, way(0, 8 + 1 - 1.35, 20), up, 60)).toBeLessThan(25);
  });

  it('hit both ends of a bus, not only its middle', () => {
    const bus = { x: 0, y: 0, z: 20, r: 1.3, h: 3, box: { a: Math.PI / 2, w: 2.6, len: 10 } };
    for (const x of [-4.5, 0, 4.5]) expect(rayBody(o, way(x, 0, 20), bus, 60)).toBeLessThan(21);
    expect(rayBody(o, way(7, 0, 20), bus, 60)).toBe(Infinity);
  });

  it('a shot helped onto a body does hit it', () => {
    for (const d of [way(1.2, 0, 20), way(-1, 1, 20), way(0.5, -1.5, 20)]) {
      const { off, at } = offRay(o, d, man);
      expect(off).toBeGreaterThan(0);
      expect(off).toBeLessThan(0.1);
      expect(rayBody(o, way(at.x - o.x, at.y - o.y, at.z - o.z), man, 60)).toBeLessThan(60);
    }
    expect(offRay(o, way(0, 0, 1), man).off).toBe(0);
  });

  it('help goes to enemies before people in the street, and to nobody far from the crosshair', () => {
    const street = { off: 0.001, enemy: false }, cop = { off: 0.05, enemy: true }, far = { off: 0.3, enemy: true };
    expect(pickHelp([street, cop], 0.07, 0.025)).toBe(1);
    expect(pickHelp([street, far], 0.07, 0.025)).toBe(0);
    expect(pickHelp([{ off: 0.05, enemy: false }, far], 0.07, 0.025)).toBe(-1);
    expect(pickHelp([cop, { off: 0.01, enemy: true }], 0.07, 0.025)).toBe(1);
  });

  it('stop at walls and the ground', () => {
    const wall = (_x: number, z: number) => Math.abs(z - 10) < 0.26;
    expect(firstSolid(o, way(0, 0, 1), 60, () => 0, wall)).toBeCloseTo(10, 0);
    expect(firstSolid(o, way(0, -1, 1), 60, () => 0, () => false)).toBeLessThan(2.5);
    expect(firstSolid(o, way(0, 0.1, 1), 60, () => 0, () => false)).toBe(Infinity);
  });
});
