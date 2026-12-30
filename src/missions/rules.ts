import type { Arc, RoadGraph } from '../ai/graph';
import type { CollisionWorld } from '../map/collision';
import type { MapData, Pt } from '../map/types';
import { standSpot } from '../ai/standSpot';

// The optional missions of the Old City (task A.7c): what they pay, how long they take and where
// they go. Nothing here is ever needed for the boss (Bunny: "Let them roam"). Pure, tested in
// tests/missions.test.ts; missions.ts plays them.

export type MissionId = 'race' | 'delivery' | 'rescue' | 'thief';

/** Not offered yet: catching the thief starts with the SP's phone call, whose voice is not recorded. */
export const HELD_MISSIONS: readonly MissionId[] = ['thief'];

/** Kasulu. A meal pays its price, and up to `tip` more while it is hot. */
export const MISSION_PAY = { race: 200, meal: 40, tip: 40, rescue: 150, thief: 200 } as const;

/** Around the fort: where the racer looks for you and the meals go. */
export const OLD_CITY_M = 900;
export const MEALS = 3;
/** The auto driver holds out this long. */
export const RESCUE_S = 75;

export const lengthOf = (pts: readonly Pt[]): number => {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
};

/** A line moved to the left of the way it goes (India drives on the left). */
export function leftOf(pts: readonly Pt[], off: number): Pt[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] + (dz / l) * off, p[1] - (dx / l) * off];
  });
}

export interface OnLine {
  /** metres left to the end */
  left: number;
  /** how far off the line */
  off: number;
  /** the point on it, and the next point of the line after it */
  x: number;
  z: number;
  i: number;
}

/** Where (x, z) is along a line: at the point of it that is nearest. */
export function leftOn(line: readonly Pt[], x: number, z: number): OnLine {
  const best: OnLine = { left: 0, off: Infinity, x, z, i: line.length };
  let after = 0;
  for (let i = line.length - 1; i > 0; i--) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, l = Math.hypot(dx, dz);
    const t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))) : 0;
    const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(x - px, z - pz);
    if (d < best.off) Object.assign(best, { off: d, left: after + (1 - t) * l, x: px, z: pz, i });
    after += l;
  }
  return best;
}

/** Main roads first, never against a one-way road if there is another way. */
const wide = (graph: RoadGraph) => (a: Arc): number => (graph.map.roads[a.road].width >= 7 ? 1 : 1.8) * (a.legal ? 1 : 4);

export function roadWay(graph: RoadGraph, x: number, z: number, tx: number, tz: number): Pt[] | null {
  const from = graph.nearest(x, z, 200), to = graph.nearest(tx, tz, 200);
  return from && to ? graph.path(from, to, 12000, wide(graph)) : null;
}

const RACE_LEN: readonly [number, number] = [1000, 2300];

/** Which way a line sets off. */
const startWay = (l: readonly Pt[]): number => {
  let i = 1;
  while (i < l.length - 1 && Math.hypot(l[i][0] - l[0][0], l[i][1] - l[0][1]) < 12) i++;
  return Math.atan2(l[i][0] - l[0][0], l[i][1] - l[0][1]);
};

/** Where a race from here ends, and the way there: ahead of you (`heading`) if there is one. */
export function raceCourse(graph: RoadGraph, x: number, z: number, heading: number, random: () => number): Pt[] | null {
  const { nodes } = graph.map.graph, ok: number[] = [];
  nodes.forEach(([nx, nz], i) => {
    const d = Math.hypot(nx - x, nz - z);
    if (d > 650 && d < 1300 && graph.out[i].some((a) => a.legal && graph.map.roads[a.road].width >= 7)) ok.push(i);
  });
  let back: Pt[] | null = null;
  for (let k = 0; k < 14 && ok.length; k++) {
    const [tx, tz] = nodes[ok[Math.floor(random() * ok.length)]], line = roadWay(graph, x, z, tx, tz);
    const len = line ? lengthOf(line) : 0;
    if (!line || len < RACE_LEN[0] || len > RACE_LEN[1] || len > Math.hypot(tx - x, tz - z) * 2) continue;
    if (Math.cos(startWay(line) - heading) > 0) return line;
    back ??= line;
  }
  return back;
}

/** How fast the rival drives: `top` is your vehicle's top speed, `lead` how far you are ahead of him (m). */
export const rivalPace = (top: number, lead: number): number => top * Math.max(0.42, Math.min(0.85, 0.6 + lead / 400));

export interface MealStop {
  x: number;
  z: number;
  /** seconds until the meal is cold */
  time: number;
}

/** Three doors in the Old City, one after another. */
export function mealStops(map: MapData, graph: RoadGraph, world: CollisionWorld, x: number, z: number, random: () => number): MealStop[] | null {
  const fort = map.landmarks.find((l) => l.id === 'fort'), out: MealStop[] = [];
  if (!fort) return null;
  let at = { x, z };
  for (let k = 0; k < 60 && out.length < MEALS; k++) {
    const a = random() * Math.PI * 2, d = 220 + random() * 260;
    const p = standSpot(graph, world, at.x + Math.sin(a) * d, at.z + Math.cos(a) * d, 0.6, random, (px, pz) => Math.hypot(px - fort.x, pz - fort.z) < OLD_CITY_M);
    if (!p || Math.hypot(p.x - at.x, p.z - at.z) < 150 || out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 120)) continue;
    const line = roadWay(graph, at.x, at.z, p.x, p.z), len = line ? lengthOf(line) : Infinity;
    if (len > 1100) continue;
    out.push({ ...p, time: Math.round(20 + len / 8) });
    at = p;
  }
  return out.length === MEALS ? out : null;
}

/** What a meal pays with this much of its time left (0 to 1). */
export const mealPay = (left: number): number => MISSION_PAY.meal + Math.round(MISSION_PAY.tip * Math.max(0, Math.min(1, left)));
