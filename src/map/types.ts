import type { StationSite } from '../police/sites';
import type { CivicSite } from '../civic/sites';
// Shape of public/map/kurnool.json. Keep in sync with docs/ARCHITECTURE.md and scripts/osm/build.mjs.
// Units are metres. X = east, Z = south. Polygons are open rings.
import type { TerrainMeta } from './terrain';

export type Pt = [number, number];

export interface Rect {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export interface Road {
  id: number;
  kind: string;
  width: number;
  oneway: boolean;
  bridge: boolean;
  tunnel?: true;
  pts: Pt[];
  lift?: number[]; // flyovers and their ramps: metres above the ground at each point
  sidewalks?: (1 | -1)[]; // right = 1, left = -1, relative to game point order
  cityWalks?: true; // those footpaths are ours, only built where there are houses
  carriageway?: string; // mapped divided corridor's ref or name
  lanes?: number;
  reviewed?: true; // surveyed transport corridor, with no generated gameplay obstructions
  traffic?: 'main' | 'none'; // untagged roads use ordinary traffic density
  divider?: true;
  roundabout?: true;
  pilot?: true; // Bus Stand standard street design
}

export interface GraphEdge {
  a: number;
  b: number;
  road: number;
  len: number;
  i0: number;
  i1: number;
}

export interface Building {
  pts: Pt[];
  holes?: Pt[][];
  h: number;
  kind?: string;
  style: number; // see STYLE in buildingStyle.ts
  gate?: number; // colony houses: compound wall with the gate on this side of the box (0..3)
  hub?: string;
}

/** A building as stored in the file: p = [x0, z0, dx1, dz1, ...] in whole decimetres, k = kind, s = style, w = gate side. */
export interface PackedBuilding {
  p: number[];
  holes?: number[][];
  h: number;
  k?: string;
  s?: number;
  w?: number;
  hub?: string;
}

export interface Landmark {
  id: string;
  nameEn: string;
  nameTe: string;
  type: string;
  x: number;
  z: number;
  pts?: Pt[];
}

/** A railway track run. Bridges over water are drawn high on piers; other bridges stay at ground level. */
export interface RailRun {
  pts: Pt[];
  bridge?: boolean;
  overWater?: boolean;
  electric?: boolean;
  service?: string;
  y?: number[]; // track bed height at each point (the undug ground; it bridges underpasses)
}

/** A river or canal centreline (OSM has no outline for it). Canal water is also in `water` (not aqueducts or culverts); rivers are a sandy bed with satellite water outlines on top. */
export interface Waterway {
  pts: Pt[];
  w: number;
  kind: 'river' | 'canal';
  name?: string;
  part?: 'aqueduct' | 'culvert';
}

/** A temple (h), mosque (m) or church (c): box centre, heading of the box's w side (forward = (sin a, cos a)), size. */
export interface Worship {
  x: number;
  z: number;
  a: number;
  w: number;
  d: number;
  r: 'h' | 'm' | 'c';
  name?: string;
  nameTe?: string;
}

/** Street details (task K.3). Flat arrays are in whole decimetres. */
export interface Props {
  poles: number[][]; // wired runs: [x0, z0, dx1, dz1, ...]
  trees: number[]; // [x, z, ...]
  hoardings: number[]; // [x, z, headingDeg, ...], heading = the way the board faces
  worship: Worship[];
  autoStands: number[]; // [x, z, headingDeg, count, ...], autos parked along the heading
  crossings: { x: number; z: number; a: number; hw: number }[]; // OSM level crossings: point, road heading, road half width
  platforms: { pts: Pt[]; roof: boolean; roofOnly?: true }[]; // ground platforms and separately mapped shelters
  boundaryWays?: { id: number; pts: Pt[]; kind: 'wall' | 'fence'; h: number }[];
  boundaryGates?: { at: Pt; w: number }[];
  canopies?: { id: number; pts: Pt[]; posts: Pt[]; clearance: number }[];
  bumps?: number[]; // speed breakers (R.3): [x, z, headingDeg, halfWidth, ...] in decimetres
}

/**
 * Street corners from the map build (scripts/osm/corners.mjs). `spots` = [x, z, r]: inside these
 * circles the kerb runs along `kerbs` (outside is on the (-dz, dx) side) instead of beside each road.
 */
export interface Corners {
  spots: [number, number, number][];
  kerbs: Pt[][];
  /** asphalt in the rounded corners */
  fills: Pt[][];
  /** gardens in the middle of circles */
  islands: Pt[][];
}

export interface MapData {
  version: 2;
  center: { lat: number; lon: number };
  bounds: Rect;
  playArea: Rect;
  roads: Road[];
  graph: { nodes: Pt[]; edges: GraphEdge[] };
  buildings: Building[];
  water: { pts: Pt[]; holes?: Pt[][] }[]; // holes = islands
  parks: { pts: Pt[]; field?: boolean }[];
  corners?: Corners; // none on small test maps
  pedestrianWays?: { pts: Pt[]; width: number; kind: 'path' | 'sidewalk' | 'crossing' }[];
  stationFootbridge?: Pt[]; // OSM Kurnool City railway pedestrian overbridge
  busStops?: { name: string; nameTe?: string; x: number; z: number; road?: number; sign?: { x: number; z: number; a: number; shelter?: true } }[];
  cityPlaces?: { name: string; nameTe?: string; x: number; z: number; kind: 'park' | 'sport' | 'civic' | 'heritage' | 'transit' }[];
  rail: RailRun[];
  waterways: Waterway[];
  landmarks: Landmark[];
  pilot?: {
    landmark: string;
    radius: number;
    autoTaxi?: { x: number; z: number; name: string; canopy: { pts: Pt[]; posts: Pt[]; clearance: number } };
  };
  props: Props;
  market?: RoadsidePlace & { name: string; nameTe: string };
  cowStretch?: Pt[];
  ramps?: (RoadsidePlace & { length: number; height: number })[];
  foodStalls?: (RoadsidePlace & { kind: 'tea' | 'tiffin' | 'meals'; name: string; nameTe: string })[];
  /** The villas' gate (N.2, an invented place); the plan is in src/map/villas.ts. */
  villas?: { x: number; z: number };
  /** The Old City boss's palace (A.7, an invented place): its middle and the way its gate faces; the plan is in src/map/palace.ts. */
  palace?: { x: number; z: number; heading: number };
  parkedScenery?: { kind: 'bicycle' | 'bullockCart' | 'suv'; x: number; z: number; a: number }[];
  terrain: TerrainMeta; // ground heights grid in a separate file (public/map/terrain.bin)
  /** Public police station roadside spots (FC.1). */
  police?: { name: string; nameTe?: string; x: number; z: number; a: number }[];
  /** Where their buildings stand (A.15b); made when the map is loaded (src/police/sites.ts). */
  stations?: StationSite[];
  /** Where the hospitals, government buildings, schools and colleges stand; made when the map is loaded (src/civic/sites.ts). */
  civic?: CivicSite[];
  /** the ten hospitals (task M.7): where players get up when their health runs out */
  hospitals?: { name: string; nameTe?: string; x: number; z: number; a: number }[];
  spawn: { x: number; z: number; heading: number };
  meta: { osmBase: string; overtureRelease?: string; credit: string };
}

export interface RoadsidePlace {
  x: number;
  z: number;
  heading: number;
}
