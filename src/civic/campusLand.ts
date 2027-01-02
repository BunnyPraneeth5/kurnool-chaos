import type { MapData, Pt } from '../map/types';
import { onPlot, toPlot, type Plot } from '../police/sites';
import { pointInRing } from '../util/rng';
import { dice } from './wear';

// The land of the hospital and the medical college (Hospital Side, step 7): the plain boxes that
// stood for its buildings go, and trees come, with the old neem and banyan trees in the middle.

/** What people call it. No gang owns it: a hospital is for everybody. */
export const AREA_NAME = 'Hospital Side';
/** The edge of the campus (© OpenStreetMap contributors, way 265165619), in metres on our map. */
export const EDGE: Pt[] = [[1666, -1526], [1656, -1575], [1646, -1575], [1642, -1577], [1641, -1591], [1741, -1625], [1810, -1625], [1855, -1630], [1871, -1638], [1947, -1680], [1986, -1683], [2114, -1694], [2124, -1631], [2138, -1543], [2079, -1541], [2083, -1488], [2156, -1486], [2166, -1468], [2164, -1346], [2151, -1155], [2146, -1054], [2144, -1030], [2144, -959], [2172, -892], [2183, -862], [2151, -853], [2155, -811], [2161, -771], [2216, -771], [2220, -683], [2076, -694], [2016, -716], [1943, -742], [1872, -762], [1795, -840], [1754, -890], [1729, -957], [1643, -1154], [1613, -1245], [1613, -1304], [1607, -1346], [1604, -1408], [1588, -1514]];
/** Where the old trees stand: the middle and the half widths. */
export const GROVE = { x: 1846, z: -1386, w: 78, d: 92 } as const;
/** How many trees, and how far they stay from each other, from roads and from plots (m). */
const OLD = 110, NEW = 190, APART = { grove: 9, rest: 13 }, ROAD_M = 3, PLOT_M = 4;

export const onCampus = (x: number, z: number): boolean => pointInRing(x, z, EDGE);
const inGrove = (x: number, z: number): boolean => ((x - GROVE.x) / GROVE.w) ** 2 + ((z - GROVE.z) / GROVE.d) ** 2 < 1;

/** The same trees on every phone: they are solid. */
export function plantCampus(map: MapData, sites: readonly Plot[]): void {
  // As in clearPlots: the last house takes the number of one that goes.
  for (let i = map.buildings.length - 1; i >= 0; i--) {
    const pts = map.buildings[i].pts, x = pts.reduce((m, p) => m + p[0], 0) / pts.length, z = pts.reduce((m, p) => m + p[1], 0) / pts.length;
    if (!onCampus(x, z)) continue;
    const last = map.buildings.pop()!;
    if (i < map.buildings.length) map.buildings[i] = last;
  }
  const ring = Array.from({ length: 28 }, (_, i): Pt => [GROVE.x + Math.cos((i / 28) * Math.PI * 2) * GROVE.w, GROVE.z + Math.sin((i / 28) * Math.PI * 2) * GROVE.d]);
  map.parks.push({ pts: [...ring, ring[0]], field: true }); // green ground; its trees are planted here
  const near = map.roads.filter((r) => r.pts.some(([x, z]) => x > 1500 && x < 2300 && z > -1780 && z < -600));
  const roadFree = (x: number, z: number): boolean => near.every((r) => r.pts.every((b, i) => {
    if (!i) return true;
    const a = r.pts[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) > r.width / 2 + ROAD_M;
  }));
  const r = dice(2027), here: Pt[] = [], trees = map.props.trees;
  for (let i = 0; i < trees.length; i += 2) if (trees[i] > 15000 && trees[i] < 23000 && trees[i + 1] > -17800 && trees[i + 1] < -6000) here.push([trees[i] / 10, trees[i + 1] / 10]);
  const plant = (want: number, gap: number, box: readonly [number, number, number, number], ok: (x: number, z: number) => boolean): void => {
    for (let n = 0, t = 0; n < want && t < want * 40; t++) {
      const x = Math.round((box[0] + r() * (box[1] - box[0])) * 10) / 10, z = Math.round((box[2] + r() * (box[3] - box[2])) * 10) / 10;
      if (!ok(x, z) || !onCampus(x, z) || here.some((q) => Math.hypot(q[0] - x, q[1] - z) < gap) || sites.some((s) => onPlot(s, x, z, PLOT_M)) || !roadFree(x, z)) continue;
      here.push([x, z]);
      trees.push(Math.round(x * 10), Math.round(z * 10));
      n++;
    }
  };
  plant(OLD, APART.grove, [GROVE.x - GROVE.w, GROVE.x + GROVE.w, GROVE.z - GROVE.d, GROVE.z + GROVE.d], inGrove);
  plant(NEW, APART.rest, [1588, 2220, -1694, -683], (x, z) => !inGrove(x, z));
}

/** The campus's old wall (m): along its edge, open at the roads and where a building has its own front. */
const WALL_H = 1.9;
/** Plots that look out over the edge at the main road and have their own front: no old wall for this far before and behind it (m). */
const OPEN_FRONTS: readonly string[] = ['hospitalWall', 'collegeWall', 'southWall', 'medicineShops'], FRONT_M = 30, BEHIND_M = 40;

/** These are reached from a road outside: a gap this wide (m) in front of their middle. */
const GAPS: readonly string[] = ['doctorsHouses', 'sportsGround', 'nursingCollege'], GAP_M = 14, GAP_FAR_M = 90;

/** The wall round Hospital Side, for map/borders.ts, which leaves roads, paths and buildings free. */
export function campusWalls(map: MapData): { id: number; pts: Pt[]; kind: 'wall'; h: number }[] {
  const fronts = (map.civic ?? []).filter((s) => OPEN_FRONTS.includes(s.id));
  if (!fronts.length) return []; // a small test map
  const ahead = (s: Plot, half: number, behind: number, far: number, [x, z]: Pt): boolean => { const [a, b] = toPlot(s, x, z); return Math.abs(a) < half && b > -behind && b < far; };
  const gaps = map.civic!.filter((s) => GAPS.includes(s.id));
  const open = (p: Pt): boolean => fronts.some((s) => ahead(s, s.plot[0] / 2 + 1, BEHIND_M, FRONT_M, p)) || gaps.some((s) => ahead(s, GAP_M / 2, 1, GAP_FAR_M, p));
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  const end = (): void => { if (run.length > 1) runs.push(run); run = []; };
  EDGE.forEach((a, i) => {
    const b = EDGE[(i + 1) % EDGE.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
    for (let k = 0; k < n; k++) {
      const p: Pt = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      if (open(p)) end();
      else run.push(p);
    }
  });
  if (run.length && !open(EDGE[0])) run.push(EDGE[0]);
  end();
  return runs.map((pts) => ({ id: 265165619, pts, kind: 'wall', h: WALL_H }));
}
