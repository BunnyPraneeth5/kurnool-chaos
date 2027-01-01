import { describe, expect, it } from 'vitest';
import { parseState, SnapshotBuffer, sendHz } from '../src/net/interp';
import { ROOM_CAP } from '../src/net/roomTypes';
import { shuffle } from '../src/util/rng';

const base = { id: 'x', t: 1, x: 1, z: 2, y: 0, h: 0, v: 3, mode: 'car', car: 2 };

describe('network state', () => {
  it('accepts every vehicle type and on foot', () => {
    for (const mode of ['car', 'auto', 'bike', 'bus', 'lorry']) expect(parseState({ ...base, mode })?.mode).toBe(mode);
    expect(parseState({ ...base, mode: 'foot' })?.car).toBe(-1);
  });

  it('rejects junk', () => {
    expect(parseState(null)).toBeNull();
    expect(parseState({ ...base, mode: 'plane' })).toBeNull();
    expect(parseState({ ...base, x: Number.NaN })).toBeNull();
    expect(parseState({ ...base, x: 1e9 })).toBeNull();
  });

  it('marks a vehicle that is not a shared one as -2', () => {
    expect(parseState({ ...base, car: -2 })?.car).toBe(-2);
    expect(parseState({ ...base, car: 1.5 })?.car).toBe(-2);
  });

  it('keeps a full room under the message budget', () => {
    for (let n = 2; n <= ROOM_CAP; n++) expect(sendHz(n) * n * n).toBeLessThanOrEqual(80);
  });

  it('rooms hold at most 6 players, at 5 Hz up to 4 and about 2.2 Hz with 6', () => {
    expect(ROOM_CAP).toBe(6);
    expect(sendHz(4)).toBe(5);
    expect(sendHz(6)).toBeCloseTo(2.22, 2);
  });

  it('interpolates between snapshots', () => {
    const b = new SnapshotBuffer();
    b.push({ ...base, mode: 'car', t: 0, x: 0 }, 1000);
    b.push({ ...base, mode: 'car', t: 200, x: 10 }, 1200);
    expect(b.sample(1200, 100)?.x).toBeCloseTo(5);
  });

  it('a late message: somebody stepping sideways or back goes on that way, a car the way it points', () => {
    // Looking along +z (h 0), stepping to +x at 5 m/s, then backwards (v below 0).
    const next = (mode: 'foot' | 'car', v: number, x: number, z: number): { x: number; z: number } => {
      const b = new SnapshotBuffer();
      b.push({ ...base, mode, t: 0, x: 0, z: 0, h: 0, v }, 1000);
      b.push({ ...base, mode, t: 100, x, z, h: 0, v }, 1100);
      const p = b.sample(1200, 0)!;
      return { x: p.x, z: p.z };
    };
    const side = next('foot', 5, 0.5, 0), back = next('foot', -3, 0, -0.3), car = next('car', 5, 0.5, 0);
    expect(side.x).toBeCloseTo(1);
    expect(side.z).toBeCloseTo(0);
    expect(back.z).toBeCloseTo(-0.6);
    expect([car.x, car.z]).toEqual([0.5, 0.5]);
  });
});

describe('shuffle', () => {
  it('keeps every item and gives every order of three about equally', () => {
    const seen = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const k = shuffle([1, 2, 3]).join('');
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
    expect(seen.size).toBe(6);
    for (const n of seen.values()) expect(n).toBeGreaterThan(800);
  });
});
