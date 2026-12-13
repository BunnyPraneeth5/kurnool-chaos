import type { MapData, Pt } from './types';
import grounds from './transportGrounds.json';

export interface TerminalSpan {
  x: number;
  z: number;
  width: number;
  angle: number;
  point(across: number, out: number): Pt;
}

export function terminalSpan(a: Pt, b: Pt): TerminalSpan {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const width = Math.hypot(dx, dz);
  const ux = dx / width, uz = dz / width;
  const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
  return { x, z, width, angle: Math.atan2(-uz, ux), point: (across, out) => [x + ux * across - uz * out, z + uz * across + ux * out] };
}

// The hall fronts north. The three boarding sections face the outside of the courtyard,
// toward the mapped APSRTC Bus Station Inner Road (OSM way 481804273).
const HALL: Pt[] = [[788,-1746],[803,-1738],[843,-1743],[862,-1751],[878,-1737],[863,-1719],[804,-1714],[773,-1728]];
const FORECOURT: Pt[] = [[765,-1745],[788,-1759],[862,-1766],[881,-1758],[889,-1735],[855,-1727],[787,-1726]];
const COURTYARD: Pt[] = [[790,-1703],[813,-1721],[864,-1719],[875,-1697],[851,-1676],[816,-1672]];
const APRON = grounds.busApron as Pt[];
const WINGS = [
  terminalSpan([776,-1710], [814,-1670]),
  terminalSpan([814,-1670], [851,-1668]),
  terminalSpan([851,-1668], [886,-1718]),
];
const FRONT = terminalSpan([843,-1743],[803,-1738]);
export const BUS_WING_DEPTH = 8.3;
export const BUS_PIER_SIZE = 0.44;
export const BUS_BAYS_PER_WING = 6;
export const BUS_HALL_PIERS = [[786,-1734],[797,-1738],[805,-1735],[818,-1737],[831,-1738],[844,-1740],[856,-1743],[868,-1737],[860,-1725],[843,-1724],[824,-1723],[806,-1720],[791,-1725]] as Pt[];
export const BUS_BENCHES = [[810,-1730],[820,-1731],[832,-1732],[845,-1734],[833,-1726],[847,-1727]] as Pt[];
export const BUS_PLAZA_PLANTERS = [[-17.5, 16], [20, 10.5]] as Pt[];

// Open aisles between the glazed screens lead from the main hall to all three wings.
export const concourse = {
  roof: [[784,-1724],[860,-1721],[877,-1714],[848,-1674],[816,-1676],[784,-1710]] as Pt[],
  screens: [[815,-1709],[835,-1709],[855,-1709],[815,-1696],[835,-1696],[855,-1696]] as Pt[],
  posts: [[797,-1711],[824,-1682],[844,-1682],[866,-1710]] as Pt[],
  seats: [815,835,855].flatMap(x => [[x,-1707.7],[x,-1697.3]] as Pt[]),
  planters: [[805,-1703],[821,-1691],[847,-1691],[861,-1703]] as Pt[],
};

export function busShelter(map: MapData) {
  if (!map.landmarks?.some((l) => l.id === 'busstand') || !map.roads.some((road) => road.id === 481804273)) return null;
  return { hall: HALL, forecourt: FORECOURT, courtyard: COURTYARD, apron: APRON, wings: WINGS, front: FRONT };
}

export function bayAcross(wing: TerminalSpan, index: number): number {
  return -wing.width / 2 + wing.width * index / BUS_BAYS_PER_WING;
}

export function busParking(map: MapData): { point: Pt; heading: number }[] {
  const terminal = busShelter(map);
  if (!terminal) return [];
  return [[1, 1], [1, 4], [2, 2], [2, 4]].map(([section, bay]) => {
    const wing = terminal.wings[section];
    return { point: wing.point(bayAcross(wing, bay + 0.5), 7.3), heading: wing.angle };
  });
}

export function busShelterWalls(map: MapData): Pt[][] {
  const terminal = busShelter(map);
  if (!terminal) return [];
  const outline = (point: (x: number, z: number) => Pt, x: number, z: number, w: number, d = w): Pt[] => {
    const l = w / 2, h = d / 2;
    return [point(x-l,z-h),point(x+l,z-h),point(x+l,z+h),point(x-l,z+h),point(x-l,z-h)];
  };
  const identity = (x: number, z: number): Pt => [x, z];
  const out = BUS_HALL_PIERS.map(([x, z]) => outline(identity, x, z, 0.66));
  for (const [x,z] of BUS_BENCHES) out.push(outline(identity, x, z, 2.8, 0.62));
  if (map.pilot?.landmark === 'busstand') {
    for (const [x,z] of concourse.screens) out.push(outline(identity,x,z,11,0.36));
    for (const [x,z] of concourse.posts) out.push(outline(identity,x,z,0.55));
    for (const [x,z] of concourse.seats) out.push(outline(identity,x,z,2.8,0.62));
    for (const [x,z] of concourse.planters) out.push(outline(identity,x,z,2));
    for (const [x, z] of BUS_PLAZA_PLANTERS) out.push(outline(terminal.front.point, x, z, 2.5));
  }
  for (const wing of terminal.wings) {
    for (let k = 0; k <= BUS_BAYS_PER_WING; k += 2) {
      for (const z of [-1.3, -6.8]) out.push(outline(wing.point, bayAcross(wing, k), z, BUS_PIER_SIZE));
    }
  }
  return out;
}
