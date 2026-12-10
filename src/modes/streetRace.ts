import type { RoadGraph } from '../ai/graph';
import type { MapData } from '../map/types';
import type { GameMode, RoundState, Spot } from './types';

// Race (Bunny, 2026-12-11): one race mode; the player who proposes it picks where it starts
// and ends (any two landmarks). The course runs along the roads with a checkpoint every 190 m.

/** Landmarks that cannot be a start or finish (the river pin sits next to the bridge). */
const SKIP = new Set(['river']);

export interface RacePick {
  from: string;
  to: string;
}

export const isRace = (id: string): boolean => id === 'race';

/** Landmarks a race can start or end at, in map order. */
export function raceSpots(map: MapData): { id: string; name: string }[] {
  return map.landmarks.filter((l) => !SKIP.has(l.id)).map((l) => ({ id: l.id, name: l.nameEn }));
}

export function streetCourse(map: MapData, graph: RoadGraph, from: string, to: string) {
  if (from === to) return null;
  const endpoints = [from, to].map(key => {
    const place = map.landmarks.find(l => l.id === key);
    return place && graph.nearest(place.x, place.z, 300);
  });
  const [start, end] = endpoints;
  if (!start || !end) return null;
  const path = graph.path(start, end, 20000);
  if (!path) return null;
  const starts: Spot[] = [];
  const gates: Spot[] = [];
  let distance = 0;
  let nextGate = 190;
  for (let i = 1; i < path.length; i++) {
    const [x, z] = path[i - 1];
    const dx = path[i][0] - x, dz = path[i][1] - z;
    const length = Math.hypot(dx, dz);
    if (!length) continue;
    const sample = (at: number) => ({
      x: x + dx * (at - distance) / length, z: z + dz * (at - distance) / length,
      heading: Math.atan2(dx, dz),
    });
    while (starts.length < 8 && starts.length * 8 <= distance + length) starts.push(sample(starts.length * 8));
    while (nextGate <= distance + length) {
      gates.push(sample(nextGate));
      nextGate += 190;
    }
    distance += length;
  }
  if (starts.length < 8 || distance < 300) return null;
  if (distance - (nextGate - 190) < 80) gates.pop();
  gates.push({ x: end.x, z: end.z, heading: 0 });
  return { starts, gates, distance };
}

export type Course = NonNullable<ReturnType<typeof streetCourse>>;

export function finishTime(s: RoundState, id: string): number | undefined {
  const ms = (s.data.times as Record<string, unknown> | undefined)?.[id];
  return typeof ms === 'number' && Number.isFinite(ms) ? ms : undefined;
}

export function raceClock(ms: number): string {
  const t = Math.floor(ms / 10);
  return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0');
}

/** The one race mode; courses are worked out on every screen from the picked landmarks. */
export function raceMode(map: MapData, graph: RoadGraph): GameMode {
  const cache = new Map<string, Course | null>();
  const courseFor = (from: string, to: string): Course | null => {
    const key = from + '>' + to;
    if (!cache.has(key)) cache.set(key, streetCourse(map, graph, from, to));
    return cache.get(key)!;
  };
  const nameOf = (id: string): string => map.landmarks.find((l) => l.id === id)?.nameEn ?? id;
  const ends = (d: Record<string, unknown>): RacePick | null =>
    typeof d.from === 'string' && typeof d.to === 'string' ? { from: d.from, to: d.to } : null;
  const course = (s: RoundState): Course | null => {
    const e = ends(s.data);
    return e ? courseFor(e.from, e.to) : null;
  };
  let retryAt = 0;
  let lastGate = -1;
  return {
    id: 'race',
    name: 'Race',
    blurb: 'Pick a start and a finish anywhere in the city. Checkpoints along the roads; fastest wins.',
    cleanPick(raw) {
      const p = raw && typeof raw === 'object' ? ends(raw as Record<string, unknown>) : null;
      return p && courseFor(p.from, p.to) ? { from: p.from, to: p.to } : null;
    },
    pickText(pick) {
      const p = ends(pick);
      if (!p) return '';
      const c = courseFor(p.from, p.to);
      return `${nameOf(p.from)} to ${nameOf(p.to)}${c ? ` · ${(c.distance / 1000).toFixed(1)} km` : ''}`;
    },
    setup(players, _mins, _ctx, pick) {
      let p = pick ? ends(pick) : null;
      if (!p || !courseFor(p.from, p.to)) {
        // No pick (or a broken one): a random pair that has a course.
        const spots = raceSpots(map).map((x) => x.id).sort(() => Math.random() - 0.5);
        p = null;
        for (const a of spots) for (const b of spots) if (!p && courseFor(a, b)) p = { from: a, to: b };
      }
      return { roles: {}, scores: Object.fromEntries(players.map(id => [id, 0])), data: { ...(p ?? {}), times: {} } };
    },
    startSpot(player, s, ctx) {
      retryAt = 0;
      lastGate = -1;
      const c = course(s);
      if (!c) throw new Error('Race: no course between the picked places');
      return c.starts[ctx.slotOf(player) % c.starts.length];
    },
    holdMs: () => 0,
    tick(s, ctx, claim) {
      const index = s.scores[ctx.myId];
      const gate = course(s)?.gates[index], pos = ctx.posOf(ctx.myId);
      const now = performance.now();
      if (!gate || !pos || (index === lastGate && now < retryAt)) return;
      if (Math.hypot(pos.x - gate.x, pos.z - gate.z) <= 18) {
        lastGate = index;
        retryAt = now + 600;
        claim({ kind: 'gate', index });
      }
    },
    claim(s, player, claim, ctx) {
      const c = course(s);
      const index = s.scores[player];
      const gate = c?.gates[index], pos = ctx.posOf(player);
      if (!c || !gate || !pos || claim.kind !== 'gate' || claim.index !== index ||
          Math.hypot(pos.x - gate.x, pos.z - gate.z) > 42) return false;
      s.scores[player] = index + 1;
      if (index + 1 === c.gates.length) {
        s.data.times = { ...(s.data.times as Record<string, number>), [player]: Math.round(s.elapsedMs) };
      }
      return true;
    },
    done: (s, ctx) => s.players.every(p => !ctx.present(p) || finishTime(s, p) !== undefined),
    finish() {},
    hud(s, me, _ctx, elapsed) {
      const time = finishTime(s, me);
      if (time !== undefined) return { role: 'Finished · ' + raceClock(time), goal: 'Waiting for the field' };
      const c = course(s);
      const index = s.scores[me];
      const gate = c?.gates[index];
      if (!c || !gate) return { goal: 'Race' };
      const label = index === c.gates.length - 1 ? 'Finish line' : 'Checkpoint ' + (index + 1);
      return { role: 'Race · ' + raceClock(elapsed), goal: label + ' / ' + c.gates.length,
        target: { ...gate, label }, beacon: true };
    },
    isPolice: () => false,
  };
}
