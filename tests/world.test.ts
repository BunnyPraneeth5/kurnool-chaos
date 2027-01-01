import { describe, expect, it } from 'vitest';
import { packWorld, parseWorld, type WireCar, type WirePed, type WorldFields } from '../src/net/worldWire';
import { parseState, sendHz } from '../src/net/interp';
import { VEHICLE_TYPES } from '../src/vehicles/params';
import { Track } from '../src/net/track';

const car = (id: number, over: Partial<WireCar> = {}): WireCar => ({
  id, type: 'auto', ci: 5, dents: 0, cop: false, block: false, x: 1234.56, z: -987.6, y: 12.3, h: 2.345, v: 11.2, hp: 63, wreck: false, blown: false, people: 2, ...over,
});
const ped = (id: number): WirePed => ({ id, x: 10.04, z: -20.06, y: 3.3, a: -1.2, shirt: 7, down: true, run: false, road: true });

/** What the receiver sees after a round trip through JSON, like Supabase. */
const roundTrip = (f: WorldFields): WorldFields => parseWorld(JSON.parse(JSON.stringify(packWorld(f))));

describe('shared world on the wire (task S.3)', () => {
  it('a vehicle comes through the same, to a decimetre', () => {
    const [c] = roundTrip({ cars: [car(0x500123)] }).cars!;
    expect(c.id).toBe(0x500123);
    expect(c.type).toBe('auto');
    expect(c.ci).toBe(5);
    expect(c.people).toBe(2);
    expect(c.x).toBeCloseTo(1234.6, 5);
    expect(c.z).toBeCloseTo(-987.6, 5);
    expect(c.h).toBeCloseTo(2.35, 5);
    expect(c.hp).toBe(63);
    expect(c.cop || c.block || c.wreck || c.blown).toBe(false);
  });

  it('cops, roadblocks and wrecks keep their flags', () => {
    const [c] = roundTrip({ cars: [car(1, { type: 'car', cop: true, block: true, wreck: true, blown: true, hp: 0, people: 0 })] }).cars!;
    expect(c).toMatchObject({ type: 'car', cop: true, block: true, wreck: true, blown: true, hp: 0 });
  });

  it('cops on foot and stars come through (task S.5)', () => {
    const f = roundTrip({ offs: [{ id: 77, x: 5.55, z: -6, y: 1, a: 3.1, v: 6.2, down: false, fire: true, gun: true, swing: false, kind: 2 }], heat: 5 });
    const man = { id: 78, x: 1, z: 2, y: 0, a: 1, v: 0, down: true, fire: false, swing: false, gang: true, gun: true };
    expect(roundTrip({ offs: [man, { ...man, id: 79, gun: false }] }).offs).toEqual([man, { ...man, id: 79, gun: false }]); // the Old City gang (A.7c)
    expect(f.offs).toEqual([{ id: 77, x: 5.6, z: -6, y: 1, a: 3.1, v: 6.2, down: false, fire: true, gun: true, swing: false, kind: 2 }]); // the black team (A.15b)
    const lathi = { id: 80, x: 1, z: 2, y: 0, a: 1, v: 0, down: false, fire: false, swing: true, gun: false, kind: 0 };
    expect(roundTrip({ offs: [lathi] }).offs).toEqual([lathi]);
    expect(f.heat).toBe(5);
    expect(roundTrip({ heat: 0 }).heat).toBeUndefined();
  });

  it('reports and throws come through', () => {
    const f = roundTrip({
      rep: [{ k: 'shove', id: 3, dx: 1.24, dz: -0.5 }, { k: 'damage', id: 4, n: 9 }, { k: 'knock', id: 5, x: 100, z: -5 }, { k: 'officer', id: 6, n: 30 }, { k: 'scare', x: 12.34, z: -8, r: 25 }, { k: 'take', id: 7 }],
      th: [{ w: 'cracker', x: 1.5, y: 2.25, z: -3, vx: 4.5, vy: 8, vz: -1 }],
      ho: [[7, 'player-b']],
      heat: 2,
    });
    expect(f.rep).toEqual([{ k: 'shove', id: 3, dx: 1.2, dz: -0.5 }, { k: 'damage', id: 4, n: 9 }, { k: 'knock', id: 5, x: 100, z: -5 }, { k: 'officer', id: 6, n: 30 }, { k: 'scare', x: 12.3, z: -8, r: 25 }, { k: 'take', id: 7 }]);
    expect(f.th).toEqual([{ w: 'cracker', x: 1.5, y: 2.25, z: -3, vx: 4.5, vy: 8, vz: -1 }]);
    expect(f.ho).toEqual([[7, 'player-b']]);
    expect(f.heat).toBe(2);
  });

  it('every vehicle type, colour, cop, block and dent mask survives', () => {
    for (let t = 0; t < VEHICLE_TYPES.length; t++) {
      for (let ci = 0; ci < 8; ci++) {
        const d = (t * 3 + ci) & 15;
        const [c] = roundTrip({ cars: [car(t, { type: VEHICLE_TYPES[t], ci, cop: true, block: true, wreck: true, blown: true, people: 2, dents: d })] }).cars!;
        expect(c).toMatchObject({ type: VEHICLE_TYPES[t], ci, cop: true, block: true, wreck: true, blown: true, people: 2, dents: d });
      }
    }
    for (let d = 0; d < 16; d++) expect(roundTrip({ cars: [car(1, { dents: d })] }).cars![0].dents).toBe(d);
    const [n] = roundTrip({ cars: [car(1, { ci: 7 })] }).cars!;
    expect(n).toMatchObject({ ci: 7, cop: false, block: false, dents: 0 });
  });

  it('type indexes up to 15 fit and unknown ones drop the row; dents clamp to 0..15', () => {
    expect(VEHICLE_TYPES.length).toBeLessThanOrEqual(16);
    const unknown = VEHICLE_TYPES.length;
    const f = parseWorld({ wc: [[1, unknown, 0, 0, 0, 0, 0, 100, 0], [2, 15, 0, 0, 0, 0, 0, 100, 0], [3, 0, 0, 0, 0, 0, 0, 100, 0xff0 + 1]] });
    expect(f.cars?.map((c) => c.id)).toEqual(VEHICLE_TYPES.length > 15 ? [2, 3] : [3]);
    expect(f.cars![0].dents).toBe(15);
    expect(packWorld({ cars: [car(1, { dents: 99 })] }).wc![0][8] >> 4).toBe(99 & 15);
  });

  it('damage reports carry an optional side', () => {
    const w = packWorld({ rep: [{ k: 'damage', id: 4, n: 9 }, { k: 'damage', id: 5, n: 2, side: 6 }] });
    expect(w.rep![0]).toEqual([1, 4, 90]);
    expect(w.rep![1]).toEqual([1, 5, 20, 6]);
    const f = parseWorld(JSON.parse(JSON.stringify(w)));
    expect(f.rep).toEqual([{ k: 'damage', id: 4, n: 9 }, { k: 'damage', id: 5, n: 2, side: 6 }]);
    expect(parseWorld({ rep: [[1, 4, 90, 16], [1, 4, 90, -1], [1, 4, 90, 1.5], [1, 4, 90, 'x'], [1, 4, 90, 15]] }).rep).toEqual([
      { k: 'damage', id: 4, n: 9 }, { k: 'damage', id: 4, n: 9 }, { k: 'damage', id: 4, n: 9 }, { k: 'damage', id: 4, n: 9 }, { k: 'damage', id: 4, n: 9, side: 15 },
    ]);
  });

  it('a player state carries an optional dent mask vm 0..15', () => {
    const base = { id: 'p', t: 1, x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'car', car: 0 };
    expect(parseState({ ...base, vm: 9 })?.vm).toBe(9);
    expect(parseState({ ...base })?.vm).toBeUndefined();
    expect(parseState({ ...base, vm: 16 })?.vm).toBeUndefined();
    expect(parseState({ ...base, vm: 1.5 })?.vm).toBeUndefined();
  });

  it('drops junk row by row and keeps the good rows', () => {
    const f = parseWorld({
      wc: [[1, 0, 0, 0, 0, 0, 0, 100, 0], 'x', [2, 0, 1e9, 0, 0, 0, 0, 100, 0], [3.5, 0, 0, 0, 0, 0, 0, 100, 0], [4, 7.5, 0, 0, 0, 0, 0, 100, 0], [5, 0, 0, 0, 0, 0, 0, 101, 0]],
      wp: [[1, 2]],
      rep: [[9, 1, 2, 3], [0, 1, 999, 0]],
      th: [[99, 0, 0, 0, 0, 0, 0]],
      ht: 9,
      ho: [[1, 5]],
    });
    expect(f.cars?.map((c) => c.id)).toEqual([1]);
    expect(f.peds).toBeUndefined();
    expect(f.rep).toBeUndefined();
    expect(f.th).toBeUndefined();
    expect(f.heat).toBeUndefined();
    expect(f.ho).toBeUndefined();
  });

  it('rides on the state message', () => {
    const msg = { id: 'a', t: 1, x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'foot', car: -1, ...packWorld({ cars: [car(9)], peds: [ped(10)] }) };
    const st = parseState(JSON.parse(JSON.stringify(msg)));
    expect(st?.world?.cars?.[0].id).toBe(9);
    expect(st?.world?.peds?.[0]).toMatchObject({ id: 10, shirt: 7, down: true });
    expect(parseState({ ...msg, wc: undefined, wp: undefined })?.world).toBeUndefined();
  });

  it('a full bubble stays a few kilobytes', () => {
    const cars = Array.from({ length: 32 }, (_, i) => car(0x300000 + i * 997));
    const peds = Array.from({ length: 50 }, (_, i) => ped(0x300000 + i * 991));
    const bytes = JSON.stringify(packWorld({ cars, peds })).length;
    expect(bytes).toBeLessThan(4500);
  });

  // Task S.8: Supabase counts egress as bytes delivered to each receiver. Friends together share
  // one bubble (each phone sends its part), so a room's egress per second is about
  // f x (N-1) x (one bubble + N poses). Worst case is friends 300-450 m apart: each sends a full bubble.
  it('egress for rooms of 4 and 6 stays inside the free plan (task S.8)', () => {
    const POSE = 220; // a player's own state message without world fields, bytes (generous)
    const bubble = JSON.stringify(packWorld({
      cars: Array.from({ length: 32 }, (_, i) => car(0x300000 + i * 997)),
      peds: Array.from({ length: 50 }, (_, i) => ped(0x300000 + i * 991)),
    })).length;
    const perHour = (n: number, msgBytes: number): number => sendHz(n) * n * (n - 1) * msgBytes * 3600;
    const GB = 1e9;
    const together = (n: number): number => perHour(n, POSE + bubble / n);
    const apart = (n: number): number => perHour(n, POSE + bubble);
    // Together (the usual case): about 5 GB lasts well over 10 hours of play a month.
    expect(together(4)).toBeLessThan(0.5 * GB);
    expect(together(6)).toBeLessThan(0.5 * GB);
    // Worst case (everyone 300-450 m from a friend): still under 1.5 GB an hour.
    expect(apart(4)).toBeLessThan(1.5 * GB);
    expect(apart(6)).toBeLessThan(1.5 * GB);
  });
});

describe('drawing a friend\'s thing (task S.3)', () => {
  it('interpolates in the owner\'s clock and extrapolates a little', () => {
    const t = new Track();
    t.push({ t: 1000, x: 0, z: 0, y: 0, h: 0, v: 10 });
    t.push({ t: 1200, x: 0, z: 2, y: 0, h: 0, v: 10 });
    expect(t.sample(1100)?.z).toBeCloseTo(1, 5);
    expect(t.sample(900)?.z).toBe(0);
    // 100 ms past the newest: moved on at its speed, but not for ever.
    expect(t.sample(1300)?.z).toBeCloseTo(3, 5);
    expect(t.sample(5000)?.z).toBeCloseTo(7, 5); // 300 ms plus the 200 ms its points lie apart
  });

  it('a fresh copy runs back along its heading, not standing still (task S.7 hand-over)', () => {
    const t = new Track();
    t.push({ t: 1000, x: 0, z: 10, y: 0, h: 0, v: 10 });
    expect(t.sample(800)?.z).toBeCloseTo(8, 5);
    expect(t.sample(1000)?.z).toBeCloseTo(10, 5);
    expect(t.sample(-5000)?.z).toBeCloseTo(0, 5); // never more than 1 s back
  });

  it('jumps instead of sliding when it moved too far (a respawn)', () => {
    const t = new Track();
    t.push({ t: 0, x: 0, z: 0, y: 0, h: 0, v: 0 });
    t.push({ t: 100, x: 500, z: 0, y: 0, h: 0, v: 0 });
    expect(t.sample(40)?.x).toBe(0);
    expect(t.sample(60)?.x).toBe(500);
  });
});
