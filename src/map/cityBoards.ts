import type { MapData, Pt } from './types';
import { groundY, lowestGround } from './terrain';

// The big boards of the Old City (task A.7d, Bunny 2026-12-31): twelve show Sultan Bhai until you
// beat him, two show scores. Four stand where the map already had a billboard, ten are new. The
// spots were picked beside the main roads, clear of schools, police land, hospitals and places of
// worship; the old billboard beside the Government Jr. College is a score board for that reason.
// Drawn by cityBoardsMesh.ts; the posts are solid (props.ts).

export type BoardStyle = 'posts' | 'roof' | 'wall';

export interface CityBoard {
  x: number;
  z: number;
  /** the way it faces */
  deg: number;
  style: BoardStyle;
  shows: 'boss' | 'scores';
  /** stands in place of this map billboard */
  old?: true;
}

/** How wide the picture is; it is half as high. Painted walls are bigger, above the shop signs. */
export const boardWidth = (b: CityBoard): number => (b.style === 'wall' ? 7.4 : 6.4);
/** Half the way between the two posts, and how thick they are. */
export const POST_AT = 2.3, POST_W = 0.35;
/** Underside of the board: over the ground on posts, over the roof, over the ground on a wall. */
const UNDER: Record<BoardStyle, number> = { posts: 4, roof: 0.9, wall: 3.6 };

const BOARDS: readonly CityBoard[] = [
  { x: 2756.8, z: -2567.9, deg: 25, style: 'posts', shows: 'scores', old: true },
  { x: 2625.5, z: -2393, deg: -112, style: 'posts', shows: 'boss', old: true },
  { x: 2538.3, z: -2568.8, deg: 165, style: 'posts', shows: 'boss', old: true },
  { x: 2405.1, z: -2650.5, deg: 132, style: 'posts', shows: 'boss', old: true },
  // by the fort circle
  { x: 2984.19, z: -2709.44, deg: 121, style: 'roof', shows: 'scores' },
  { x: 2899, z: -3100.5, deg: 115, style: 'posts', shows: 'boss' },
  { x: 3463.6, z: -2883, deg: 30, style: 'posts', shows: 'boss' },
  { x: 3081.6, z: -2509.4, deg: -110, style: 'posts', shows: 'boss' },
  { x: 3204.97, z: -2574.24, deg: -148.8, style: 'roof', shows: 'boss' },
  { x: 3536.92, z: -2699.09, deg: 79.1, style: 'roof', shows: 'boss' },
  { x: 3505.79, z: -3079.12, deg: -97.6, style: 'roof', shows: 'boss' },
  { x: 3220.87, z: -2756.55, deg: -93.4, style: 'wall', shows: 'boss' },
  { x: 3418.47, z: -2312.12, deg: -106.8, style: 'wall', shows: 'boss' },
  { x: 3134.92, z: -3033.33, deg: 165.3, style: 'wall', shows: 'boss' },
];

/** The Old City's boards; none in a map without the fort. */
export function cityBoards(map: MapData): readonly CityBoard[] {
  return map.landmarks.some((l) => l.id === 'fort') ? BOARDS : [];
}

/** Is this map billboard (metres) replaced by one of them? */
export function isReplaced(map: MapData, x: number, z: number): boolean {
  return cityBoards(map).some((b) => b.old && Math.hypot(b.x - x, b.z - z) < 1);
}

/** The two feet of a board on posts. */
export function boardPosts(b: CityBoard): Pt[] {
  if (b.style !== 'posts') return [];
  const a = (b.deg * Math.PI) / 180;
  return [-POST_AT, POST_AT].map((t) => [b.x + Math.cos(a) * t, b.z - Math.sin(a) * t]);
}

const inside = (ring: readonly Pt[], x: number, z: number): boolean => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) hit = !hit;
  }
  return hit;
};

/** What a board stands on, and where its picture starts. */
export function boardHeights(map: MapData, b: CityBoard): { foot: number; under: number } {
  if (b.style !== 'roof') {
    const foot = b.style === 'posts' ? Math.min(...boardPosts(b).map(([x, z]) => groundY(x, z))) : groundY(b.x, b.z);
    return { foot, under: foot + UNDER[b.style] };
  }
  const i = map.buildings.findIndex((h) => Math.abs(h.pts[0][0] - b.x) < 80 && Math.abs(h.pts[0][1] - b.z) < 80 && inside(h.pts, b.x, b.z));
  if (i < 0) throw new Error(`Old City boards: no building under the roof board at ${b.x}, ${b.z}`);
  const foot = lowestGround(map.buildings[i].pts) + map.buildings[i].h + (i % 7) * 0.03; // as buildings.ts draws it
  return { foot, under: foot + UNDER.roof };
}
