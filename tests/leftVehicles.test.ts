import { Scene } from 'three';
import { describe, expect, it } from 'vitest';
import type { Game } from '../src/game';
import { LeftVehicles } from '../src/net/leftVehicles';
import { beats, packLeft, parseLeft, type LeftVehicle } from '../src/net/leftWire';
import { SnapshotBuffer, parseState, type NetState } from '../src/net/interp';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { MAX_SHARED } from '../src/net/interp';
import { spawnParkedVehicles } from '../src/vehicles/parked';
import { Vehicle } from '../src/vehicles/vehicle';
import { loadRealMapWithTerrain } from './realMap';

// A vehicle somebody took and left stands there on every phone, in its colour, and can be taken
// by anyone (Bunny's phone test, 2027-01-02).

const COLOUR = 0x2f6fd0;
const world = { heightAt: () => 0 };

/** One phone: just what LeftVehicles uses of the game. */
function phone(id: string, room: { id: string; nick: string }[]) {
  const shared = [new Vehicle('car', 0xff0000, 0, 0, 0), new Vehicle('bus', 0x00ff00, 50, 0, 0)];
  const g = {
    shared, vehicles: [...shared], car: null as Vehicle | null, world, econ: { garage: [] as Vehicle[] }, said: 0,
    combat: { effects: { blast: () => {} } }, keepVehicle: (_: Vehicle) => false,
    yieldVehicle(v: Vehicle) { if (g.car === v) g.car = null; v.mesh.visible = false; g.said++; },
  };
  const spots = new Map<string, { x: number; z: number }>();
  const held = new Map<string, string>(), poses = new Map<string, { x: number; z: number; y: number; h: number; mode: string; vd?: number }>();
  const left = new LeftVehicles(new Scene(), g as unknown as Game, id, {
    players: () => room, posOf: (p) => spots.get(p) ?? null, shownTime: () => null, drivenHere: () => false,
    isHost: () => room[0]?.id === id, held: (p) => held.get(p), poseOf: (p) => poses.get(p) ?? null, inRound: () => false, forRound: () => false,
  });
  return { id, g, left, spots, held, poses, extra: () => g.vehicles.filter((v) => !shared.includes(v)) };
}
type Phone = ReturnType<typeof phone>;
let clock = 0;
/** What a phone would put on its next message, through the real check. */
function message(p: Phone, force = false): LeftVehicle[] | undefined {
  clock += 100;
  p.left.due(clock);
  const lv = p.left.pack(clock, force);
  if (!lv) return undefined;
  p.left.sent(clock);
  return parseState({ id: p.id, t: clock, x: 0, z: 0, y: 0, h: 0, v: 0, mode: 'foot', car: -1, lv: JSON.parse(JSON.stringify(lv)) })!.lv;
}
function tell(from: Phone, to: Phone[], force = false): void {
  const list = message(from, force);
  for (const p of to) {
    p.left.receive(from.id, clock, list);
    p.left.update(clock);
  }
}
function pair() {
  const room = [{ id: 'anna', nick: 'Anna' }, { id: 'balu', nick: 'Balu' }];
  return { room, a: phone('anna', room), b: phone('balu', room) };
}
function steal(p: Phone, x = 10): Vehicle {
  const v = new Vehicle('auto', COLOUR, x, 5, 1);
  p.g.vehicles.push(v);
  p.g.car = v;
  return v;
}

describe('a stolen vehicle', () => {
  it('stands on the friend\'s phone when its driver gets out, same place, colour and damage', () => {
    const { a, b } = pair();
    const v = steal(a);
    tell(a, [b]);
    expect(b.extra()).toHaveLength(0); // drawn with its driver
    v.x = 30;
    v.hp = 60;
    a.g.car = null;
    tell(a, [b]);
    expect(b.extra().map((w) => [w.type, w.colour, w.x, w.hp])).toEqual([['auto', COLOUR, 30, 60]]);
  });
  it('can be taken and left by the friend, and never stands twice', () => {
    const { a, b } = pair();
    steal(a);
    a.g.car = null;
    tell(a, [b]);
    const w = b.extra()[0];
    b.g.car = w;
    tell(b, [a]);
    expect(a.extra()).toHaveLength(0);
    w.x = 99;
    b.g.car = null;
    tell(b, [a]);
    tell(a, [b], true);
    expect(a.extra().map((q) => q.x)).toEqual([99]);
    expect(b.extra()).toHaveLength(1);
  });
  it('taken by both at once goes to one of them, the same on both phones', () => {
    const { a, b } = pair();
    steal(a);
    a.g.car = null;
    tell(a, [b]);
    a.g.car = a.extra()[0];
    b.g.car = b.extra()[0];
    const fromA = message(a), fromB = message(b);
    b.left.receive('anna', clock, fromA);
    a.left.receive('balu', clock, fromB);
    a.left.update(clock);
    b.left.update(clock);
    expect([a.g.car, b.g.car].filter(Boolean)).toHaveLength(1);
    expect(a.extra().length + b.extra().length).toBe(1);
    expect(a.g.said + b.g.said).toBe(1);
  });
  it('shows a friend\'s hits, and goes everywhere when it is tidied away', () => {
    const { a, b } = pair();
    const v = steal(a);
    a.g.car = null;
    tell(a, [b]);
    b.extra()[0].hp = 20;
    tell(b, [a]);
    expect(v.hp).toBe(20);
    b.g.vehicles.splice(b.g.vehicles.indexOf(b.extra()[0]), 1);
    tell(b, [a]);
    expect(a.extra()).toHaveLength(0);
  });
  it('stays when its driver leaves the room, looked after by the host', () => {
    const { room, a, b } = pair();
    steal(a);
    a.g.car = null;
    tell(a, [b]);
    room.splice(0, 1);
    b.left.update(clock);
    expect(b.extra()).toHaveLength(1);
    room.push({ id: 'chitti', nick: 'Chitti' });
    const c = phone('chitti', room);
    tell(b, [c], true);
    expect(c.extra()).toHaveLength(1);
  });
  it('is not tidied away while a friend is near or looks after it', () => {
    const { a, b } = pair();
    const v = steal(a);
    a.g.car = null;
    tell(a, [b]);
    expect(b.g.keepVehicle(b.extra()[0])).toBe(true);
    expect(a.g.keepVehicle(v)).toBe(false);
    a.spots.set('balu', { x: 40, z: 0 });
    expect(a.g.keepVehicle(v)).toBe(true);
  });
});

it('a bought vehicle is seen by friends but stays its owner\'s', () => {
  const { a, b } = pair();
  a.g.econ.garage.push(steal(a));
  a.g.car = null;
  tell(a, [b]);
  expect(b.extra()[0].lentBy).toBe('Anna');
  expect(a.extra()[0].lentBy).toBeNull();
});

describe('someone who joins late', () => {
  it('sees parked vehicles where they were left, and wrecks', () => {
    const { room, a } = pair();
    a.g.car = a.g.shared[0];
    message(a);
    a.g.shared[0].x = 200;
    a.g.car = null;
    a.g.shared[1].hp = 0;
    a.g.shared[1].wreck = 5;
    message(a);
    const c = phone('chitti', room);
    expect(message(c, true)).toEqual([]); // nothing of their own to say
    tell(a, [c], true);
    expect(c.g.shared[0].x).toBe(200);
    expect([c.g.shared[1].hp, c.g.shared[1].wreck > 0]).toEqual([0, true]);
  });
});

it('a round that puts us in a parked vehicle a friend drives elsewhere throws nobody out, and it settles', () => {
  const { a, b } = pair();
  a.g.car = a.g.shared[0];
  tell(a, [b]);
  b.g.car = b.g.shared[0];
  b.spots.set('anna', { x: 900, z: 0 });
  a.spots.set('balu', { x: 900, z: 0 });
  for (let i = 0; i < 4; i++) {
    tell(b, [a]);
    tell(a, [b]);
  }
  expect([a.g.said, b.g.said]).toEqual([0, 0]);
  expect(a.g.car && b.g.car).toBeTruthy();
  expect(message(a)).toBeUndefined();
  expect(message(b)).toBeUndefined();
});

it('checks what comes in, and decides alike on both phones', () => {
  const row = packLeft({ id: 'anna.1', ver: 1, driven: false, own: false, black: false, gone: false, type: 'car', colour: 1, x: 1, z: 2, y: 3, a: 1, hp: 50, dents: 3 });
  const bad = (i: number, v: unknown): unknown[] => row.map((x, k) => (k === i ? v : x));
  expect(parseLeft([row, bad(0, '<b>'), bad(1, 0), bad(3, 99), bad(4, 1e9), bad(5, NaN), bad(9, 500), bad(2, 4), 7])).toHaveLength(1);
  expect(parseLeft(undefined)).toBeNull();
  const a = { ver: 2, driven: false, by: 'a' }, b = { ver: 2, driven: true, by: 'b' };
  expect([beats(a, b), beats(b, a)]).toEqual([false, true]);
  expect([beats({ ...a, ver: 3 }, b), beats(b, { ...a, ver: 3 })]).toEqual([true, false]);
});

it('every parked vehicle\'s number fits the message', async () => {
  const map = await loadRealMapWithTerrain();
  const n = spawnParkedVehicles(map, new RoadIndex(map), new CollisionWorld(map)).length;
  expect(n).toBeLessThan(MAX_SHARED);
}, 60_000);

describe('the delay of a friend', () => {
  const run = (late: (i: number) => number, seconds = 30): { delay: number; slip: number } => {
    const b = new SnapshotBuffer();
    const inbox: { at: number; s: NetState }[] = [];
    for (let i = 0; i < seconds * 10; i++) inbox.push({ at: i * 100 + 40 + late(i), s: { id: 'a', t: 1e6 + i * 100, x: i, z: 0, y: 0, h: 0, v: 0, mode: 'car', car: -2 } });
    for (let i = 1; i < inbox.length; i++) inbox[i].at = Math.max(inbox[i].at, inbox[i - 1].at); // one line: in order
    let slip = 0, x = 0;
    for (let now = 0; now < seconds * 1000 - 200; now += 16) {
      while (inbox.length && inbox[0].at <= now) b.push(inbox[0].s, inbox.shift()!.at);
      const p = b.sample(now, b.drawDelay(now, 200));
      if (p && now > 5000) slip = Math.max(slip, p.x - x);
      if (p) x = p.x;
    }
    return { delay: b.delayMs, slip };
  };
  it('goes down on a good network', () => {
    const { delay } = run((i) => (i * 7) % 10);
    expect(delay).toBeLessThan(150);
    expect(delay).toBeGreaterThan(110);
  });
  it('goes up on a bad one, and nobody jumps', () => {
    const { delay, slip } = run((i) => ((i * 37) % 11) * 20);
    expect(delay).toBeGreaterThan(220);
    expect(slip).toBeLessThan(0.5); // m a frame at 10 m/s (0.16 when perfectly even)
  });
});
