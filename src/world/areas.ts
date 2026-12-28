import type { MapData } from '../map/types';
import type { RoadIndex } from '../map/roadIndex';
import { spawnPoint } from '../net/spawn';
import { VILLAS_NAME, villaDoor } from '../map/villas';
import { makeRng } from '../util/rng';

// Where to start (task P.4). Solo players pick an area or the whole city on the start
// screen; in a room everyone votes in the lobby and the room starts in the winning area.
// A few rough areas round the landmarks for now; the real list comes in Phase V.

export const AREA_IDS = ['villas', 'city', 'rajvihar', 'oldcity', 'station', 'busstand', 'ccamp', 'river'] as const;
export type AreaId = (typeof AREA_IDS)[number];

export interface Area {
  id: AreaId;
  name: string;
  /** landmark the area is round (none for the whole city) */
  landmark?: string;
  blurb: string;
}

export const AREAS: Record<AreaId, Area> = {
  villas: { id: 'villas', name: VILLAS_NAME, blurb: 'Your front door by the river, outside the old city' },
  city: { id: 'city', name: 'Whole city', blurb: 'Anywhere on a main road' },
  rajvihar: { id: 'rajvihar', name: 'Raj Vihar', landmark: 'rajvihar', blurb: 'The busy centre circle' },
  oldcity: { id: 'oldcity', name: 'Old city & fort', landmark: 'fort', blurb: 'Konda Reddy Fort and narrow lanes' },
  station: { id: 'station', name: 'Railway station', landmark: 'station', blurb: 'Station road and the tracks' },
  busstand: { id: 'busstand', name: 'Bus stand', landmark: 'busstand', blurb: 'Buses, autos and NH44' },
  ccamp: { id: 'ccamp', name: 'C-Camp & hospital', landmark: 'ccamp', blurb: 'C-Camp circle and the hospital' },
  river: { id: 'river', name: 'Tungabhadra', landmark: 'bridge', blurb: 'The river bridge and the ghats' },
};

export function isArea(v: unknown): v is AreaId {
  return typeof v === 'string' && (AREA_IDS as readonly string[]).includes(v);
}

// A new name since the villas (N.2), so everyone starts there once; then the last pick is kept.
const STORE = 'kc-area2';

/** The solo player's last pick (the villas at first). */
export function savedArea(): AreaId {
  try {
    const v = localStorage.getItem(STORE);
    return isArea(v) ? v : 'villas';
  } catch {
    return 'villas';
  }
}

export function saveArea(id: AreaId): void {
  try {
    localStorage.setItem(STORE, id);
  } catch {
    // private mode: not remembered
  }
}

/** The area with the most votes; a tie goes to the one first in the list. Null with no votes. */
export function winningArea(votes: Record<string, string>): AreaId | null {
  const n = new Map<AreaId, number>();
  for (const v of Object.values(votes)) if (isArea(v)) n.set(v, (n.get(v) ?? 0) + 1);
  let best: AreaId | null = null;
  let bn = 0;
  for (const id of AREA_IDS) {
    const c = n.get(id) ?? 0;
    if (c > bn) {
      bn = c;
      best = id;
    }
  }
  return best;
}

const MAIN = /^(trunk|primary|secondary|tertiary)$/;

/** The middle of an area: its landmark, or for the whole city a main road picked by `seed`. */
export function areaCentre(map: MapData, id: AreaId, seed: number): { x: number; z: number; heading: number } {
  if (id === 'villas') return villaDoor(map, 0);
  const a = AREAS[id];
  const l = a.landmark ? map.landmarks.find((m) => m.id === a.landmark) : undefined;
  if (l) return { x: l.x, z: l.z, heading: map.spawn.heading };
  if (a.landmark) throw new Error(`Start area "${a.name}": landmark "${a.landmark}" is missing from the map`);
  const roads = map.roads.filter((r) => MAIN.test(r.kind) && !r.bridge && !r.lift && r.id !== -1 && r.pts.length > 1);
  if (!roads.length) return { ...map.spawn };
  const rand = makeRng(seed);
  const r = roads[Math.floor(rand() * roads.length)];
  const i = Math.min(r.pts.length - 2, Math.floor(rand() * (r.pts.length - 1)));
  const [x0, z0] = r.pts[i];
  const [x1, z1] = r.pts[i + 1];
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, heading: Math.atan2(x1 - x0, z1 - z0) };
}

/** Where this slot starts in an area: on a road round its middle, spread out by slot. */
export function areaStart(map: MapData, roads: RoadIndex, id: AreaId, slot: number, seed: number): { x: number; z: number; heading: number } {
  if (id === 'villas') return villaDoor(map, slot); // a door each: six villas, six players
  return spawnPoint(map, roads, slot, 30, areaCentre(map, id, seed));
}
