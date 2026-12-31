import type { MapData, Pt } from '../map/types';
import { groundY } from '../map/terrain';
import { Kit, Sheet } from '../police/kit';
import { policeFine } from '../police/fleet';
import { fromPlot } from '../police/sites';
import type { StationPlan } from '../police/stations';
import type { CivicId, CivicSite } from './sites';
import { HOSPITALS } from './hospitals';
import { OFFICES } from './offices';
import { SCHOOLS } from './schools';

// The hospitals, government buildings, schools and colleges on this map. Each is one function that
// makes what is drawn and what is solid from the same list, like the police stations. What is solid
// is worked out when the map is loaded; the shapes only when you come near (see meshes.ts), so 27
// buildings cost nothing while they are far away.

/** Drawn with the police kit: `house` stands level, `yard` follows the ground. Plot: x to the left as the building looks at the road, z 0 at the front edge and going back along -z. */
export interface CivicPlan extends Pick<StationPlan, 'house' | 'yard' | 'solids' | 'floors' | 'jeeps' | 'bikes' | 'foot'> {
  /** the house's floor is this high over the ground in front of it (m): draw steps or a plinth */
  rise: number;
  /** walls of the house go down to here, so a slope never shows a gap (a negative height) */
  deep: number;
}
export type Builder = (p: CivicPlan, s: CivicSite) => void;

const BUILDERS: Record<CivicId, Builder> = { ...HOSPITALS, ...OFFICES, ...SCHOOLS };

/** Takes the same calls and draws nothing: for the walls only. */
class BlankKit extends Kit {
  override add(): this { return this; }
  override box(): this { return this; }
  override bar(): this { return this; }
  override drum(): this { return this; }
  override ball(): this { return this; }
  override ring(): this { return this; }
  override side(): this { return this; }
  override flare(): this { return this; }
  override wheel(): this { return this; }
  override sign(): this { return this; }
  override signs(): this { return this; }
  override words(): this { return this; }
}

/** The house stands level: at the ground in front, or a little under the highest ground on the plot. */
const BURIED_M = 0.7;

/** The floor's height, and how far the walls go down. */
function level(s: CivicSite, foot: readonly [number, number]): { y: number; rise: number; deep: number } {
  const [w, d] = s.plot, g: number[] = [];
  for (let x = -w / 2; x <= w / 2; x += w / 8) for (let z = 0; z >= -d; z -= d / 6) g.push(groundY(...fromPlot(s, x, z)));
  const front = groundY(...fromPlot(s, ...foot)), y = Math.max(front, Math.max(...g) - BURIED_M);
  return { y, rise: y - front, deep: Math.min(...g) - y - 0.6 };
}

/** What stands on a plot, with these two kits. */
function draw(s: CivicSite, kit: () => Kit): { plan: CivicPlan; y: number } {
  // The middle of the plot decides the height; builders may name a better spot in front of their door.
  const { y, rise, deep } = level(s, [0, -s.plot[1] * 0.25]);
  const plan: CivicPlan = { house: kit(), yard: kit(), solids: [], floors: [], jeeps: [], bikes: [], foot: [0, -s.plot[1] * 0.25], rise, deep };
  BUILDERS[s.id](plan, s);
  return { plan, y };
}

export interface PlacedCivic {
  site: CivicSite;
  y: number;
  solids: CivicPlan['solids'];
}

const made = new WeakMap<MapData, PlacedCivic[]>();
export function civicOf(map: MapData): PlacedCivic[] {
  let hit = made.get(map);
  if (!hit) {
    const none = new Sheet(32, 32);
    made.set(map, (hit = (map.civic ?? []).map((site) => {
      const { plan, y } = draw(site, () => new BlankKit(none, false, 1, true));
      return { site, y, solids: plan.solids };
    })));
  }
  return hit;
}

/** The writing on one building (px); one picture each, made when it is first drawn. */
const SHEET: [number, number] = [1024, 512];
/** Pixels for a metre of writing. */
const SHARP = 64;

/** The shapes of one building. */
export function civicShapes(site: CivicSite): { plan: CivicPlan; y: number; sheet: Sheet } {
  const sheet = new Sheet(...SHEET), fine = policeFine();
  return { ...draw(site, () => new Kit(sheet, fine, SHARP, true)), sheet };
}

export function civicWalls(map: MapData): { pts: Pt[]; lo: number; hi: number; h: number; step?: true }[] {
  return civicOf(map).flatMap(({ site, solids }) => solids.map((s) => {
    const pts = s.pts.map((p) => fromPlot(site, ...p)), g = pts.map((p) => groundY(...p));
    return { pts, lo: Math.min(...g) - 1, hi: Math.max(...g) + s.h, h: s.h, step: s.step };
  }));
}

/** The outline of each building (the first solid of its plan), for the soft shade round it. */
export function civicShells(map: MapData): { pts: Pt[]; h: number }[] {
  return civicOf(map).map(({ site, solids }) => ({ pts: solids[0].pts.slice(0, 4).map((p) => fromPlot(site, ...p)), h: solids[0].h }));
}
