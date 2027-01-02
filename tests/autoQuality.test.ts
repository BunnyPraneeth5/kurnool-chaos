import { describe, expect, it } from 'vitest';
import { Sharpness, SlowWatch, nextStep, SLOW_S } from '../src/world/autoQuality';

// Task M.13: the automatic slow-down.

describe('automatic slow-down', () => {
  it('steps down: resolution 1x, no glow, then 0.75x, then fewer cars and people, then nothing', () => {
    expect(nextStep({ shadow: true, pixelRatio: 2, glow: true, fewer: false })).toBe('noShadow');
    expect(nextStep({ shadow: false, pixelRatio: 2, glow: true, fewer: false })).toBe('ratio1');
    expect(nextStep({ pixelRatio: 1, glow: true, fewer: false })).toBe('noGlow');
    expect(nextStep({ pixelRatio: 1, glow: false, fewer: false })).toBe('ratio075');
    expect(nextStep({ pixelRatio: 0.75, glow: false, fewer: false })).toBe('fewer');
    expect(nextStep({ pixelRatio: 0.75, glow: false, fewer: true })).toBeNull();
  });

  const run = (w: SlowWatch, fps: number, seconds: number, counts = true): number => {
    let fired = 0;
    for (let i = 0; i < fps * seconds; i++) if (w.frame(1 / fps, counts)) fired++;
    return fired;
  };

  it('fires after 10 s under 25 fps, not before, and then counts again', () => {
    const w = new SlowWatch();
    expect(run(w, 20, SLOW_S - 1)).toBe(0);
    expect(run(w, 20, 1.05)).toBe(1);
    expect(run(w, 20, SLOW_S - 1)).toBe(0);
  });

  it('a fast second starts the count again; 30 fps never fires', () => {
    const w = new SlowWatch();
    run(w, 20, 8);
    run(w, 40, 1);
    expect(run(w, 20, 8)).toBe(0);
    expect(run(new SlowWatch(), 30, 60)).toBe(0);
  });

  it('time in the menu, hidden or loading does not count', () => {
    const w = new SlowWatch();
    expect(run(w, 10, 30, false)).toBe(0);
  });
});

describe('automatic sharpness', () => {
  /** Plays for some seconds on a device whose speed depends on the sharpness. */
  const play = (s: Sharpness, seconds: number, fps: (ratio: number) => number, counts = true): number => {
    let changes = 0;
    for (let t = 0; t < seconds; ) { const dt = 1 / fps(s.ratio); t += dt; if (s.frame(dt, counts)) changes++; }
    return changes;
  };
  it('goes down within seconds when slow, never under 0.7, and comes back when smooth', () => {
    const s = new Sharpness(1.25);
    play(s, 2.5, (r) => 30 / r);
    expect(s.ratio).toBeLessThan(1.25);
    play(s, 10, (r) => 25 / r);
    expect(s.ratio).toBeCloseTo(0.7);
    play(s, 60, () => 60);
    expect(s.ratio).toBe(1.25);
  });
  it('leaves a smooth game and a paused one alone, and settles instead of going up and down', () => {
    const s = new Sharpness(1);
    expect(play(s, 30, () => 60)).toBe(0);
    expect(play(s, 30, () => 20, false)).toBe(0);
    play(s, 200, (r) => (r > 0.9 ? 40 : 60));
    expect(play(s, 100, (r) => (r > 0.9 ? 40 : 60))).toBeLessThanOrEqual(4);
  });
  it('is sharp again when fewer pixels do not help', () => {
    const s = new Sharpness(1);
    play(s, 10, () => 30);
    expect(s.ratio).toBe(1);
  });
  it('keeps to a lower limit', () => {
    const s = new Sharpness(2);
    s.setLimit(1);
    expect(s.ratio).toBe(1);
  });
});
