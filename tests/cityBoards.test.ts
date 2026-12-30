import { describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { CollisionWorld } from '../src/map/collision';
import { RoadIndex } from '../src/map/roadIndex';
import { boardHeights, boardPosts, cityBoards, isReplaced } from '../src/map/cityBoards';
import { decode } from '../src/map/props';
import { scoreBoard } from '../src/modes/scoreBoard';
import { emptyStats } from '../src/modes/freeRoam';
import { raceMode, raceOrder } from '../src/modes/streetRace';
import { RoadGraph } from '../src/ai/graph';
import type { ModeCtx, RoundState } from '../src/modes/types';

const none = { topSpeed: 0, chase: 0, crash: 0, copsEscaped: 0 };

describe('Old City boards (A.7d)', () => {
  it('stand in the real city: 12 with the boss, 2 with scores, off the roads', async () => {
    const map = await loadRealMapWithTerrain();
    const boards = cityBoards(map);
    expect(boards.filter((b) => b.shows === 'boss')).toHaveLength(12);
    expect(boards.filter((b) => b.shows === 'scores')).toHaveLength(2);
    // Each old one is really there in the map, once.
    const old = decode(map.props.hoardings, 3).filter(([x, z]) => isReplaced(map, x / 10, z / 10));
    expect(old).toHaveLength(boards.filter((b) => b.old).length);
    const roads = new RoadIndex(map), world = new CollisionWorld(map);
    for (const b of boards) {
      const { foot, under } = boardHeights(map, b);
      expect(under - foot).toBeGreaterThan(0.5);
      for (const [x, z] of boardPosts(b)) {
        const road = roads.nearest(x, z)!;
        expect(road.dist - road.hw, `post at ${x}, ${z}`).toBeGreaterThan(0.5);
        expect(world.collide(x, z, 0.3, foot + 1).hit, 'the post is solid').toBe(true);
      }
      // Nothing solid right in front of the picture's middle, at eye height for the ones on the ground.
      const a = (b.deg * Math.PI) / 180;
      if (b.style !== 'roof') expect(world.collide(b.x + Math.sin(a) * 2, b.z + Math.cos(a) * 2, 0.4, foot + 0.5).hit, `front of ${b.x}, ${b.z}`).toBe(false);
    }
  }, 60000);

  it('says the race first, then the room, then your own best', () => {
    const p = (id: string, score: number) => ({ id, nick: id, stats: { ...emptyStats(), score } });
    expect(scoreBoard([['Ravi', '3/7'], ['You', '2/7']], [p('a', 1), p('b', 2)], none)).toEqual({ title: 'Race live', rows: [['1. Ravi', '3/7'], ['2. You', '2/7']] });
    expect(scoreBoard([], [p('a', 10), p('b', 25)], none)).toEqual({ title: 'Top players', rows: [['1. b', '25'], ['2. a', '10']] });
    const mine = scoreBoard([], [p('You', 10)], { topSpeed: 25, chase: 83, crash: 40, copsEscaped: 2 });
    expect(mine.title).toBe('Your best');
    expect(mine.rows).toEqual([['Top speed', '90 km/h'], ['Longest chase', '1:23'], ['Biggest crash', '40'], ['Cops escaped', '2']]);
  });

  it('lists a room race while it is on', async () => {
    const map = await loadRealMapWithTerrain();
    const mode = raceMode(map, new RoadGraph(map));
    const at: Record<string, { x: number; z: number }> = {};
    const ctx = { posOf: (id: string) => at[id] ?? null, nickOf: (id: string) => id.toUpperCase() } as unknown as ModeCtx;
    const s = { phase: 'playing', players: ['a', 'b'], ...mode.setup(['a', 'b'], 5, ctx, { from: 'rajvihar', to: 'fort', way: 'main' }) } as unknown as RoundState;
    const { gates } = mode.courseFor({ from: 'rajvihar', to: 'fort', way: 'main' })!;
    at.a = { x: gates[0].x + 300, z: gates[0].z };
    at.b = { x: gates[0].x + 20, z: gates[0].z };
    expect(mode.places(s, ctx)).toEqual([['B', `0/${gates.length}`], ['A', `0/${gates.length}`]]);
    s.scores.a = gates.length;
    s.data.times = { a: 62500 };
    expect(mode.places(s, ctx)[0]).toEqual(['A', '1:02.50']);
    expect(mode.places({ ...s, phase: 'results' }, ctx)).toEqual([]);
  }, 60000);

  it('orders a race: finished, then checkpoints, then nearer to the next one', () => {
    const s = { players: ['a', 'b', 'c', 'd'], scores: { a: 2, b: 2, c: 5, d: 3 }, data: { times: { c: 9000 } } } as unknown as RoundState;
    expect(raceOrder(s, (id) => (id === 'a' ? 50 : 20))).toEqual(['c', 'd', 'b', 'a']);
  });
});
