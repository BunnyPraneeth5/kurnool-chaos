import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  AMMO, BRAWL_FIGHTERS, COMEBACK_S, EXTRA_WEAPONS, FIGHT_AREAS, PLACE_R, TDM_KOS, areEnemies, botsNeeded, cleanFight, comebackSpot, fightData, fighters, fightWeapons,
  makeBots, ranking, startOf, teamKos, winningTeam,
} from '../src/modes/fight';
import { fightCity } from '../src/modes/fightPlaces';
import { RoundController, parseRound } from '../src/modes/round';
import { mayHit } from '../src/combat/rules';
import { WEAPONS } from '../src/combat/weapons';
import { RoadGraph } from '../src/ai/graph';
import { CollisionWorld } from '../src/map/collision';
import type { Game } from '../src/game';
import type { Room } from '../src/net/room';
import type { ModeId, RoundState } from '../src/modes/types';
import { makeRng } from '../src/util/rng';
import { FIGHT_CITY, ctx, fights, state } from './helpers';
import { loadRealMapWithTerrain } from './realMap';

const PICK = { area: 'oldcity', level: 'high', weapons: ['pistol'], ammo: 'lots' };
const world = ctx({ a: { x: 0, z: 0 }, b: { x: 5, z: 0 } }, 'a');
const begin = (mode: 'brawl' | 'tdm', players = ['a', 'b']): RoundState => state({ mode, players, elapsedMs: 10000, ...fights[mode].setup(players, 5, world, PICK) });

describe('who fights', () => {
  it('bots fill the empty places: ten in Brawl, four against four in teams', () => {
    for (const n of [1, 2, 6]) {
      const who = Array.from({ length: n }, (_, i) => `p${i}`);
      expect(fighters(begin('brawl', who))).toHaveLength(BRAWL_FIGHTERS);
      const s = begin('tdm', who), sides = fighters(s).map((id) => s.roles[id]);
      expect(sides.filter((r) => r === 'RED')).toHaveLength(4);
      expect(sides.filter((r) => r === 'BLUE')).toHaveLength(4);
      const reds = who.filter((id) => s.roles[id] === 'RED').length;
      expect(Math.abs(reds - (n - reds))).toBeLessThanOrEqual(1); // friends split evenly
    }
    expect(botsNeeded('brawl', 10)).toBe(0);
  });

  it('bots have names of their own, none of them a player\'s', () => {
    const bots = makeBots(9, makeRng(3), ['Ravi', 'lakshmi']);
    expect(new Set(bots.map((b) => b.name)).size).toBe(9);
    expect(new Set(bots.map((b) => b.look)).size).toBe(9);
    for (const b of bots) expect(b.name).toMatch(/^[A-Za-z0-9_ ]{2,16}$/);
    expect(bots.map((b) => b.name)).not.toContain('Ravi');
  });

  it('everyone starts on a spot of their own; teams on their own side', () => {
    const s = begin('brawl'), at = fighters(s).map((id) => startOf(s, id, FIGHT_CITY.spots('oldcity')));
    expect(new Set(at.map((p) => `${p.x},${p.z}`)).size).toBe(10);
    const t = begin('tdm'), mean = (team: string): number => {
      const l = fighters(t).filter((id) => t.roles[id] === team).map((id) => startOf(t, id, FIGHT_CITY.spots('oldcity')));
      return l.reduce((n, p) => n + p.x + p.z, 0) / l.length;
    };
    expect(mean('BLUE') - mean('RED')).toBeGreaterThan(60);
  });

  it('a comeback is away from the enemies and never on top of somebody', () => {
    const spots = FIGHT_CITY.spots('oldcity');
    for (let i = 0; i < 20; i++) {
      const p = comebackSpot(spots, [{ x: -50, z: -30 }], [{ x: 50, z: 30 }], makeRng(i));
      expect(Math.hypot(p.x + 50, p.z + 30)).toBeGreaterThan(70);
      expect(Math.hypot(p.x - 50, p.z - 30)).toBeGreaterThan(3);
    }
  });
});

describe('weapons and ammo', () => {
  it('the pick is checked: known place, level and ammo, only real extra weapons', () => {
    expect(cleanFight(PICK)).toEqual(PICK);
    expect(cleanFight({ ...PICK, weapons: ['rifle', 'nuke', 'bat', 'rifle'] })?.weapons).toEqual(['rifle']);
    for (const bad of [null, 5, {}, { ...PICK, area: 'villas' }, { ...PICK, area: 'moon' }, { ...PICK, level: 'easy' }, { ...PICK, ammo: 99 }, { ...PICK, weapons: 'rifle' }]) expect(cleanFight(bad)).toBeNull();
  });

  it('everyone gets fists, the bat and the picked ones, with the picked ammo', () => {
    const inv = fightWeapons(cleanFight(PICK)!);
    expect([...inv.have].sort()).toEqual(['bat', 'fists', 'pistol']);
    expect(inv.ammo.pistol).toBe(WEAPONS.pistol.ammo! * AMMO.lots.times);
    expect(fightWeapons({ ...cleanFight(PICK)!, weapons: [] }).have).toHaveLength(2);
    expect(fightWeapons({ ...cleanFight(PICK)!, weapons: [...EXTRA_WEAPONS] }).have).toHaveLength(EXTRA_WEAPONS.length + 2);
  });
});

describe('knock-outs', () => {
  it('the one knocked out reports it; the point goes to who did it, sent within a second', () => {
    const s = begin('brawl');
    expect(fights.brawl.claim(s, 'b', { kind: 'ko', by: 'a' }, world)).toBe('soon');
    expect(s.scores.a).toBe(1);
    expect(fightData(s).outs).toEqual({ b: 1 });
    expect(fightData(s).last).toEqual({ by: 'a', who: 'b', n: 1 });
  });

  it('nobody can take a point: no self points, no fast repeats, no bots reported by a friend', () => {
    const s = begin('brawl');
    fights.brawl.claim(s, 'b', { kind: 'ko', by: 'b' }, world);
    expect(s.scores.b).toBe(0);
    s.elapsedMs += 500;
    expect(fights.brawl.claim(s, 'b', { kind: 'ko', by: 'a' }, world)).toBe(false); // still on the ground
    expect(fights.brawl.claim(s, 'b', { kind: 'bot', who: 'bot:0', by: 'b' }, world)).toBe(false);
    expect(fights.brawl.claim(s, 'a', { kind: 'bot', who: 'b', by: 'a' }, world)).toBe(false);
    expect(fights.brawl.claim(s, 'a', { kind: 'bot', who: 'bot:9', by: 'a' }, world)).toBe(false); // only 8 bots here
    expect(fights.brawl.claim(s, 'a', { kind: 'bot', who: 'bot:0', by: 'b' }, world)).toBe('soon'); // the host runs them
    expect(s.scores.b).toBe(1);
    s.elapsedMs += COMEBACK_S.brawl * 1000;
    fights.brawl.claim(s, 'b', { kind: 'ko', by: 'nobody' }, world);
    expect(Object.values(s.scores).reduce((x, y) => x + y)).toBe(1); // out, but no point for a stranger
    expect(fightData(s).outs.b).toBe(2);
  });

  it('teams: only the other team counts, and 30 ends it', () => {
    const s = begin('tdm'), mate = fighters(s).find((id) => id !== 'a' && s.roles[id] === s.roles.a)!, foe = fighters(s).find((id) => s.roles[id] !== s.roles.a)!;
    expect(areEnemies(s, 'a', mate)).toBe(false);
    expect(areEnemies(s, 'a', foe)).toBe(true);
    fights.tdm.claim(s, 'a', { kind: 'ko', by: mate }, world);
    expect(s.scores[mate]).toBe(0);
    s.scores[foe] = TDM_KOS - 1;
    expect(fights.tdm.done(s, world)).toBe(false);
    s.scores[fighters(s).find((id) => id !== foe && s.roles[id] === s.roles[foe])!] = 1;
    expect(fights.tdm.done(s, world)).toBe(true);
    expect(winningTeam(s)).toBe(s.roles[foe]);
    expect(teamKos(s, s.roles.a)).toBe(0);
  });

  it('the table: most knock-outs first, fewer times down breaks a tie', () => {
    const s = begin('brawl');
    s.scores.a = 3;
    s.scores['bot:2'] = 3;
    s.data = { ...s.data, outs: { a: 4, 'bot:2': 1 } };
    expect(ranking(s).slice(0, 2)).toEqual(['bot:2', 'a']);
  });

  it('who may hit whom: everyone in Brawl, never your team, nobody from outside', () => {
    const s = begin('brawl');
    expect(mayHit(s, 'a', 'b')).toBe(true);
    expect(mayHit(s, 'a', 'bot:0')).toBe(true);
    expect(mayHit(s, 'x', 'bot:0')).toBe(false);
    expect(mayHit(s, 'x', 'b')).toBe(false);
    expect(mayHit(s, 'x', 'y')).toBe(true); // two who kept free roaming
    expect(mayHit({ ...s, phase: 'countdown' }, 'a', 'b')).toBe(false);
  });
});

describe('the round', () => {
  const make = (ids: string[], me = 'a') => {
    const sent: Record<string, unknown>[] = [];
    const room = { myId: me, hostId: 'a', isHost: me === 'a', players: ids.map((id) => ({ id })), sendGame: (p: Record<string, unknown>) => (sent.push(p), true) };
    const game = { locked: false, driveCar: vi.fn(), toFoot: vi.fn(), driveRoundCar: vi.fn(), dropRoundCar: vi.fn(), startRound: vi.fn() };
    const modes = { ...fights, race: fights.brawl, hunt: fights.brawl, chor: fights.brawl } as never;
    return { c: new RoundController(room as unknown as Room, game as unknown as Game, ctx(Object.fromEntries(ids.map((id) => [id, { x: 0, z: 0 }])), me), modes, () => ({ x: 1, z: 2, heading: 0 })), game, sent, modes };
  };

  it('works alone: starts at once, on foot, for its own length, and can be ended', () => {
    vi.useFakeTimers();
    const { c, game } = make(['a']);
    c.propose('brawl', 10, PICK);
    expect(c.state.mins).toBe(5);
    c.update();
    expect(c.state.phase).toBe('countdown');
    expect(game.toFoot).toHaveBeenCalledOnce();
    expect(game.driveCar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3600);
    c.update();
    expect(c.state.phase).toBe('playing');
    c.stop();
    expect(c.state.phase).toBe('results');
    vi.advanceTimersByTime(10100);
    c.update();
    expect(c.state.phase).toBe('lobby');
    expect(game.toFoot).toHaveBeenLastCalledWith(1, 2, 0);
    vi.useRealTimers();
  });

  it('many knock-outs in a second go out as one message', () => {
    vi.useFakeTimers();
    const { c, sent } = make(['a', 'b']);
    c.propose('brawl', 5, PICK);
    c.receive({ k: 'ready', on: true }, 'b');
    c.update();
    vi.advanceTimersByTime(3600);
    c.update();
    expect(c.state.players).toEqual(['a', 'b']);
    const before = sent.length;
    for (let i = 0; i < 8; i++) c.claim({ kind: 'bot', who: `bot:${i}`, by: 'a' });
    c.update();
    expect(sent.length).toBe(before);
    vi.advanceTimersByTime(1100);
    c.update();
    c.update();
    expect(sent.length).toBe(before + 1);
    c.stop(); // not alone: does nothing
    expect(c.state.phase).toBe('playing');
    vi.useRealTimers();
  });

  it('a strange state from a friend does not break it', () => {
    const { modes } = make(['a']);
    const base = { round: 1, rev: 0, phase: 'playing', mode: 'brawl' as ModeId, mins: 99, leftMs: 5, elapsedMs: 5, players: ['a'] };
    for (const data of [null, 7, { bots: 'x', weapons: 3 }, { bots: [null, { name: 5, look: 'z' }], outs: 4, last: { by: 1 } }]) {
      const s = parseRound({ ...base, data }, modes)!;
      expect(s.mins).toBe(5);
      expect(() => fights.brawl.hud(s, 'a', world, 0)).not.toThrow();
      expect(fightData(s).weapons).toEqual([]);
    }
  });
});

describe('the places in the real city', () => {
  let city: ReturnType<typeof fightCity>, w: CollisionWorld;
  beforeAll(async () => {
    const map = await loadRealMapWithTerrain();
    w = new CollisionWorld(map);
    city = fightCity(new RoadGraph(map), w);
  }, 60000);

  it('each has at least ten free spots near its middle', () => {
    for (const area of FIGHT_AREAS) {
      const mid = city.centre(area), spots = city.spots(area);
      expect(spots.length, area).toBeGreaterThanOrEqual(10);
      for (const [i, p] of spots.entries()) {
        expect(Math.hypot(p.x - mid.x, p.z - mid.z), area).toBeLessThanOrEqual(PLACE_R);
        expect(w.collide(p.x, p.z, 0.5, w.heightAt(p.x, p.z) + 0.3).hit, area).toBe(false);
        for (const q of spots.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(3.9);
      }
    }
  });
});
