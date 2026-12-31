import { fightMode, type FightCity } from '../src/modes/fight';
import type { ModeCtx, RoundState } from '../src/modes/types';
import type { MapData } from '../src/map/types';

/** A round state for mode tests. */
export function state(over: Partial<RoundState> = {}): RoundState {
  return { round: 1, rev: 0, phase: 'playing', mode: 'chor', mins: 5, ready: [], players: [], scores: {}, roles: {}, data: {}, leftMs: 60000, elapsedMs: 0, votes: {}, area: '', areaRev: 0, by: '', ...over };
}

/** Mode context with players at fixed positions. */
export function ctx(pos: Record<string, { x: number; z: number }>, myId = 'a', map?: Partial<MapData>): ModeCtx {
  return {
    map: (map ?? { landmarks: [] }) as MapData,
    roads: null as never,
    myId,
    posOf: (id) => pos[id] ?? null,
    present: (id) => id in pos,
    slotOf: () => 0,
    nickOf: (id) => id,
  };
}

/** Both fight modes in a made-up city: 18 spots on a grid round (0, 0). */
export const FIGHT_CITY: FightCity = {
  centre: () => ({ x: 0, z: 0 }),
  spots: () => Array.from({ length: 18 }, (_, i) => ({ x: (i % 6) * 20 - 50, z: Math.floor(i / 6) * 30 - 30, heading: 0 })),
};
export const fights = { brawl: fightMode('brawl', FIGHT_CITY, () => 0.4), tdm: fightMode('tdm', FIGHT_CITY, () => 0.4) };
