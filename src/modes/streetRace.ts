import type { RoadGraph } from '../ai/graph';
import type { MapData } from '../map/types';
import type { GameMode, RoundState, Spot } from './types';

export const ROUTES = {
  fortRun: { name: 'Fort Run', from: 'rajvihar', to: 'fort' },
  stationRun: { name: 'Station Sprint', from: 'busstand', to: 'station' },
} as const;
export type RaceId = keyof typeof ROUTES;
export const isRace = (id: string): id is RaceId => Object.hasOwn(ROUTES, id);

export function streetCourse(map: MapData, graph: RoadGraph, id: RaceId) {
  const route = ROUTES[id];
  const endpoints = [route.from, route.to].map(key => {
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

export function finishTime(s: RoundState, id: string): number | undefined {
  const ms = (s.data.times as Record<string, unknown> | undefined)?.[id];
  return typeof ms === 'number' && Number.isFinite(ms) ? ms : undefined;
}

export function raceClock(ms: number): string {
  const t = Math.floor(ms / 10);
  return Math.floor(t / 6000) + ':' + String(Math.floor(t / 100) % 60).padStart(2, '0') + '.' + String(t % 100).padStart(2, '0');
}

export function streetRace(id: RaceId, course: ReturnType<typeof streetCourse>): GameMode {
  const name = ROUTES[id].name;
  let retryAt = 0;
  let lastGate = -1;
  return {
    id, name, available: !!course,
    blurb: course ? (course.distance / 1000).toFixed(1) + ' km · ' + course.gates.length + ' checkpoints · ' +
      (id === 'fortRun' ? 'Raj Vihar to Konda Reddy Fort' : 'Bus stand to railway station') : 'Course unavailable',
    setup(players) {
      return { roles: {}, scores: Object.fromEntries(players.map(p => [p, 0])), data: { times: {} } };
    },
    startSpot(player, _s, ctx) {
      retryAt = 0;
      lastGate = -1;
      return course!.starts[ctx.slotOf(player) % course!.starts.length];
    },
    holdMs: () => 0,
    tick(s, ctx, claim) {
      const index = s.scores[ctx.myId];
      const gate = course?.gates[index], pos = ctx.posOf(ctx.myId);
      const now = performance.now();
      if (!gate || !pos || (index === lastGate && now < retryAt)) return;
      if (Math.hypot(pos.x - gate.x, pos.z - gate.z) <= 18) {
        lastGate = index;
        retryAt = now + 600;
        claim({ kind: 'gate', index });
      }
    },
    claim(s, player, claim, ctx) {
      const index = s.scores[player];
      const gate = course?.gates[index], pos = ctx.posOf(player);
      if (!gate || !pos || claim.kind !== 'gate' || claim.index !== index ||
          Math.hypot(pos.x - gate.x, pos.z - gate.z) > 42) return false;
      s.scores[player] = index + 1;
      if (index + 1 === course!.gates.length) {
        s.data.times = { ...(s.data.times as Record<string, number>), [player]: Math.round(s.elapsedMs) };
      }
      return true;
    },
    done: (s, ctx) => s.players.every(p => !ctx.present(p) || finishTime(s, p) !== undefined),
    finish() {},
    hud(s, me, _ctx, elapsed) {
      const time = finishTime(s, me);
      if (time !== undefined) return { role: 'Finished · ' + raceClock(time), goal: 'Waiting for the field' };
      const index = s.scores[me];
      const gate = course?.gates[index];
      if (!course || !gate) return { goal: name };
      const label = index === course.gates.length - 1 ? 'Finish line' : 'Checkpoint ' + (index + 1);
      return { role: name + ' · ' + raceClock(elapsed), goal: label + ' / ' + course.gates.length,
        target: { ...gate, label }, beacon: true };
    },
    isPolice: () => false,
  };
}
