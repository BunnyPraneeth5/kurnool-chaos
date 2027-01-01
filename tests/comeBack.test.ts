import { Scene } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Game } from '../src/game';
import { EventDirector } from '../src/events/events';
import { FreeRoam } from '../src/modes/freeRoam';
import { RoundController } from '../src/modes/round';
import { chorPoliceMode } from '../src/modes/chorPolice';
import { huntMode } from '../src/modes/hunt';
import { raceMode } from '../src/modes/streetRace';
import type { MapData } from '../src/map/types';
import { ComeBack } from '../src/net/comeBack';
import { dropPlayerId, keepPlayerId, playerIdFor } from '../src/net/ids';
import { LeftVehicles } from '../src/net/leftVehicles';
import { parseLeft } from '../src/net/leftWire';
import { parseMySave, parseRoomSave } from '../src/net/memory';
import type { Room } from '../src/net/room';
import { startInventory } from '../src/combat/weapons';
import { Vehicle } from '../src/vehicles/vehicle';
import { ctx, fights } from './helpers';

// Step 3 (Bunny, 2027-01-02): the room remembers; whoever drops or reloads carries on.

const modes = { race: raceMode({ landmarks: [] } as unknown as MapData, null as never), chor: chorPoliceMode, hunt: huntMode, ...fights };
let now = 1e6;
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  for (const m of [huntMode, chorPoliceMode]) vi.spyOn(m, 'startSpot').mockReturnValue({ x: 0, z: 0, heading: 0 });
});

interface Who { id: string; nick: string }

/** One phone with the real left vehicles, round, events, free roam and ComeBack; a pretend game round them. */
function phone(id: string, people: Who[], held = new Map<string, string>(), host = people[0].id) {
  const shared = [new Vehicle('car', 0xff0000, 0, 0, 0)];
  const poses = new Map<string, { x: number; z: number; y: number; h: number; mode: string; vd?: number }>();
  const inv = startInventory();
  const net = { host, memory: null as unknown, saved: {} as Record<string, unknown> };
  const g = {
    shared, vehicles: [...shared], car: null as Vehicle | null, world: { heightAt: () => 0, openBreaks: () => [[7, 9000]], breakPieces: vi.fn() },
    player: { x: 0, y: 0, z: 0, a: 0 },
    econ: { garage: [] as Vehicle[], wallet: { money: 200, get own(): number { return this.money; }, onChange: () => {} } },
    combat: { effects: { blast: () => {} }, own: inv, inv, down: false, gang: null, health: { hp: 100 }, select: (w: typeof inv.current) => (inv.current = w) },
    life: { cops: { heat: 0, add: (n: number) => (g.life.cops.heat += n) } },
    chaos: { total: 0 }, freeRound: new FreeRoam(), events: new EventDirector(), locked: false,
    keepVehicle: (_: Vehicle) => false,
    yieldVehicle(v: Vehicle) { if (g.car === v) g.car = null; v.mesh.visible = false; },
    sitAgain(v: Vehicle, x: number, z: number) { g.car = v; v.x = x; v.z = z; },
    placeAt(x: number, z: number) { g.player.x = x; g.player.z = z; },
    toFoot: vi.fn(), driveCar: vi.fn(), driveRoundCar: vi.fn(), dropRoundCar: vi.fn(), startRound: vi.fn(),
    netState() { const at = g.car ?? g.player; return { x: at.x, y: at.y, z: at.z, h: at.a, v: 0, mode: 'foot', car: -1 }; },
  };
  const room = {
    myId: id, self: { slot: 2 }, players: people, get hostId() { return net.host; }, get isHost() { return net.host === id; }, sendGame: vi.fn(() => true),
    get memory() { return net.memory; }, cloud: { state: 'joined', remember: (k: string, v: unknown) => (net.saved[k] = JSON.parse(JSON.stringify(v))) }, onAway: () => {},
  };
  const left = new LeftVehicles(new Scene(), g as unknown as Game, id, {
    players: () => people, posOf: (p) => poses.get(p) ?? null, shownTime: () => null, drivenHere: () => false, isHost: () => room.isHost,
    held: (p) => held.get(p), poseOf: (p) => poses.get(p) ?? null, inRound: () => false, forRound: () => false,
  });
  for (const d of [g.freeRound, g.events]) Object.assign(d, { myId: id, isHost: () => room.isHost, hostId: () => net.host });
  const rounds = new RoundController(room as unknown as Room, g as unknown as Game, ctx({ anna: { x: 0, z: 0 }, balu: { x: 0, z: 0 } }, id), modes, () => ({ x: 0, z: 0, heading: 0 }));
  const back = new ComeBack(room as unknown as Room, g as unknown as Game, rounds, left);
  return { id, g, net, left, poses, rounds, back, held, extra: () => g.vehicles.filter((v) => !shared.includes(v)) };
}
type Phone = ReturnType<typeof phone>;
const A = { id: 'anna', nick: 'Anna' }, B = { id: 'balu', nick: 'Balu' };
function tell(from: Phone, to: Phone): void {
  now += 100;
  from.left.due(now);
  const lv = from.left.pack(now, true);
  from.left.sent(now);
  to.left.receive(from.id, now, parseLeft(JSON.parse(JSON.stringify(lv)))!);
  to.left.update(now);
}

describe('a player who reloads', () => {
  it('is back with money, weapons, stars, score, place and the vehicle they sat in', () => {
    const a = phone('anna', [A]);
    a.g.freeRound.update(0.1, 0, now);
    const v = new Vehicle('auto', 0x2f6fd0, 400, -50, 1);
    a.g.vehicles.push(v);
    a.g.car = v;
    a.g.econ.garage.push(v);
    a.g.econ.wallet.money = 740;
    a.g.combat.inv.have.push('rifle');
    a.g.combat.inv.ammo.rifle = 33;
    a.g.combat.inv.current = 'rifle';
    a.g.life.cops.heat = 2;
    a.g.freeRound.me.score = 900;
    a.left.due(now);
    a.back.save(now);
    now += 20_000;
    const a2 = phone('anna', [A]);
    a2.net.memory = { me: { ago: 20_000, v: a.net.saved.me }, room: { ago: 20_000, v: a.net.saved.room }, gone: {} };
    expect(a2.back.restore()).toBe(true);
    const g = a2.g;
    expect([g.econ.wallet.money, g.combat.inv.current, g.combat.inv.ammo.rifle, g.life.cops.heat, g.freeRound.me.score]).toEqual([740, 'rifle', 33, 2, 900]);
    expect([g.car?.type, g.car?.colour, g.car?.x, g.car?.z]).toEqual(['auto', 0x2f6fd0, 400, -50]);
    expect(g.econ.garage).toEqual([g.car]);
    expect(g.freeRound.roundId).toBe(1);
    expect(g.freeRound.left(now)).toBe(a.g.freeRound.left(now)); // the clock went on
    expect(g.world.breakPieces).not.toHaveBeenCalled(); // mended since
    // The next vehicle gets a name nobody knows yet.
    a2.g.vehicles.push(new Vehicle('car', 1, 0, 0, 0));
    a2.left.due(now);
    expect(a2.left.nameOf(a2.g.vehicles.at(-1)!)).not.toBe(a.left.nameOf(v));
  });

  it('carries on in the round, at the time it is now', () => {
    const a = phone('anna', [A, B]);
    a.rounds.setMode('hunt');
    expect(a.rounds.start()).toBe(true);
    now += 3600;
    a.rounds.update();
    now += 60_000;
    const left = a.rounds.leftMs();
    a.back.save(now);
    now += 15_000;
    const a2 = phone('anna', [A, B]);
    a2.net.memory = { me: { ago: 15_000, v: a.net.saved.me }, room: { ago: 15_000, v: a.net.saved.room }, gone: {} };
    a2.back.restore();
    expect([a2.rounds.state.phase, a2.rounds.inRound]).toEqual(['playing', true]);
    expect(Math.abs(a2.rounds.leftMs() - (left - 15_000))).toBeLessThan(5);
    expect(a2.g.startRound).toHaveBeenCalledWith('hunt');
  });
});

describe('the host is another phone now', () => {
  it('the old one takes the new one\'s state, even with a lower number', () => {
    const a = phone('anna', [A, B]), b = phone('balu', [A, B]);
    a.rounds.start();
    b.rounds.receive({ k: 'state', s: a.rounds.snapshot() }, 'anna');
    a.rounds.state.rev = 50; // it went on alone for a moment
    a.net.host = b.net.host = 'balu';
    now += 3600;
    b.rounds.update();
    expect(b.rounds.state.phase).toBe('playing');
    const s = b.rounds.snapshot();
    a.rounds.receive({ k: 'state', s }, 'balu');
    expect(a.rounds.state.phase).toBe('countdown');
    a.rounds.resync();
    a.rounds.receive({ k: 'state', s }, 'balu');
    expect(a.rounds.state.phase).toBe('playing');
  });
});

describe('a driver who drops out', () => {
  it('leaves the vehicle where it was last seen, still theirs; and gets it back', () => {
    const people = [A, B];
    const held = new Map<string, string>();
    const a = phone('anna', people, held), b = phone('balu', people, held);
    const v = new Vehicle('bike', 0x123456, 10, 10, 0);
    b.g.vehicles.push(v);
    b.g.car = v;
    b.g.econ.garage.push(v);
    b.left.due(now);
    tell(b, a);
    b.back.save(now);
    a.poses.set('balu', { x: 88, z: 12, y: 0, h: 1, mode: 'bike', vd: 70 });
    a.left.update(now);
    people.pop();
    held.set('balu', 'Balu');
    a.left.update(now);
    expect(a.extra().map((w) => [w.type, w.colour, w.x, w.hp, w.lentBy])).toEqual([['bike', 0x123456, 88, 70, 'Balu']]);
    // Back after a reload.
    people.push(B);
    held.clear();
    const b2 = phone('balu', people, held);
    b2.net.memory = { me: { ago: 100, v: b.net.saved.me }, room: null, gone: {} };
    b2.back.restore();
    tell(a, b2);
    tell(b2, a);
    tell(a, b2);
    expect(b2.g.car?.type).toBe('bike');
    expect(b2.extra()).toHaveLength(1);
    expect(a.extra()).toHaveLength(0); // drawn with its driver again
    // Gone for good: anybody may take it.
    a.poses.set('balu', { x: 90, z: 12, y: 0, h: 1, mode: 'bike' });
    a.left.update(now);
    people.pop();
    held.set('balu', 'Balu');
    a.left.update(now);
    expect(a.extra()[0].lentBy).toBe('Balu');
    held.clear();
    a.left.update(now);
    expect(a.extra()[0].lentBy).toBeNull();
  });

  it('everybody dropped: the first one back finds the vehicles of the others', () => {
    const b = phone('balu', [B]);
    b.g.vehicles.push(new Vehicle('bus', 5, 70, 0, 0));
    b.left.due(now);
    b.back.save(now);
    const a = phone('anna', [A], new Map([['balu', 'Balu']]));
    a.net.memory = { me: null, room: null, gone: { balu: { ago: 5000, v: b.net.saved.me } } };
    expect(a.back.restore()).toBe(false);
    a.left.update(now);
    expect(a.extra().map((v) => [v.type, v.x])).toEqual([['bus', 70]]);
  });
});

it('an event goes on where it was; one that is over does not come back', () => {
  const ev = new EventDirector();
  const starts: string[] = [];
  ev.onStart = (e) => starts.push(e.kind);
  ev.carryOn([4, 2, 60_000, 0, '', '', 0, 0], 10_000, now);
  expect([ev.left(now), starts.length]).toEqual([50_000, 1]);
  const late = new EventDirector();
  late.carryOn([4, 2, 60_000, 0, '', '', 0, 0], 70_000, now);
  expect(late.live).toBeNull();
  expect(late.nextAt).toBeGreaterThan(now);
});

it('junk in a save is dropped or cut down', () => {
  expect(parseMySave(null)).toBeNull();
  expect(parseMySave({ x: 1, y: 0, z: 'a', h: 0, inv: { have: [] } })).toBeNull();
  const s = parseMySave({ x: 1, y: 0, z: 2, h: 0, money: 1e12, stars: 99, hp: -5, inv: { have: ['rocket', 'nuke'], ammo: { rocket: 500 }, current: 'nuke' } })!;
  expect([s.money, s.stars, s.hp, s.inv.ammo.rocket, s.inv.current, s.inv.have.includes('nuke' as never)]).toEqual([1e7, 5, 1, 6, 'fists', false]);
  expect(parseRoomSave({ breaks: [[1, 5], ['x', 1], [2]] })?.breaks).toEqual([[1, 5]]);
});

describe('our id in a room', () => {
  const store = (): Storage => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as Storage;
  };
  it('stays after a reload, or when the tab was closed a moment ago; not for a second tab or after leaving', () => {
    vi.stubGlobal('localStorage', store());
    vi.stubGlobal('sessionStorage', store());
    const t = 5e6, id = playerIdFor('AAAAAA', t);
    expect(playerIdFor('AAAAAA', t + 60_000)).toBe(id);
    vi.stubGlobal('sessionStorage', store()); // a second tab while the first is open
    expect(playerIdFor('AAAAAA', t + 61_000)).not.toBe(id);
    keepPlayerId('AAAAAA', id, false, t + 62_000); // the page was closed
    vi.stubGlobal('sessionStorage', store());
    expect(playerIdFor('AAAAAA', t + 63_000)).toBe(id);
    expect(playerIdFor('BBBBBB', t + 63_000)).not.toBe(id);
    keepPlayerId('AAAAAA', id, false, t + 64_000);
    expect(playerIdFor('AAAAAA', t + 400_000)).not.toBe(id);
    keepPlayerId('AAAAAA', id, true, t);
    dropPlayerId();
    expect(playerIdFor('AAAAAA', t + 1)).not.toBe(id);
    vi.unstubAllGlobals();
  });
});
