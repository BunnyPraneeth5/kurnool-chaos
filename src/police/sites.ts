import type { Building, MapData, Pt } from '../map/types';
import { pointInRing } from '../util/rng';

// Where the 8 police stations stand (A.15b). Each has a plot beside its place on the map: the
// middle of the plot's front edge and the way it looks at the road. When the map is loaded the
// houses, trees and the old roadside sign there make room, once, so that what is drawn, what is
// solid and what stands on the footpath all agree.

export type StationStyle = 'town' | 'bungalow' | 'lane';

export interface StationLook {
  wall: number;
  trim: number;
  band: number;
}

interface Place {
  /** in the station's name on the map */
  at: string;
  style: StationStyle;
  /** the plot's front middle from the map's spot (m), and the turn from the way that looks (degrees) */
  move: Pt;
  turn: number;
  /** along the road, and back from it (m) */
  plot: Pt;
  look: StationLook;
  kind?: 'traffic' | 'women';
}

const PLACES: readonly Place[] = [
  { at: 'One Town', style: 'town', move: [11, 6], turn: 90, plot: [22, 18], look: { wall: 0xf0dcb0, trim: 0xf7f2e4, band: 0xa8433a } },
  { at: 'Two Town', style: 'town', move: [-2.4, 7.5], turn: -2, plot: [21, 22], look: { wall: 0xf0cfc0, trim: 0xf8efe2, band: 0x9a5a50 } },
  { at: 'Four Town', style: 'town', move: [-17, 2], turn: 0, plot: [24, 22], look: { wall: 0xd5e3dc, trim: 0xf6f5ea, band: 0x2f6e6a } },
  { at: 'Rural', style: 'bungalow', move: [2.1, 0.1], turn: 0, plot: [17, 15], look: { wall: 0xeec56c, trim: 0xfaf5e6, band: 0x8f3a2c } },
  { at: 'Taluk', style: 'bungalow', move: [-2, -2], turn: 0, plot: [14, 12], look: { wall: 0xe9ddc0, trim: 0xfaf5e6, band: 0x54704a } },
  { at: 'Three Town', style: 'lane', move: [-9, -1], turn: 0, plot: [11, 15], look: { wall: 0xf3f4f3, trim: 0xd9dee4, band: 0x2a5bb0 } },
  { at: 'Traffic', style: 'lane', move: [14.9, 16.0], turn: 86, plot: [11, 15], look: { wall: 0xf6f3e6, trim: 0xe3dfd2, band: 0x33475f }, kind: 'traffic' },
  { at: 'Women', style: 'lane', move: [10, 10], turn: -30, plot: [11, 15], look: { wall: 0xfaeef0, trim: 0xf3dbe2, band: 0xb03a72 }, kind: 'women' },
];

export interface StationSite extends Pick<Place, 'style' | 'plot' | 'look' | 'kind'> {
  name: string;
  /** for the small board: "Two Town" */
  short: string;
  /** the middle of the plot's front edge, and the way it looks */
  x: number;
  z: number;
  a: number;
}

/** A piece of ground with its front at a road: a station's, or one of the public buildings' (src/civic). */
export type Plot = Pick<StationSite, 'x' | 'z' | 'a' | 'plot'>;

/** From the plot (x to its left as it looks at the road, z towards the road) to the map. */
export function fromPlot(s: Plot, x: number, z: number): Pt {
  const c = Math.cos(s.a), n = Math.sin(s.a);
  return [s.x + x * c + z * n, s.z - x * n + z * c];
}
export function toPlot(s: Plot, X: number, Z: number): Pt {
  const dx = X - s.x, dz = Z - s.z, c = Math.cos(s.a), n = Math.sin(s.a);
  return [dx * c - dz * n, dx * n + dz * c];
}
/** Is a place on the plot, or within `margin` m of it? */
export function onPlot(s: Plot, X: number, Z: number, margin = 0): boolean {
  const [x, z] = toPlot(s, X, Z);
  return Math.abs(x) < s.plot[0] / 2 + margin && z < margin && z > -s.plot[1] - margin;
}

/** The gate of a town station: its middle and width. */
export const townGate = (s: Pick<StationSite, 'plot'>): Pt => [s.plot[0] / 2 - 4.6, 5.4];

/** Where you stand when you come out: in the gateway, looking at the road. */
function doorstep(s: StationSite): Pt {
  return s.style === 'town' ? fromPlot(s, townGate(s)[0], -1) : s.style === 'bungalow' ? fromPlot(s, 0, -1) : fromPlot(s, -1.5, -1.6);
}

function touches(b: Building, s: Plot): boolean {
  const [w, d] = s.plot, far = 120 + w + d;
  if (Math.abs(b.pts[0][0] - s.x) > far || Math.abs(b.pts[0][1] - s.z) > far) return false;
  if ([[0, -d / 2], [w / 2, 0], [-w / 2, 0], [w / 2, -d], [-w / 2, -d]].some(([x, z]) => pointInRing(...fromPlot(s, x, z), b.pts))) return true;
  return b.pts.some((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.4);
    for (let k = 0; k < n; k++) if (onPlot(s, p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n)) return true;
    return false;
  });
}

/** Trees this close to a plot go (their tops are about 2 m wide). */
const TREE_M = 2.5;

/** Makes room for the stations on a map just loaded, and moves their spots to their gates. */
export function placeStations(map: MapData): void {
  const sites: StationSite[] = [];
  for (const p of PLACES) {
    const at = map.police?.find((s) => s.name.includes(p.at));
    if (!at) continue; // a small test map
    const s: StationSite = { name: at.name, short: p.at, style: p.style, plot: p.plot, look: p.look, kind: p.kind, x: at.x + p.move[0], z: at.z + p.move[1], a: at.a + (p.turn * Math.PI) / 180 };
    sites.push(s);
    [at.x, at.z] = doorstep(s);
    at.a = s.a;
  }
  if (!sites.length) return;
  map.stations = sites;
  clearPlots(map, sites);
}

/** Takes the houses and trees off these plots. */
export function clearPlots(map: MapData, sites: readonly Plot[]): void {
  // The last house takes the place of one that goes: every other house keeps its number, and with
  // it its colour.
  for (let i = map.buildings.length - 1; i >= 0; i--) {
    if (!sites.some((s) => touches(map.buildings[i], s))) continue;
    const last = map.buildings.pop()!;
    if (i < map.buildings.length) map.buildings[i] = last;
  }
  const t = map.props.trees, kept: number[] = [];
  for (let i = 0; i < t.length; i += 2) if (!sites.some((s) => onPlot(s, t[i] / 10, t[i + 1] / 10, TREE_M))) kept.push(t[i], t[i + 1]);
  map.props.trees = kept;
}
