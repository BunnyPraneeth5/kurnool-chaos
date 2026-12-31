import type { RoadGraph } from '../ai/graph';
import { standSpot } from '../ai/standSpot';
import type { CollisionWorld } from '../map/collision';
import { makeRng } from '../util/rng';
import { areaCentre, type AreaId } from '../world/areas';
import { PLACE_R, type FightCity } from './fight';
import type { Spot } from './types';

/** Places to start and come back in one area: enough for ten fighters to choose from. */
export const SPOTS = 18;
const GAPS = [11, 7, 4];
const ENOUGH = 12;
/** The middle may move this far from the landmark if there is no ground to stand on (the river's is in the water). */
const MOVE_M = 480;

/**
 * Where the fights happen: free ground beside the roads round an area's landmark, found the same
 * way on every phone (its own row of random numbers).
 */
export function fightCity(graph: RoadGraph, world: CollisionWorld): FightCity {
  const known = new Map<AreaId, { mid: { x: number; z: number }; spots: Spot[] }>();
  const look = (mid: { x: number; z: number }): Spot[] => {
    const rand = makeRng(977), out: Spot[] = [];
    for (const gap of GAPS) for (let i = 0; i < 240 && out.length < SPOTS; i++) {
      const a = rand() * Math.PI * 2, r = 12 + Math.sqrt(rand()) * (PLACE_R - 12);
      const p = standSpot(graph, world, mid.x + Math.sin(a) * r, mid.z + Math.cos(a) * r, 0.7, rand);
      if (!p || Math.hypot(p.x - mid.x, p.z - mid.z) > PLACE_R || out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < gap)) continue;
      out.push({ ...p, heading: Math.atan2(mid.x - p.x, mid.z - p.z) });
    }
    return out;
  };
  const of = (area: AreaId): { mid: { x: number; z: number }; spots: Spot[] } => {
    const had = known.get(area);
    if (had) return had;
    const c = areaCentre(graph.map, area, 0);
    for (let r = 0; r <= MOVE_M; r += 60) for (let k = 0; k < (r ? 12 : 1); k++) {
      const mid = { x: c.x + Math.sin((k * Math.PI) / 6) * r, z: c.z + Math.cos((k * Math.PI) / 6) * r };
      const spots = look(mid);
      if (spots.length < ENOUGH) continue;
      const found = { mid, spots };
      known.set(area, found);
      return found;
    }
    throw new Error(`Fight: no free ground in "${area}"`);
  };
  return { centre: (area) => of(area).mid, spots: (area) => of(area).spots };
}
