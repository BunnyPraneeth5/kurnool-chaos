import { describe, expect, it } from 'vitest';
import { RoadGraph } from '../src/ai/graph';
import { canRace, finishTime, raceClock, raceMinutes, raceMode, raceSpots, streetCourse, raceId } from '../src/modes/streetRace';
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
    expect(pick).toEqual({ from, to, way: 'main' });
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

describe('race ways', () => {
  it('keeps the main way on the main roads and gives a longer second way', async () => {
    const map = await loadRealMap();
    const graph = new RoadGraph(map);
    const main = streetCourse(map, graph, 'fort', 'ccamp')!;
    const long = streetCourse(map, graph, 'fort', 'ccamp', 'long')!;
    const big = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
    // Points every 20 m that lie on a main road, as a share of the line.
    let on = 0, all = 0;
    for (let i = 1; i < main.line.length; i++) {
      const [ax, az] = main.line[i - 1], [bx, bz] = main.line[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 20);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        all++;
        if ([...graph.edgesNear(x, z, 5)].some((e) => {
          const r = map.roads[map.graph.edges[e].road];
          return big.has(r.kind.replace('_link', '')) && r.pts.some((p, j) => j > 0 && segDist(x, z, r.pts[j - 1], p) < 2);
        })) on++;
      }
    }
    expect(on / all).toBeGreaterThan(0.95);
    expect(long.distance).toBeGreaterThan(main.distance * 1.15);
    for (const c of [main, long]) {
      // Checkpoints in order along the line, never far apart, and the last one is the finish.
      const idx = c.gates.map((g) => g.i);
      expect(idx).toEqual([...idx].sort((a, b) => a - b));
      expect(c.gates.at(-1)).toMatchObject({ x: c.line.at(-1)![0], z: c.line.at(-1)![1] });
      const stops = [c.starts[0], ...c.gates];
      for (let i = 1; i < stops.length; i++) expect(Math.hypot(stops[i].x - stops[i - 1].x, stops[i].z - stops[i - 1].z)).toBeLessThan(400);
    }
    expect(raceMinutes(main.distance)).toBe(10);
    expect([10, 15]).toContain(raceMinutes(long.distance)); // 5.8 km is right on the limit between the two
  });

  it('takes the picked vehicle for everyone, but not an unknown one or one too slow for the way', async () => {
    const map = await loadRealMap();
    const mode = raceMode(map, new RoadGraph(map)), pick = (vehicle: unknown) => mode.cleanPick!({ from: 'rajvihar', to: 'fort', way: 'main', vehicle }, null as never);
    const p = pick('auto')!;
    expect(p.vehicle).toBe('auto');
    expect(mode.pickText!(p, map)).toMatch(/^Auto race · /);
    const s = state({ mode: 'race', data: mode.setup(['a', 'b'], 5, null as never, p).data });
    expect(mode.vehicle!(s)).toBe('auto');
    expect(pick('tank')).not.toHaveProperty('vehicle');
    expect(mode.vehicle!(state({ data: { vehicle: 7 } }))).toBeUndefined();
    expect(canRace(9000, 'bullockCart')).toBe(false);
    expect(canRace(2000, 'bullockCart')).toBe(true);
    expect(raceMinutes(2500, 'bullockCart')).toBeGreaterThan(raceMinutes(2500, 'car'));
  });

  it('refuses a long way where there is none', async () => {
    const map = await loadRealMap();
    const mode = raceMode(map, new RoadGraph(map));
    const world = ctx({}, 'a', map);
    expect(mode.cleanPick!({ from: 'rajvihar', to: 'station', way: 'long' }, world)).toBeNull();
    expect(mode.cleanPick!({ from: 'rajvihar', to: 'station', way: 'main' }, world)).not.toBeNull();
  });
});

function segDist(x: number, z: number, a: readonly number[], b: readonly number[]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

it('times of the long way are kept apart from the main road', () => {
  expect(raceId({ from: 'raj-vihar', to: 'fort', way: 'main' })).toBe('raj-vihar-fort');
  expect(raceId({ from: 'raj-vihar', to: 'fort', way: 'long' })).toBe('raj-vihar-fort-long');
});
