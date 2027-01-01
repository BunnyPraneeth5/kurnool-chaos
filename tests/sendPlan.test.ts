import { Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Game } from '../src/game';
import { SharedWorld } from '../src/net/sharedWorld';
import { packWorld, parseWorld, type WorldFields } from '../src/net/worldWire';
import { buildVehicleMesh } from '../src/vehicles/models';

// Step 2 (Bunny, 2027-01-02): traffic and people are sent less often, near things first, and
// still look right on the friend's phone. Two pretend phones with the game's own SharedWorld.

/** Packing looks whether the page is hidden; the models must not find a page (no pictures here). */
function pack(w: SharedWorld): WorldFields {
  vi.stubGlobal('document', { hidden: false });
  const f = w.pack();
  vi.unstubAllGlobals();
  return f;
}

interface Car { nid: number; type: 'car'; ci: number; x: number; z: number; y: number; a: number; speed: number; hp: number; wreck: number; blown: boolean; people: number; mesh: ReturnType<typeof buildVehicleMesh> }
interface Man { nid: number; x: number; z: number; y: number; a: number; shirt: number; down: number; flee: number }

function phone(id: string, at: { x: number; z: number }[]) {
  const cars: Car[] = [], peds: Man[] = [];
  const game = {
    life: { traffic: { cars, others: [], extraNear: 0 }, peds: { peds, inRoadPeds: [], others: [], extraNear: 0, extra: [] }, cops: { cops: [], heat: 0 }, ghostInRoad: [] },
    combat: { pendingThrows: [], officers: { list: [] }, street: { list: [] }, bossCar: null, gang: null, gangFrom: () => {}, isBossSuv: () => false },
  };
  const ids = ['anna', 'balu'];
  const w = new SharedWorld(new Scene(), game as unknown as Game, id, {
    members: () => ids.map((p, i) => ({ id: p, joinedAt: i, ...at[i] })),
    senderTime: (_, now) => now - 50,
    delayMs: () => 130,
    joinedAt: (p) => ids.indexOf(p),
  });
  return { w, cars, peds };
}
const car = (nid: number, x: number, z: number, speed = 9): Car => ({ nid, type: 'car', ci: nid % 8, x, z, y: 0, a: 0, speed, hp: 100, wreck: 0, blown: false, people: 0, mesh: buildVehicleMesh('car', 0xffffff) });
const wire = (f: WorldFields): { f: WorldFields; bytes: number } => {
  const text = JSON.stringify(packWorld(f));
  return { f: parseWorld(JSON.parse(text)), bytes: text.length };
};

describe('traffic and people on a part message', () => {
  const at = [{ x: 0, z: 0 }, { x: 30, z: 0 }];
  let now = 1000;
  const tick = (a: ReturnType<typeof phone>, b: ReturnType<typeof phone>): WorldFields => {
    now += 100;
    vi.spyOn(performance, 'now').mockReturnValue(now);
    const { f } = wire(pack(a.w));
    b.w.receive('anna', now, f, now + 50);
    return f;
  };

  it('what is not named carries on, what is gone goes, and a full message still clears', () => {
    const a = phone('anna', at), b = phone('balu', at);
    a.cars.push(car(1, 5, 5, 0), car(2, 9, 9, 0));
    a.peds.push({ nid: 3, x: 1, z: 1, y: 0, a: 0, shirt: 1, down: 0, flee: 0 });
    expect(tick(a, b).cars).toHaveLength(2); // new: at once
    expect(tick(a, b).cars).toBeUndefined(); // standing still: quiet
    b.w.update(0.016, now);
    expect([b.w.ghostCars().length, b.w.pedList.length]).toEqual([2, 1]);
    a.cars.pop();
    a.peds.pop();
    tick(a, b);
    b.w.update(0.016, now);
    expect(b.w.ghostCars().map((g) => g.nid)).toEqual([1]);
    expect(b.w.pedList).toHaveLength(0);
    a.cars.pop();
    tick(a, b);
    b.w.update(0.016, now);
    expect(b.w.ghostCars()).toHaveLength(0);
  });

  it('a hit, a turn and a newcomer do not wait', () => {
    const a = phone('anna', at), b = phone('balu', at);
    a.cars.push(car(1, 5, 5, 0));
    tick(a, b);
    a.cars[0].hp = 40;
    expect(tick(a, b).cars?.[0].hp).toBe(40);
    a.cars[0].a = 0.5;
    expect(tick(a, b).cars?.[0].h).toBe(0.5);
    expect(tick(a, b).cars).toBeUndefined();
    a.w.resend();
    expect(tick(a, b).cars).toHaveLength(1);
  });

  it('a thing that changes phones is on every message', () => {
    const a = phone('anna', [{ x: 0, z: 0 }, { x: 100, z: 0 }]);
    a.cars.push(car(1, 99, 0, 0));
    now += 1000;
    vi.spyOn(performance, 'now').mockReturnValue(now);
    a.w.update(0.016, now); // offers it to the nearer friend
    for (let i = 0; i < 3; i++) {
      now += 100;
      vi.spyOn(performance, 'now').mockReturnValue(now);
      const f = pack(a.w);
      expect([f.ho, f.cars?.length]).toEqual([[[1, 'balu']], 1]);
    }
  });
});

it('a busy street: under half the data, and smooth and in place on the friend\'s phone', () => {
  const at = [{ x: 0, z: 0 }, { x: 30, z: 0 }];
  const a = phone('anna', at), b = phone('balu', at);
  // 24 vehicles that speed up, brake, stop and turn; 40 people who walk, turn and stand.
  for (let i = 0; i < 24; i++) a.cars.push(car(i + 1, Math.cos(i) * (20 + i * 11), Math.sin(i) * (20 + i * 11)));
  for (let i = 0; i < 40; i++) a.peds.push({ nid: 100 + i, x: Math.cos(i) * (8 + i * 3), z: Math.sin(i) * (8 + i * 3), y: 0, a: i, shirt: 1, down: 0, flee: 0 });
  const past: { t: number; p: [number, number][] }[] = [];
  const t0 = 1e6;
  let part = 0, full = 0, near = 0, far = 0, jerk = 0, walk = 0, moved = 0;
  const was = new Map<number, [number, number]>();
  const inbox: { at: number; t: number; f: WorldFields }[] = [];
  for (let ms = 0; ms < 40000; ms += 20) {
    const now = t0 + ms, dt = 0.02, s = ms / 1000;
    vi.spyOn(performance, 'now').mockReturnValue(now);
    a.cars.forEach((c, i) => {
      const beat = (s + i * 1.7) % 20;
      const want = beat < 13 ? 9 : 0; // a red light now and then
      c.speed += Math.max(-5 * dt, Math.min(3 * dt, want - c.speed));
      if (beat > 6 && beat < 8) c.a += (Math.PI / 4) * dt * (i % 2 ? 1 : -1); // round a corner
      c.x += Math.sin(c.a) * c.speed * dt;
      c.z += Math.cos(c.a) * c.speed * dt;
    });
    a.peds.forEach((p, i) => {
      const beat = (s + i) % 15;
      if (beat < 0.02) p.a += 1.2;
      if (beat < 11) {
        p.x += Math.sin(p.a) * 1.3 * dt;
        p.z += Math.cos(p.a) * 1.3 * dt;
      }
    });
    past.push({ t: now, p: a.cars.map((c) => [c.x, c.z]) });
    if (ms % 100 === 0) {
      const { f, bytes } = wire(pack(a.w));
      part += bytes;
      const fresh = phone('anna', at); // the old way: everything on every message
      fresh.cars.push(...a.cars);
      fresh.peds.push(...a.peds);
      full += wire(pack(fresh.w)).bytes;
      inbox.push({ at: now + 50 + ((ms / 100) % 4) * 8, t: now, f });
    }
    while (inbox.length && inbox[0].at <= now) {
      const m = inbox.shift()!;
      b.w.receive('anna', m.t, m.f, now);
    }
    b.w.update(dt, now);
    if (ms < 3000) continue;
    const real = past[past.length - 1 - 9].p; // 180 ms ago: 50 on the way, 130 to smooth
    for (const g of b.w.ghostCars()) {
      const [rx, rz] = real[g.nid - 1];
      const off = Math.hypot(g.x - rx, g.z - rz);
      if (Math.hypot(rx - 30, rz) < 110) near = Math.max(near, off);
      else far = Math.max(far, off);
      const w = was.get(g.nid);
      if (w) {
        const step = Math.hypot(g.x - w[0], g.z - w[1]);
        jerk = Math.max(jerk, step);
        moved++;
      }
      was.set(g.nid, [g.x, g.z]);
    }
    for (const g of b.w.pedList) {
      const w = was.get(g.nid);
      if (w) walk = Math.max(walk, Math.hypot(g.x - w[0], g.z - w[1]));
      was.set(g.nid, [g.x, g.z]);
    }
  }
  const numbers = `${(part / full).toFixed(2)} of the data (${Math.round(part / 40)} instead of ${Math.round(full / 40)} bytes/s), at most ${near.toFixed(2)} m off near, ${far.toFixed(2)} m far, biggest step ${jerk.toFixed(2)} m, people ${walk.toFixed(3)} m`;
  expect(part / full, numbers).toBeLessThan(0.45);
  expect(near, numbers).toBeLessThan(0.8);
  expect(far, numbers).toBeLessThan(2);
  expect(walk, numbers).toBeLessThan(0.12); // 0.026 m is normal; a little more when somebody sets off
  expect(jerk, numbers).toBeLessThan(0.3); // 0.18 m is normal at 9 m/s
  expect(moved).toBeGreaterThan(10000);
}, 60_000);
