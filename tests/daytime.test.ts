import { describe, expect, it } from 'vitest';
import { CYCLE_MS, DUSK, MOMENTS, dayPhase, fixedPhase, lookAt, mixColour, sunAt } from '../src/world/daytime';

// Day and night (Bunny's plan item 9, 2026-12-13).

describe('day phase', () => {
  it('runs 0..1 over one cycle and wraps', () => {
    expect(dayPhase(0)).toBe(0);
    expect(dayPhase(CYCLE_MS / 2)).toBeCloseTo(0.5);
    expect(dayPhase(CYCLE_MS * 7 + CYCLE_MS / 4)).toBeCloseTo(0.25);
    expect(dayPhase(-CYCLE_MS / 4)).toBeCloseTo(0.75);
  });

  it('is the same on two phones with the same clock', () => {
    const now = 1_765_600_000_000;
    expect(dayPhase(now)).toBe(dayPhase(now));
  });
});

describe('looks', () => {
  it('keeps the original dusk look exactly at dusk', () => {
    expect(lookAt(MOMENTS.dusk)).toEqual(DUSK);
  });

  it('has no lit windows, lamps or stars by day, and all of them at night', () => {
    const day = lookAt(MOMENTS.day);
    expect([day.windows, day.lamps, day.stars]).toEqual([0, 0, 0]);
    const night = lookAt(MOMENTS.night);
    expect(night.windows).toBeGreaterThan(1);
    expect(night.lamps).toBe(1);
    expect(night.stars).toBe(1);
  });

  it('keeps the night bright enough to drive', () => {
    expect(lookAt(MOMENTS.night).hemi).toBeGreaterThanOrEqual(1.5);
  });

  it('changes slowly: one second never jumps the light', () => {
    const step = 1000 / CYCLE_MS;
    for (let p = 0; p < 1; p += step) {
      const a = lookAt(p);
      const b = lookAt(p + step);
      expect(Math.abs(a.hemi - b.hemi)).toBeLessThan(0.05);
      expect(Math.abs(a.sun - b.sun)).toBeLessThan(0.08);
      expect(Math.abs(a.windows - b.windows)).toBeLessThan(0.05);
    }
  });

  it('wraps from the end of the night back to dawn smoothly', () => {
    expect(lookAt(0.9999).fog).toBe(lookAt(0).fog);
  });
});

describe('sun and moon', () => {
  it('is the sun by day and the moon by night', () => {
    expect(sunAt(MOMENTS.day).isSun).toBe(true);
    expect(sunAt(MOMENTS.night).isSun).toBe(false);
  });

  it('stands high at midday and low at dusk', () => {
    expect(sunAt(0.3).height).toBeGreaterThan(0.85);
    expect(sunAt(MOMENTS.dusk).height).toBeLessThan(0.4);
  });

  it('sets where the old fixed dusk sun stood', () => {
    const { dir } = sunAt(MOMENTS.dusk);
    const old = [-0.5, 0.35, -0.85];
    const l = Math.hypot(...old);
    const dot = dir[0] * (old[0] / l) + dir[1] * (old[1] / l) + dir[2] * (old[2] / l);
    expect(dot).toBeGreaterThan(0.99);
  });

  it('always lights from above the ground', () => {
    for (let p = 0; p < 1; p += 0.01) expect(sunAt(p).dir[1]).toBeGreaterThan(0.08);
  });
});

describe('helpers', () => {
  it('mixes colours per channel', () => {
    expect(mixColour(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(mixColour(0xff0000, 0x0000ff, 0)).toBe(0xff0000);
    expect(mixColour(0xff0000, 0x0000ff, 1)).toBe(0x0000ff);
  });

  it('reads a fixed time from the link', () => {
    expect(fixedPhase('?time=night')).toBe(MOMENTS.night);
    expect(fixedPhase('?time=0.3')).toBe(0.3);
    expect(fixedPhase('?time=noon')).toBeNull();
    expect(fixedPhase('?time=2')).toBeNull();
    expect(fixedPhase('')).toBeNull();
  });
});
