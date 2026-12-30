import { describe, expect, it } from 'vitest';
import { MAX_FORCE, Tumble, knockForce, lyingAngle, runOverForce } from '../src/combat/tumble';

/** Run a tumble until it comes to rest (or a time limit), adding up how far it moved. */
function play(t: Tumble, seconds = 6): { x: number; z: number; peak: number } {
  let x = 0, z = 0, peak = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const d = t.step(1 / 60);
    x += d.dx;
    z += d.dz;
    peak = Math.max(peak, t.h);
    if (t.settled) break;
  }
  return { x, z, peak };
}

describe('Tumble (F.2 floppy bodies)', () => {
  it('flies away from the hit, along its direction, and comes to rest lying flat', () => {
    const t = new Tumble();
    t.launch(1, 0, 8, () => 0.5);
    const r = play(t);
    expect(r.x).toBeGreaterThan(1.5);
    expect(Math.abs(r.z)).toBeLessThan(1e-6);
    expect(r.peak).toBeGreaterThan(0.3);
    expect(t.settled).toBe(true);
    expect(t.h).toBe(0);
    // Lying: the flip is (close to) an odd multiple of π/2, so the hip is down at lying height.
    expect(Math.abs(Math.cos(t.flip))).toBeLessThan(0.1);
    expect(t.hipHeight()).toBeLessThan(0.35);
  });

  it('does not stay half rolled over with an arm in the air', () => {
    for (const r of [0, 0.3, 0.7, 0.99]) {
      const t = new Tumble();
      t.launch(1, 0, 7, () => r);
      for (let i = 0; i < 300; i++) t.step(1 / 60);
      expect(Math.abs(Math.sin(t.twist))).toBeLessThan(0.02);
      expect(Math.cos(t.twist)).toBeGreaterThan(0.99);
    }
  });

  it('a harder hit throws farther and higher', () => {
    const soft = new Tumble();
    soft.launch(0, 1, 4, () => 0.5);
    const hard = new Tumble();
    hard.launch(0, 1, 14, () => 0.5);
    const a = play(soft), b = play(hard);
    expect(b.z).toBeGreaterThan(a.z * 2);
    expect(b.peak).toBeGreaterThan(a.peak);
  });

  it('caps the force so nothing is thrown absurdly far', () => {
    const t = new Tumble();
    t.launch(1, 0, 500, () => 0.5);
    expect(Math.hypot(t.vx, t.vz)).toBeCloseTo(MAX_FORCE);
  });

  it('a wall stops the slide', () => {
    const t = new Tumble();
    t.launch(1, 0, 10, () => 0.5);
    t.step(1 / 60);
    t.stopSliding();
    expect(t.vx).toBe(0);
    expect(t.vz).toBe(0);
  });

  it('end() puts the body back to standing', () => {
    const t = new Tumble();
    t.launch(1, 0, 6);
    t.end();
    expect(t.active).toBe(false);
    expect(t.step(1 / 60)).toEqual({ dx: 0, dz: 0 });
  });

  it('lyingAngle snaps to the nearest face-down or face-up angle', () => {
    expect(lyingAngle(0.2)).toBeCloseTo(Math.PI / 2);
    expect(lyingAngle(-0.2)).toBeCloseTo(-Math.PI / 2);
    expect(lyingAngle(Math.PI * 1.4)).toBeCloseTo(Math.PI * 1.5);
  });

  it('knock force follows the damage done and never passes the cap', () => {
    expect(knockForce(8, 30, 30)).toBe(8);
    expect(knockForce(8, 15, 30)).toBe(4);
    expect(knockForce(0, 30, 30)).toBe(0);
    expect(knockForce(12, 100, 35)).toBe(MAX_FORCE);
    expect(runOverForce(10)).toBeCloseTo(7.5);
    expect(runOverForce(-40)).toBe(MAX_FORCE);
  });
});
