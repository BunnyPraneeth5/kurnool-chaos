import { describe, expect, it } from 'vitest';
import { RoadGraph } from '../src/ai/graph';
import { finishTime, raceClock, streetCourse, streetRace } from '../src/modes/streetRace';
import { ctx, state } from './helpers';
import { loadRealMap } from './realMap';

describe.each(['fortRun', 'stationRun'] as const)('%s on the shipped map', id => {
  it('grids eight cars and records each racer only after the ordered checkpoints', async () => {
    const map = await loadRealMap();
    const course = streetCourse(map, new RoadGraph(map), id);
    expect(course).not.toBeNull();
    if (!course) throw new Error('Course disconnected');
    expect(new Set(course.starts.map(p => p.x + ',' + p.z)).size).toBe(8);
    expect(course.gates.length).toBeGreaterThan(1);
    const mode = streetRace(id, course);
    const pos = { a: course.starts[0], b: course.starts[1] };
    const world = ctx(pos);
    const players = ['a', 'b'];
    const s = state({ players, ...mode.setup(players, 5, world) });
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
