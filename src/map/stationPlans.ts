import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { Sheet } from '../police/kit';
import { policeFine } from '../police/fleet';
import { fromPlot, type StationSite } from '../police/sites';
import { stationPlan, type StationPlan } from '../police/stations';

// The police stations on this map (A.15b): made once, for the walls and for the drawing.

export interface PlacedStation {
  site: StationSite;
  plan: StationPlan;
  /** the building stands level at this height */
  y: number;
}

const made = new WeakMap<MapData, { list: PlacedStation[]; sheet: Sheet }>();

export function stationsOf(map: MapData): { list: PlacedStation[]; sheet: Sheet } {
  let hit = made.get(map);
  if (!hit) {
    const sheet = new Sheet(1024, 1024), fine = policeFine();
    const list = (map.stations ?? []).map((site) => {
      const plan = stationPlan(site, sheet, fine);
      return { site, plan, y: groundY(...fromPlot(site, ...plan.foot)) };
    });
    made.set(map, (hit = { list, sheet }));
  }
  return hit;
}

export function stationWalls(map: MapData): { pts: Pt[]; lo: number; hi: number; h: number; step?: true }[] {
  return stationsOf(map).list.flatMap(({ site, plan }) => plan.solids.map((s) => {
    const pts = s.pts.map((p) => fromPlot(site, ...p)), g = pts.map((p) => groundY(...p));
    return { pts, lo: Math.min(...g) - 1, hi: Math.max(...g) + s.h, h: s.h, step: s.step };
  }));
}

export function stationFloors(map: MapData): { ring: Pt[]; y: number }[] {
  return stationsOf(map).list.flatMap(({ site, plan, y }) => plan.floors.map((f) => ({
    ring: ([[f.x0, f.z0], [f.x1, f.z0], [f.x1, f.z1], [f.x0, f.z1]] as Pt[]).map((p) => fromPlot(site, ...p)), y: y + f.y,
  })));
}

/** The outline of each building (the first solid of its plan), for the soft shade round it. */
export function stationShells(map: MapData): { pts: Pt[]; h: number }[] {
  return stationsOf(map).list.map(({ site, plan }) => ({ pts: plan.solids[0].pts.slice(0, 4).map((p) => fromPlot(site, ...p)), h: plan.solids[0].h }));
}
