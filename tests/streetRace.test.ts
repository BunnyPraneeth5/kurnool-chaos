import { describe, expect, it } from 'vitest';
import { RoadGraph } from '../src/ai/graph';
import { finishTime, raceClock, raceMode, raceSpots, streetCourse } from '../src/modes/streetRace';
import { ctx, state } from './helpers';
import { loadRealMap } from './realMap';

describe.each([['rajvihar', 'fort'], ['busstand', 'station'], ['bridge', 'ccamp']] as const)('race %s to %s on the shipped map', (from, to) => {
  it('grids eight cars and records each racer only after the ordered checkpoints', async () => {
    const map = await loadRealMap();
    const graph = new RoadGraph(map);
    const course = streetCourse(map, graph, from, to);
    expect(course).not.toBeNull();
    if (!course) throw new Error('Course disconnected');
    expect(new Set(course.starts.map(p => p.x + ',' + p.z)).size).toBe(8);
    expect(course.gates.length).toBeGreaterThan(1);
    const mode = raceMode(map, graph);
    const pos = { a: course.starts[0], b: course.starts[1] };
    const world = ctx(pos, 'a', map);
    const players = ['a', 'b'];
    const pick = mode.cleanPick!({ from, to }, world);
    expect(pick).toEqual({ from, to });
    const s = state({ mode: 'race', players, ...mode.setup(players, 5, world, pick) });
    expect(mode.startSpot('a', s, world)).toEqual(course.starts[0]);
    expect(mode.claim(s, 'a', { kind: 'gate', index: 0 }, world)).toBe(false);
    for (const player of ['a', 'b'] as const) {
      expect(mode.done(s, world)).toBe(false);
      course.gates.forEach((gate, index) => {
        pos[player] = gate;
        s.elapsedMs += 6000;
        expect(mode.claim(s, player, { kind: 'gate', index: index + 1 }, world)).toBe(false);
        expect(mode.claim(s, player, { kind: 'gate', index }, world)).toBe(true);
        expect(mode.claim(s, player, { kind: 'gate', index }, world)).toBe(false);
      });
      expect(finishTime(s, player)).toBe(s.elapsedMs);
      if (player === 'a') {
        expect(mode.done(s, ctx({ a: pos.a }))).toBe(true);
        expect(finishTime(s, 'b')).toBeUndefined();
      }
    }
    expect(mode.done(s, world)).toBe(true);
    expect(raceClock(61029)).toBe('1:01.02');
  });
});

describe('race picks', () => {
  it('refuses the same place twice, unknown places and the river pin; no pick gives a random pair', async () => {
    const map = await loadRealMap();
    const mode = raceMode(map, new RoadGraph(map));
    const world = ctx({}, 'a', map);
    expect(mode.cleanPick!({ from: 'fort', to: 'fort' }, world)).toBeNull();
    expect(mode.cleanPick!({ from: 'fort', to: 'mars' }, world)).toBeNull();
    expect(mode.cleanPick!('fort', world)).toBeNull();
    expect(raceSpots(map).some((x) => x.id === 'river')).toBe(false);
    const d = mode.setup(['a', 'b'], 5, world, null).data;
    expect(typeof d.from).toBe('string');
    expect(d.from).not.toBe(d.to);
  });
});
