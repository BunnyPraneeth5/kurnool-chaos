import { describe, expect, it, vi } from 'vitest';
import { parseRound, RoundController } from '../src/modes/round';
import { huntMode } from '../src/modes/hunt';
import { chorPoliceMode } from '../src/modes/chorPolice';
import { chaosMode } from '../src/modes/chaos';
import { streetRace } from '../src/modes/streetRace';
import { climbMode } from '../src/modes/climb';
import type { Room } from '../src/net/room';
import type { Game } from '../src/game';
import { winningArea } from '../src/world/areas';
import { ctx } from './helpers';

// Task P.4: the room votes on where to start; the host's state moves everyone there once.
const modes = { chor: chorPoliceMode, hunt: huntMode, chaos: chaosMode, climb: climbMode(null),
  fortRun: streetRace('fortRun', null), stationRun: streetRace('stationRun', null) };

/** Three phones in one room, wired so the host's messages reach the others. */
function threeTabs() {
  const ids = ['a', 'b', 'c'];
  const players = ids.map((id) => ({ id }));
  const ctrls: Record<string, RoundController> = {};
  const moved: Record<string, string[]> = { a: [], b: [], c: [] };
  for (const id of ids) {
    const room = {
      myId: id,
      hostId: 'a',
      get isHost() {
        return id === 'a';
      },
      players,
      sendGame: (p: Record<string, unknown>) => {
        for (const other of ids) if (other !== id) ctrls[other].receive(structuredClone(p), id);
        return true;
      },
    };
    const game = { locked: false, driveCar: vi.fn(), toFoot: vi.fn(), startRound: vi.fn() };
    const c = new RoundController(room as unknown as Room, game as unknown as Game, ctx({ a: { x: 0, z: 0 }, b: { x: 0, z: 0 }, c: { x: 0, z: 0 } }, id), modes, () => ({ x: 0, z: 0, heading: 0 }));
    c.onArea = (area) => moved[id].push(area);
    ctrls[id] = c;
  }
  return { ctrls, moved };
}

describe('start area vote (P.4)', () => {
  it('the most votes wins; a tie goes to the first in the list', () => {
    expect(winningArea({})).toBeNull();
    expect(winningArea({ a: 'station', b: 'oldcity', c: 'station' })).toBe('station');
    expect(winningArea({ a: 'station', b: 'rajvihar' })).toBe('rajvihar');
    expect(winningArea({ a: 'mars' })).toBeNull();
  });

  it('three tabs vote; once all have voted everyone moves to the winner, once', () => {
    const { ctrls, moved } = threeTabs();
    ctrls.b.vote('oldcity');
    ctrls.c.vote('oldcity');
    expect(moved.a).toEqual([]);
    expect(ctrls.a.state.votes).toEqual({ b: 'oldcity', c: 'oldcity' });
    ctrls.a.vote('station');
    for (const id of ['a', 'b', 'c']) {
      expect(moved[id]).toEqual(['oldcity']);
      expect(ctrls[id].state.area).toBe('oldcity');
      expect(ctrls[id].state.votes).toEqual({});
    }
    // A later state with the same area does not move anyone again.
    ctrls.a.setMins(10);
    expect(moved.b).toEqual(['oldcity']);
  });

  it('the host can go before everyone has voted', () => {
    const { ctrls, moved } = threeTabs();
    ctrls.b.vote('river');
    expect(ctrls.a.goArea()).toBe(true);
    expect(moved.c).toEqual(['river']);
    expect(ctrls.b.goArea()).toBe(false); // not the host
  });

  it('bad votes and areas in a received state are dropped', () => {
    const s = parseRound({ round: 0, rev: 1, phase: 'lobby', mode: 'chor', mins: 5, leftMs: 0, elapsedMs: 0, votes: { a: 'mars', b: 'ccamp' }, area: 'moon', areaRev: 3 }, modes);
    expect(s?.votes).toEqual({ b: 'ccamp' });
    expect(s?.area).toBe('');
    expect(s?.areaRev).toBe(3);
  });
});
