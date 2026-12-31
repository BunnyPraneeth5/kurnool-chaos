import { describe, expect, it, vi } from 'vitest';
import { EventDirector, HELD_KINDS, SOLO_ID, dropNode, type EventKind } from '../src/events/events';
import { chorPoliceMode as chor, AREA_M, OUT_MS } from '../src/modes/chorPolice';
import { huntMode as hunt } from '../src/modes/hunt';
import { RoundController, pickOf } from '../src/modes/round';
import { raceMode } from '../src/modes/streetRace';
import type { Room } from '../src/net/room';
import type { Game } from '../src/game';
import type { MapData } from '../src/map/types';
import { ctx, state, fights } from './helpers';

// Games choice (Bunny, 2026-12-11): three games, the proposer picks the places, the weapon
// drop lands anywhere, festival night is held.

const map = {
  landmarks: [
    { id: 'fort', nameEn: 'Konda Reddy Fort', x: 0, z: 0 },
    { id: 'station', nameEn: 'Railway Station', x: 2000, z: 0 },
    { id: 'busstand', nameEn: 'Bus Stand', x: 0, z: 2000 },
    { id: 'river', nameEn: 'River', x: 10, z: 10 },
  ],
  spawn: { x: 0, z: 0, heading: 0 },
  graph: { nodes: [[0, 0], [400, 0], [900, 0], [5000, 0]], edges: [] },
} as unknown as MapData;

describe('city events', () => {
  it('festival night never comes up on its own', () => {
    expect(HELD_KINDS).toContain('festival');
    const seen = new Set<EventKind>();
    for (let i = 0; i < 200; i++) {
      const d = new EventDirector();
      d.players = () => [{ id: SOLO_ID, x: 0, z: 0 }];
      d.begin(0);
      if (d.live) seen.add(d.live.kind);
    }
    expect(seen.has('festival')).toBe(false);
    expect([...seen].sort()).toEqual(['drop', 'wanted']);
  });

  it('the weapon drop picks a road spot 300 to 1200 m from a player, not the last one again', () => {
    const players = [{ id: 'a', x: 0, z: 0 }];
    let r = 0;
    const rand = () => (r = (r + 0.37) % 1);
    const picks = new Set<number>();
    for (let i = 0; i < 20; i++) picks.add(dropNode(map, rand, players));
    expect([...picks].sort()).toEqual([1, 2]);
    expect(dropNode(map, () => 0, players, 1)).toBe(2);
    expect(dropNode(map, rand, [])).toBe(-1);
  });
});

describe('Landmark hunt picks', () => {
  it('keeps the proposer order; refuses repeats, the river pin and fewer than 2', () => {
    const world = ctx({}, 'a', map);
    expect(hunt.cleanPick!({ ids: ['station', 'fort'] }, world)).toEqual({ ids: ['station', 'fort'] });
    expect(hunt.cleanPick!({ ids: ['fort'] }, world)).toBeNull();
    expect(hunt.cleanPick!({ ids: ['fort', 'fort'] }, world)).toBeNull();
    expect(hunt.cleanPick!({ ids: ['fort', 'river'] }, world)).toBeNull();
    expect(hunt.cleanPick!({ ids: ['fort', 'mars'] }, world)).toBeNull();
    const d = hunt.setup(['a', 'b'], 10, world, { ids: ['busstand', 'station', 'fort'] }).data as { targets: { id: string }[] };
    expect(d.targets.map((t) => t.id)).toEqual(['busstand', 'station', 'fort']);
  });
});

describe('Chor–Police play area', () => {
  it('only real areas; the whole city means no area', () => {
    expect(chor.cleanPick!({ area: 'oldcity' }, ctx({}))).toEqual({ area: 'oldcity' });
    expect(chor.cleanPick!({ area: 'city' }, ctx({}))).toBeNull();
    expect(chor.cleanPick!({ area: 'moon' }, ctx({}))).toBeNull();
  });

  it('a chor outside the area is out (host checks), and a chor inside is not', () => {
    const inside = { x: 10, z: 0 };
    const out = { x: AREA_M + 200, z: 0 };
    const pos: Record<string, { x: number; z: number }> = { p: inside, c: inside, d: inside };
    const world = ctx(pos, 'c', map);
    const s = state({ mode: 'chor', players: ['p', 'c', 'd'], roles: { p: 'police', c: 'chor', d: 'chor' }, scores: { p: 0, c: 0, d: 0 }, data: { turnedAt: { p: 0 }, caughtBy: {}, area: 'oldcity' } });
    s.elapsedMs = 40000;
    expect(chor.claim(s, 'c', { kind: 'out' }, world)).toBe(false);
    pos.c = out;
    expect(chor.claim(s, 'c', { kind: 'out' }, world)).toBe(true);
    expect(s.roles.c).toBe('police');
    expect(s.scores.c).toBe(40);
    expect((s.data as { lastChor?: string }).lastChor).toBe('d');
    expect(OUT_MS).toBeGreaterThan(3000);
  });

  it('no area: leaving does nothing', () => {
    const world = ctx({ c: { x: 99999, z: 0 } }, 'c', map);
    const s = state({ mode: 'chor', players: ['c'], roles: { c: 'chor' }, scores: { c: 0 }, data: { turnedAt: {}, caughtBy: {} } });
    expect(chor.claim(s, 'c', { kind: 'out' }, world)).toBe(false);
  });
});

describe('proposals carry the pick', () => {
  const modes = { race: raceMode(map, null as never), chor, hunt, ...fights };
  const make = (myId: string) => {
    const sent: Record<string, unknown>[] = [];
    const room = { myId, hostId: 'a', get isHost() { return myId === 'a'; }, players: [{ id: 'a' }, { id: 'b' }], sendGame: (p: Record<string, unknown>) => (sent.push(p), true) };
    const game = { locked: false, driveCar: vi.fn(), toFoot: vi.fn(), driveRoundCar: vi.fn(), dropRoundCar: vi.fn(), startRound: vi.fn() };
    const c = new RoundController(room as unknown as Room, game as unknown as Game, ctx({ a: { x: 0, z: 0 }, b: { x: 0, z: 0 } }, myId, map), modes, () => ({ x: 0, z: 0, heading: 0 }));
    return { c, sent, game };
  };

  it('a race with a picked vehicle puts everyone in one of those, and takes it away after', () => {
    vi.useFakeTimers();
    const { c, game } = make('b');
    const s = { ...c.state, round: 1, mode: 'race', phase: 'countdown', players: ['a', 'b'], leftMs: 3000 };
    vi.spyOn(modes.race, 'startSpot').mockReturnValue({ x: 5, z: 6, heading: 1 });
    c.receive({ k: 'state', s: { ...s, data: { vehicle: 'auto' } } }, 'a');
    expect(game.driveRoundCar).toHaveBeenCalledWith('auto', 0, 5, 6, 1);
    expect(game.driveCar).not.toHaveBeenCalled();
    c.receive({ k: 'state', s: { ...s, phase: 'results', rev: 1, data: {} } }, 'a');
    c.receive({ k: 'state', s: { ...s, phase: 'lobby', rev: 2, data: {} } }, 'a');
    expect(game.dropRoundCar).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('the host keeps a checked pick, drops a bad one, and clears it on cancel', () => {
    const { c } = make('a');
    c.receive({ k: 'propose', mode: 'chor', mins: 5, pick: { area: 'station' } }, 'b');
    expect(pickOf(c.state)).toEqual({ area: 'station' });
    c.receive({ k: 'cancel' }, 'b');
    expect(pickOf(c.state)).toBeNull();
    c.receive({ k: 'propose', mode: 'hunt', mins: 5, pick: { ids: ['fort', 'fort'] } }, 'b');
    expect(c.state.by).toBe('b');
    expect(pickOf(c.state)).toBeNull();
  });

  it('a guest sends its pick to the host', () => {
    const { c, sent } = make('b');
    c.propose('hunt', 3, { ids: ['fort', 'station'] });
    expect(sent.at(-1)).toEqual({ k: 'propose', mode: 'hunt', mins: 3, pick: { ids: ['fort', 'station'] } });
  });
});
