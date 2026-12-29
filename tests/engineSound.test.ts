import { describe, expect, it } from 'vitest';
import { BIKES, ENGINES, engineOf } from '../src/audio/clips';
import { mix, nearestEngines, newRevs, pitchAt, stepRevs, type EngineSet } from '../src/audio/engine';

const three: EngineSet = {
  layers: [{ clip: 'engine-car-idle', pitch: 1 }, { clip: 'engine-car-mid', pitch: 1.6 }, { clip: 'engine-car-high', pitch: 2.4 }],
  idle: 1, top: 2.6, gears: [0.25, 0.5, 1], shift: 0.2,
};

describe('engine sound', () => {
  it('goes up through every gear as it speeds up, and back down when it stops', () => {
    for (const set of [...Object.values(ENGINES), ...BIKES]) {
      if (!set) continue;
      const r = newRevs();
      let ups = 0;
      for (let i = 0; i <= 400; i++) if (stepRevs(r, set, i / 400, 1, 1 / 30)) ups++;
      expect(ups).toBe(set.gears.length - 1);
      expect(r.gear).toBe(set.gears.length - 1);
      for (let i = 0; i < 120; i++) stepRevs(r, set, 0, 0, 1 / 30);
      expect(r.gear).toBe(0);
      expect(r.revs).toBeLessThan(0.01);
    }
  });

  it('drops its revs on a gear change', () => {
    const r = newRevs();
    let peak = 0, k = 0;
    while (!stepRevs(r, three, (k += 0.004), 1, 1 / 30)) peak = r.revs;
    for (let i = 0; i < 12; i++) stepRevs(r, three, k, 1, 1 / 30);
    expect(r.revs).toBeLessThan(peak - 0.2);
  });

  it('does not hunt between two gears at a steady speed', () => {
    const r = newRevs();
    let ups = 0;
    for (let i = 0; i < 600; i++) if (stepRevs(r, three, 0.25 + 0.01 * Math.sin(i), 1, 1 / 30)) ups++;
    expect(ups).toBe(1);
  });

  it('mixes neighbouring recordings at an even loudness, each alone at its own revs', () => {
    expect(mix(three, 0.9)).toEqual([1, 0, 0]);
    expect(mix(three, 3)).toEqual([0, 0, 1]);
    expect(mix(three, 1.6)[1]).toBeCloseTo(1);
    for (let p = 1; p < 2.6; p += 0.05) expect(mix(three, p).reduce((s, g) => s + g * g, 0)).toBeCloseTo(1);
    expect(pitchAt(three, 0)).toBe(1);
  });

  it('gives bikes different engines and every other vehicle its own', () => {
    expect(new Set([0, 1, 2, 3].map((k) => engineOf('bike', k))).size).toBe(4);
    expect(engineOf('bike', 5)).toBe(engineOf('bike', 1));
    expect(engineOf('car', 0)).toBe(engineOf('car', 3));
    expect(engineOf('bicycle', 2)).toBeNull();
  });

  it('has its recordings in order and never stretches one too far', () => {
    for (const set of [...Object.values(ENGINES), ...BIKES]) {
      if (!set) continue;
      const p = set.layers.map((l) => l.pitch);
      expect(p).toEqual([...p].sort((a, b) => a - b));
      expect(set.idle / p[0]).toBeGreaterThan(0.6);
      expect(set.top / p[p.length - 1]).toBeLessThan(2.7);
    }
  });

  it('picks the nearest moving vehicles only', () => {
    const v = (x: number, speed: number) => ({ x, z: 0, type: 'car' as const, speed });
    const list = [v(30, 5), v(10, 5), v(2, 0), v(20, 5), v(80, 5), v(5, 5)];
    expect(nearestEngines(list, 0, 0, 3, 45).map((c) => c.x)).toEqual([5, 10, 20]);
  });
});
