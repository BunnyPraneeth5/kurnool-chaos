import type { MapData, Pt } from '../map/types';
import { groundY } from '../map/terrain';
import { Kit, Sheet } from '../police/kit';
import { policeFine } from '../police/fleet';
import { fromPlot } from '../police/sites';
import type { StationPlan } from '../police/stations';
import type { CivicId, CivicSite } from './sites';
import type { Look } from '../people/figure';
import type { Patch } from './wear';
import type { VehicleType } from '../vehicles/params';
import { level } from './level';
import { HOSPITALS } from './hospitals';
import { theatres } from './theatres';
import { emergency, motherChild, wards } from './emergency';
import { anatomy, collegeParking, labs, lectureHalls, readingRoom, sportsCentre, sportsGround, studentCentre } from './collegeBlocks';
import { childrensBlock, isolation, kitchen, medicineShops, mindCare, mortuary, restHouse, southWall } from './hospitalBlocks';
import { boysHostel3, boysHostel4, boysHostels, doctorsHouses, girlsHostel1, girlsHostel2, staffQuartersA, staffQuartersB, staffQuartersC } from './campusHomes';
import { collegeOffice, collegeWall, medicalCollege } from './medicalCollege';
import { hospitalGarden, hospitalWall } from './campusGround';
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
  /** stains, cracks and posters, drawn only when you are near (civic/wear.ts) */
  marks: Patch[];
  /** people who always stand there, and the way they look */
  people: { look: Look; x: number; z: number; turn: number }[];
  /** vehicles you can take, and the way they stand (civic/vehicles.ts) */
  take?: { type: VehicleType; x: number; z: number; turn: number }[];
  /** old paint: how far its colours have gone towards dust (0 to 1) */
  dust?: number;
}
export type Builder = (p: CivicPlan, s: CivicSite) => void;

const BUILDERS: Record<CivicId, Builder> = { ...HOSPITALS, theatres, hospitalWall, hospitalGarden, emergency, motherChild, wards, medicalCollege, collegeWall, collegeOffice, lectureHalls, anatomy, labs, studentCentre, readingRoom, sportsCentre, sportsGround, collegeParking, childrensBlock, mindCare, isolation, mortuary, kitchen, restHouse, medicineShops, southWall, staffQuartersA, staffQuartersB, staffQuartersC, girlsHostel1, girlsHostel2, boysHostels, boysHostel3, boysHostel4, doctorsHouses, ...OFFICES, ...SCHOOLS };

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

/** What stands on a plot, with these two kits. */
function draw(s: CivicSite, kit: () => Kit): { plan: CivicPlan; y: number } {
  // The middle of the plot decides the height; builders may name a better spot in front of their door.
  const [w, d] = s.plot, { y, rise, deep } = level(s, -w / 2, w / 2, -d, 0, [0, -d * 0.25]);
  const plan: CivicPlan = { house: kit(), yard: kit(), solids: [], floors: [], jeeps: [], bikes: [], foot: [0, -d * 0.25], rise, deep, marks: [], people: [] };
  BUILDERS[s.id](plan, s);
  return { plan, y };
}

export interface PlacedCivic {
  site: CivicSite;
  y: number;
  solids: CivicPlan['solids'];
  people: CivicPlan['people'];
  take: NonNullable<CivicPlan['take']>;
}

const made = new WeakMap<MapData, PlacedCivic[]>();
export function civicOf(map: MapData): PlacedCivic[] {
  let hit = made.get(map);
  if (!hit) {
    const none = new Sheet(32, 32);
    made.set(map, (hit = (map.civic ?? []).map((site) => {
      const { plan, y } = draw(site, () => new BlankKit(none, false, 1, true));
      return { site, y, solids: plan.solids, people: plan.people, take: plan.take ?? [] };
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
