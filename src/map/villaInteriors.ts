import type { Pt } from './types';
import type { Kit } from './villaKit';
import { carpet, chandelier, crates, lay, sofa, swords, tiles } from './palaceFurniture';
import { roomWall } from './roomWall';
import { BACK_B, DOOR, HOME_BODY, HOME_CEILING, HOME_SPOTS, HOME_WALL, SIDE_A, T, bed, cupboard, fan, frontDoor, type Rect } from './villaHome';

// The other five homes of Seema Villas from the inside (Bunny, 2027-01-01): each has a hall, a bed,
// a weapon cupboard and a garage like Raja Bhavanam (villaHome.ts), in its own style. Four have the
// same three rooms behind the front door; Gaganam is round. Axes as in villaHouses.ts.

export interface Spot {
  a: number;
  b: number;
  r: number;
}

/** What the rest of the game needs to know about a home. */
export interface HomeLayout {
  /** the walls round the rooms */
  body: Rect;
  ceiling: number;
  /** height the ground floor's walls go up to, where the closed upper floors begin */
  top: number;
  /** the rooms on the ground: their outlines */
  rooms: readonly (readonly Pt[])[];
  spots: { readonly bed: Spot; readonly cupboard: Spot };
  /** the house's own vehicle stands under its car porch here, so the drive is free for yours */
  porchB: number;
  porch: Rect;
  porchCeiling: number;
}

const ring = ([a0, a1, b0, b1]: Rect): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
const three = ([a0, a1, b0, b1]: Rect): Pt[][] => [ring([a0, a1, BACK_B, b1]), ring([a0, SIDE_A, b0, BACK_B]), ring([SIDE_A, a1, b0, BACK_B])];

/** Gaganam's round wall: middle, and the radius to its outside. */
export const ROUND = { a: -3, b: -0.6, r: 8.68 } as const;
/** Its rooms are split like the others, but the wall between the two at the back stands here. */
const ROUND_SIDE = -2;
/** Part of the circle, cut off by the walls between the rooms. */
const slice = (keep: (a: number, b: number) => boolean, corners: Pt[]): Pt[] => {
  const pts = [...corners];
  for (let i = 0; i < 48; i++) {
    const t = (i * Math.PI) / 24, a = ROUND.a + Math.sin(t) * (ROUND.r - 0.2), b = ROUND.b + Math.cos(t) * (ROUND.r - 0.2);
    if (keep(a, b)) pts.push([a, b]);
  }
  const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
  return pts.sort((p, q) => Math.atan2(p[0] - m[0], p[1] - m[1]) - Math.atan2(q[0] - m[0], q[1] - m[1]));
};
const HALF = Math.sqrt((ROUND.r - 0.2) ** 2 - ROUND.b ** 2);
const LEFT: Pt = [ROUND.a - HALF, 0], RIGHT: Pt = [ROUND.a + HALF, 0], MID: Pt = [ROUND_SIDE, 0], BACK: Pt = [ROUND_SIDE, ROUND.b - Math.sqrt((ROUND.r - 0.2) ** 2 - 1)];

const layout = (body: Rect, ceiling: number, top: number, porchB: number, porch: Rect, porchCeiling: number): HomeLayout => ({ body, ceiling, top, rooms: three(body), spots: HOME_SPOTS, porchB, porch, porchCeiling });

/** One for each house, in the order of HOUSE_NAMES. */
export const HOMES: readonly HomeLayout[] = [
  layout(HOME_BODY, HOME_CEILING, HOME_WALL, 9.9, [3.7, 10.9, 6, 12.5], 3.3),
  layout([-10, 6.8, -7.98, 5.8], 3.15, 3.25, 13, [3.7, 11.1, 5.8, 13], 3.2),
  layout([-10, 6.8, -8, 5], HOME_CEILING, 3.8, 12.2, [3.2, 11.4, 6, 13.4], 3.3),
  layout([-10, 6.2, -7.5, 5], HOME_CEILING, HOME_WALL, 10.8, [3.6, 10.9, 5, 12.4], 3.4),
  {
    body: [ROUND.a - ROUND.r, ROUND.a + ROUND.r, ROUND.b - ROUND.r, ROUND.b + ROUND.r], ceiling: 3.12, top: 3.4,
    rooms: [slice((_, b) => b > 0, [LEFT, RIGHT]), slice((a, b) => b < 0 && a < ROUND_SIDE, [LEFT, MID, BACK]), slice((a, b) => b < 0 && a > ROUND_SIDE, [RIGHT, MID, BACK])],
    spots: { bed: { a: -5, b: -3, r: 2.4 }, cupboard: { a: 1.6, b: -3.7, r: 2.2 } }, porchB: 9.9, porch: [3.9, 10.5, 6, 12.8], porchCeiling: 3.1,
  },
  layout([-10, 6.8, -8.2, 5.6], 3.4, 3.5, 12.2, [3.6, 11, 6, 12.5], 3.3),
];

const GOLD = 0xe0b64c, WHITE = 0xf6f3ec, IRON = 0x3a3d44, WOOD = 0x7a4a2c, DARKWOOD = 0x54321f, LINEN = 0xf4efe4, LEAF = 0x4c9a45, BUSH = 0x3f7a3a, PINK = 0xe0588c;
const CYAN = 0x49e0ff, MAGENTA = 0xff5fc8, BRASS = 0xd9a93c, STEEL = 0xaab2ba;
/** Floors lie this much over the slab, so the two never flicker. */
const FL = 0.02;

interface Paint {
  out: number;
  frame: number;
  wood: number;
  /** the hall, the bedroom, the weapon room */
  walls: readonly [number, number, number];
  ceiling: number;
}

/** The walls of the three rooms, the front door and the ceiling. `door`: where its frame stands. Returns the inner faces. */
function rooms(k: Kit, inside: Kit, h: HomeLayout, p: Paint, door = h.body[3]): { left: number; right: number; back: number; front: number } {
  const [a0, a1, b0, b1] = h.body, lo = -0.05, c = h.ceiling, high = Math.min(2.95, c - 0.25);
  const wall = roomWall(k, inside, T, p.out, p.frame), [hall, sleep, arms] = p.walls;
  wall('a', b1 - T / 2, a0, a1, lo, h.top, 1, hall, [{ c: DOOR, w: 2.4, h: high, flat: true }]);
  for (const [m, s] of [[a0 + T / 2, -1], [a1 - T / 2, 1]] as const) {
    wall('b', m, BACK_B, b1, lo, h.top, s, hall);
    wall('b', m, b0, BACK_B, lo, h.top, s, s < 0 ? sleep : arms);
  }
  wall('a', b0 + T / 2, a0, SIDE_A, lo, h.top, -1, sleep);
  wall('a', b0 + T / 2, SIDE_A, a1, lo, h.top, -1, arms);
  wall('a', BACK_B, a0 + T, a1 - T, lo, c, 0, hall, [{ c: -5.4, w: 2, h: 2.65 }, { c: 2.6, w: 2, h: 2.65 }]);
  wall('b', SIDE_A, b0 + T, BACK_B - T / 2, lo, c, 0, sleep);
  inside.span(a0 + T / 2, a1 - T / 2, b0 + T / 2, b1 - T / 2, c, c + 0.08, p.ceiling, { solid: false });
  frontDoor(k, inside, door, b1 - T, high, p.frame, p.wood);
  return { left: a0 + T, right: a1 - T, back: b0 + T, front: b1 - T };
}

/** A picture on a wall across `b`: `s` is the way it faces. */
function picture(k: Kit, a: number, b: number, s: 1 | -1, w: number, y: number, h: number, frame: number, sky: number, land: number): void {
  k.box(a, b + s * 0.03, w, 0.05, y, y + h, frame, { solid: false });
  k.box(a, b + s * 0.06, w - 0.18, 0.05, y + 0.09, y + h - 0.09, sky, { solid: false });
  k.box(a, b + s * 0.09, w - 0.18, 0.04, y + 0.09, y + h * 0.4, land, { solid: false });
}

/* ---------- 2. Addala Meda: glass, light strips and a gaming room ---------- */

export function modernHome(k: Kit, inside: Kit): void {
  const h = HOMES[1], c = h.ceiling, slate = 0x3f4850, pale = 0xe9edf0, dark = 0x23272e;
  const { left, right, back, front } = rooms(k, inside, h, { out: slate, frame: 0xf4f5f6, wood: 0xa86f3f, walls: [pale, 0xdfe6ea, 0x2f343c], ceiling: 0xf6f7f8 });
  const i = inside, neon = (a0: number, a1: number, b0: number, b1: number, y: number, col: number): void => i.span(a0, a1, b0, b1, y, y + 0.07, col, { mat: 'lamp' });
  // Hall: light along the ceiling, a long screen, a fish tank and hanging lamps.
  tiles(i, left, right, 0.2, front, FL, 0xd9dee2, 0xcbd2d7, 2.1);
  neon(left, right, 0.22, 0.29, c - 0.14, CYAN);
  neon(left, right, front - 0.07, front, c - 0.14, MAGENTA);
  sofa(i, -8.1, front - 0.6, 2.7, 0xf2f4f5, FL, 1);
  i.box(-8.1, 2.9, 1.3, 0.7, 0, 0.36, 0xffffff);
  i.box(-8.1, 0.45, 2.6, 0.45, 0.15, 0.5, 0xf4f5f6);
  neon(-9.4, -6.8, 0.6, 0.7, 0.08, CYAN);
  i.box(-8.1, 0.26, 2.5, 0.08, 0.75, 2.05, dark, { solid: false });
  i.box(-8.1, 0.32, 2.3, 0.03, 0.84, 1.96, 0x4a7de0, { mat: 'glass', solid: false });
  i.box(5.1, 2.9, 0.75, 2.2, 0, 0.75, slate);
  i.box(5.1, 2.9, 0.65, 2.1, 0.75, 1.65, 0x4cd0ee, { mat: 'water' });
  i.box(5.1, 2.9, 0.75, 2.2, 1.65, 1.78, dark, { solid: false });
  for (let n = 0; n < 5; n++) i.box(4.76, 2.1 + n * 0.4, 0.04, 0.22, 1 + (n % 3) * 0.18, 1.1 + (n % 3) * 0.18, n % 2 ? 0xffa12c : 0xff4d5e, { solid: false, fine: true });
  for (const [a, d] of [[-4.6, 0.7], [-3.9, 1], [1.4, 0.8]] as const) {
    i.cyl(a, front - 1, 0.015, 0.015, c - d, c, IRON, { solid: false, seg: 4 });
    i.ball(a, front - 1, 0.2, c - d - 0.15, 0xfff0c0, { mat: 'lamp' });
  }
  for (const [a, x, y] of [[-1.4, CYAN, 0x274a8a], [5, MAGENTA, 0x5a2a7a]] as const) picture(i, a, 0.2, 1, 1.5, 1.2, 1.1, dark, x, y);
  for (const a of [-8.4, -5.4, 1.6, 4.6]) i.window('back', front, a, 2.1, 0.5, 2.1, IRON, 1);
  // Bedroom: a low bed that seems to float on light.
  lay(i, left, -1.6, back, -0.2, FL, 0xc7ab86);
  carpet(i, -9, -4.6, back + 1.9, back + 4.9, FL, 0x5a6a78);
  bed(i, -7.6, back, 0xf4f5f6, slate, LINEN, 0x3c6fae);
  neon(-8.9, -6.3, back + 2.86, back + 2.92, 0.05, CYAN);
  neon(left, -1.6, back, back + 0.07, c - 0.14, CYAN);
  i.box(left + 0.4, -1.7, 0.8, 2.4, 0, 2.4, 0xf4f5f6);
  i.box(left + 0.82, -1.7, 0.03, 1.9, 0.2, 2.2, 0xbcd0cf, { solid: false });
  i.pot(-2.1, back + 0.7, WHITE, LEAF, undefined, 0);
  i.window('front', back, -3.6, 1.9, 0.6, 2, IRON, 1);
  // Gaming room: three screens, a big chair, an arcade machine, and the cupboard.
  lay(i, -1.2, right, back, -0.2, FL, 0x3a3f49);
  for (let a = -0.4; a < right; a += 1.4) lay(i, a, a + 0.05, back, -0.2, FL + 0.01, 0x59616e, true);
  neon(-1.2, right, back, back + 0.07, c - 0.14, MAGENTA);
  neon(right - 0.07, right, back, -0.2, c - 0.14, CYAN);
  cupboard(i, 2.6, back, dark, slate, CYAN);
  i.box(-0.8, -3, 0.75, 2.7, 0.68, 0.78, dark);
  for (const t of [-1.2, 1.2]) i.box(-0.8, -3 + t, 0.7, 0.1, 0, 0.68, slate);
  for (const [t, col] of [[-0.88, 0x7a4bff], [0, 0x23c26b], [0.88, 0xff4d7a]] as const) {
    i.box(-1.02, -3 + t, 0.06, 0.82, 0.95, 1.5, dark, { solid: false });
    i.box(-0.98, -3 + t, 0.03, 0.74, 0.99, 1.46, col, { mat: 'lamp' });
  }
  i.box(-0.62, -3, 0.2, 0.7, 0.78, 0.82, MAGENTA, { mat: 'lamp' });
  i.box(0.05, -3, 0.6, 0.6, 0.42, 0.56, 0xd1263c);
  i.box(0.33, -3, 0.12, 0.6, 0.5, 1.5, dark, { solid: false });
  i.box(0.26, -3, 0.06, 0.36, 0.6, 1.4, 0xd1263c, { solid: false });
  i.cyl(0.05, -3, 0.25, 0.06, 0, 0.42, IRON, { solid: false, seg: 6 });
  i.box(right - 0.45, -2.4, 0.85, 0.95, 0, 1.95, 0x5b2bd0);
  i.box(right - 0.9, -2.4, 0.05, 0.7, 1.1, 1.65, CYAN, { mat: 'lamp' });
  i.box(right - 0.9, -2.4, 0.06, 0.8, 1.72, 1.9, 0xffd21f, { mat: 'lamp' });
  i.box(right - 1, -2.4, 0.3, 0.8, 0.85, 0.95, dark, { solid: false });
}

/* ---------- 3. Penkutillu: the old village house ---------- */

export function villageHome(k: Kit, inside: Kit): void {
  const h = HOMES[2], c = h.ceiling, lime = 0xf7ecd2, oxide = 0x9c3f2e, green = 0x2f6b5a;
  const { left, right, back, front } = rooms(k, inside, h, { out: 0xf0c674, frame: DARKWOOD, wood: DARKWOOD, walls: [lime, 0xe7efe0, 0xf0dcb4], ceiling: 0xc79a66 });
  const i = inside;
  lay(i, left, right, back, front, FL, oxide);
  for (let a = left + 0.9; a < right; a += 1.7) i.box(a, 2.4, 0.16, front - 0.2, c - 0.2, c, WOOD, { solid: false }); // beams
  // A painted band along the walls, and a muggu inside the door.
  for (const s of [0.22, front - 0.02]) i.span(left, right, s - 0.01, s + 0.01, 0, 0.7, green, { solid: false, fine: true });
  for (let n = 0; n < 4; n++) i.box(DOOR, 3.1, 1.5, 0.05, FL, FL + 0.012, WHITE, { solid: false, rot: (n * Math.PI) / 4 });
  for (let n = 0; n < 8; n++) i.box(DOOR + Math.sin((n * Math.PI) / 4 + 0.39) * 0.75, 3.1 + Math.cos((n * Math.PI) / 4 + 0.39) * 0.75, 0.62, 0.05, FL, FL + 0.012, n % 2 ? PINK : 0xffc928, { solid: false, rot: (n * Math.PI) / 4 + 0.39 });
  // The big swing in the hall.
  for (const s of [-1.1, 1.1]) for (const t of [-0.35, 0.35]) i.box(-7.5 + s, 2.6 + t, 0.05, 0.05, 0.5, c, BRASS, { solid: false });
  i.box(-7.5, 2.6, 2.5, 0.9, 0.42, 0.54, WOOD);
  i.box(-7.5, 3.02, 2.5, 0.07, 0.6, 1.15, WOOD, { solid: false });
  i.box(-7.5, 2.55, 2.1, 0.65, 0.54, 0.66, 0xc8452f, { solid: false });
  // The little courtyard: four carved posts round a basil plant, with light falling in.
  for (const a of [4.1, 6]) for (const b of [2.1, 4]) {
    i.box(a, b, 0.36, 0.36, 0, 0.35, 0xd9b98c);
    i.cyl(a, b, 0.14, 0.11, 0.35, c - 0.3, WOOD, { seg: 7 });
    i.box(a, b, 0.5, 0.3, c - 0.3, c, DARKWOOD, { solid: false });
  }
  lay(i, 4.1, 6, 2.1, 4, FL + 0.02, 0xcbb691);
  i.box(5.05, 3.05, 0.7, 0.7, 0, 0.85, 0xb5502f);
  i.box(5.05, 3.05, 0.82, 0.82, 0.85, 0.97, 0xf5a21c, { solid: false });
  i.ball(5.05, 3.05, 0.42, 1.3, LEAF);
  i.span(4.3, 5.8, 2.3, 3.8, c - 0.05, c - 0.01, 0xfff3cf, { mat: 'lamp' });
  // Clay pots on each other, a brass lamp, a grinding stone.
  for (const [n, r] of [[0, 0.34], [1, 0.28], [2, 0.22]] as const) i.cyl(0.7, front - 0.45, r * 0.75, r, n * 0.42, 0.4 + n * 0.42, n % 2 ? 0x8f4a2e : 0xb5653f, { seg: 9 });
  i.cyl(-4, front - 0.4, 0.22, 0.05, 0, 0.2, BRASS, { solid: false, seg: 8 });
  i.cyl(-4, front - 0.4, 0.045, 0.045, 0.2, 1.25, BRASS, { solid: false, seg: 6 });
  i.cyl(-4, front - 0.4, 0.1, 0.24, 1.25, 1.33, BRASS, { solid: false, seg: 8 });
  i.cyl(-4, front - 0.4, 0.07, 0.01, 1.33, 1.5, 0xffb347, { mat: 'lamp', seg: 5 });
  i.cyl(left + 0.7, 0.8, 0.42, 0.42, 0, 0.4, 0x6f6a66, { seg: 10 });
  picture(i, -8, 0.2, 1, 1.6, 1.3, 1, WOOD, 0xf6cf7a, 0x7c9a4a);
  picture(i, -1.4, 0.2, 1, 1.4, 1.4, 0.9, WOOD, 0x9fd0de, 0x3f8a7a);
  picture(i, 5, 0.2, 1, 1.4, 1.4, 0.9, WOOD, 0xf2a35e, 0x7c4a5a);
  for (const a of [-8.4, -5.4, 2.4, 5]) i.window('back', front, a, 1.3, 0.9, 1.7, green, 3);
  // Bedroom: a wooden bed under a patchwork, an iron trunk, clothes on pegs.
  fan(i, -5.6, -3.8, c);
  bed(i, -7.6, back, WOOD, DARKWOOD, LINEN, 0xd8762c);
  for (let n = 0; n < 4; n++) i.box(-8.45 + n * 0.58, back + 2.1, 0.3, 1.52, 0.7, 0.712, [0xf2c230, 0x2f9e8f, 0xe0588c, 0x4a86d8][n], { solid: false });
  i.box(left + 0.5, -1.8, 0.9, 1.5, 0, 0.75, 0x3f6f8a);
  for (const t of [-0.45, 0.45]) i.box(left + 0.5, -1.8 + t, 0.94, 0.08, 0, 0.77, BRASS, { solid: false });
  i.box(-1.64, -4.2, 0.05, 2.2, 1.7, 1.8, WOOD, { solid: false });
  for (const [t, col] of [[-0.7, 0xe0588c], [0, 0x3d8fd6], [0.7, 0xf2c230]] as const) i.box(-1.72, -4.2 + t, 0.1, 0.45, 0.8, 1.72, col, { solid: false });
  i.box(-4.6, back + 0.35, 0.6, 0.6, 0, 0.45, WOOD);
  i.window('front', back, -3.6, 1.4, 0.9, 1.7, green, 3);
  // Store room: rice sacks, farm tools, and the cupboard.
  cupboard(i, 2.6, back, DARKWOOD, WOOD, green);
  for (const [a, b, y] of [[5.7, -4.7, 0], [5.8, -3.8, 0], [5.75, -4.2, 0.62]] as const) i.cyl(a, b, 0.42, 0.34, y, y + 0.72, 0xd8c49a, { seg: 8 });
  for (const [t, len] of [[-2.6, 2.1], [-2.1, 1.9], [-1.6, 2.2]] as const) {
    i.box(-1.12, t, 0.06, 0.06, 0, len, WOOD, { solid: false });
    i.box(-1.05, t, 0.08, 0.36, len - 0.3, len, STEEL, { solid: false });
  }
  i.cyl(-0.6, back + 0.6, 0.5, 0.62, 0, 0.35, 0xb98a5a, { solid: false, seg: 10 });
  i.cyl(right - 0.55, -1, 0.34, 0.45, 0, 0.95, 0xb5653f, { seg: 10 });
}

/* ---------- 4. Kota Illu: a fort from the inside ---------- */

/** A suit of armour with a spear. */
function armour(k: Kit, a: number, b: number): void {
  k.box(a, b, 0.7, 0.6, 0, 0.18, DARKWOOD);
  for (const s of [-0.12, 0.12]) k.box(a + s, b, 0.17, 0.2, 0.18, 0.92, STEEL, { solid: false });
  k.box(a, b, 0.5, 0.3, 0.9, 1.5, STEEL);
  k.box(a, b, 0.54, 0.34, 0.86, 0.96, GOLD, { solid: false });
  for (const s of [-0.33, 0.33]) {
    k.ball(a + s, b, 0.15, 1.45, STEEL);
    k.box(a + s, b, 0.14, 0.16, 0.85, 1.4, 0x8a929a, { solid: false });
  }
  k.cyl(a, b, 0.15, 0.13, 1.54, 1.82, STEEL, { solid: false, seg: 8 });
  k.cyl(a, b, 0.05, 0.01, 1.82, 2.1, 0xc83a2c, { solid: false, seg: 5 });
  k.box(a + 0.46, b, 0.05, 0.05, 0, 2.4, WOOD, { solid: false });
  k.cyl(a + 0.46, b, 0.08, 0.005, 2.4, 2.72, STEEL, { solid: false, seg: 4 });
}

export function fortHome(k: Kit, inside: Kit): void {
  const h = HOMES[3], c = h.ceiling, stone = 0xc4a27c, red = 0x8a2b26;
  const { left, right, back, front } = rooms(k, inside, h, { out: 0xc98f5c, frame: 0xdfb27f, wood: DARKWOOD, walls: [stone, 0xcfb08a, 0xb08e6a], ceiling: 0x8a6a4c }, 7);
  const i = inside;
  tiles(i, left, right, back, front, FL, 0xa08a70, 0x8c775f, 1.3);
  // The way in through the gatehouse, and stones that stand out of the walls.
  i.span(DOOR - 1.2, DOOR + 1.2, front, 7, 0, FL, 0x8c775f, { solid: false });
  for (let n = 0; n < 14; n++) i.box(left + 0.8 + ((n * 3.7) % (right - left - 1.6)), n % 2 ? 0.22 : front - 0.02, 0.55, 0.06, 0.5 + ((n * 0.83) % 2.3), 0.75 + ((n * 0.83) % 2.3), n % 3 ? 0xb8946c : 0xd2b48c, { solid: false, fine: true });
  const torch = (a: number, b: number, s: 1 | -1): void => {
    i.box(a, b + s * 0.12, 0.08, 0.24, 1.75, 1.85, IRON, { solid: false });
    i.cyl(a, b + s * 0.24, 0.06, 0.11, 1.7, 2, WOOD, { solid: false, seg: 6 });
    i.cyl(a, b + s * 0.24, 0.12, 0.01, 2, 2.4, 0xff9a3c, { mat: 'lamp', seg: 6 });
  };
  for (const a of [-7.2, -3.6, 0.6, 4.4]) torch(a, 0.2, 1);
  for (const a of [-4.2, 1]) torch(a, front, -1);
  // A throne on a red carpet at one end, a long table at the other.
  carpet(i, left + 1.7, -3, 1.6, 3.2, FL, red);
  i.box(left + 0.8, 2.4, 1.6, 2, 0, 0.22, 0xdfb27f);
  i.box(left + 0.7, 2.4, 0.95, 1.05, 0.22, 0.75, GOLD);
  i.box(left + 0.75, 2.4, 0.9, 0.85, 0.75, 0.85, red, { solid: false });
  i.box(left + 0.18, 2.4, 0.2, 1.2, 0.22, 2.2, GOLD);
  i.box(left + 0.3, 2.4, 0.06, 0.8, 0.95, 1.95, red, { solid: false });
  i.ball(left + 0.18, 2.4, 0.2, 2.35, 0xc83a2c);
  for (const t of [-0.52, 0.52]) i.box(left + 0.7, 2.4 + t, 0.85, 0.14, 0.75, 1.05, GOLD, { solid: false });
  i.box(4, 2.7, 2.6, 0.95, 0.72, 0.84, DARKWOOD);
  for (const s of [-1.1, 1.1]) i.box(4 + s, 2.7, 0.16, 0.8, 0, 0.72, WOOD);
  for (const t of [-0.85, 0.85]) i.box(4, 2.7 + t, 2.2, 0.35, 0.36, 0.46, WOOD, { solid: false });
  for (const s of [-0.9, 0, 0.9]) i.cyl(4 + s, 2.7, 0.05, 0.09, 0.84, 1.04, GOLD, { solid: false, seg: 7 });
  chandelier(i, 0.2, 2.5, c, 0.7);
  chandelier(i, -5.6, 2.5, c, 0.7);
  swords(i, -1.4, 0.26, 2.1, 1);
  swords(i, 5.2, 0.26, 2.1, 1);
  armour(i, -4, front - 0.45);
  armour(i, 0.75, front - 0.45);
  for (const a of [-8, 4.6]) i.window('back', front, a, 1, 1, 1.8, WHITE, 2);
  // Bedroom: a bed with four posts and a cloth over it, furs and a chest.
  bed(i, -7.6, back, DARKWOOD, DARKWOOD, LINEN, red);
  for (const s of [-1.12, 1.12]) for (const b of [back + 0.25, back + 2.75]) i.box(-7.6 + s, b, 0.13, 0.13, 0, 2.5, WOOD, { solid: false });
  i.span(-8.85, -6.35, back + 0.1, back + 2.9, 2.5, 2.6, red, { solid: false });
  for (const b of [back + 0.14, back + 2.86]) i.span(-8.85, -6.35, b - 0.03, b + 0.03, 2.25, 2.5, GOLD, { solid: false });
  carpet(i, -6, -3, back + 2.6, back + 4.8, FL, 0x5b4632);
  i.box(left + 0.5, -1.7, 0.85, 1.5, 0, 0.7, WOOD);
  for (const t of [-0.5, 0, 0.5]) i.box(left + 0.5, -1.7 + t, 0.89, 0.07, 0, 0.73, IRON, { solid: false });
  torch(-3.6, -0.2, -1);
  torch(-4.4, back, 1);
  armour(i, -2.2, back + 0.5);
  // Armoury.
  cupboard(i, 2.6, back, DARKWOOD, WOOD, GOLD);
  crates(i, right - 0.7, -4.4, 0);
  for (let n = 0; n < 4; n++) {
    i.box(-1.12, -4.6 + n * 0.55, 0.05, 0.05, 0, 2.3, WOOD, { solid: false });
    i.cyl(-1.12, -4.6 + n * 0.55, 0.08, 0.005, 2.3, 2.6, STEEL, { solid: false, seg: 4 });
  }
  i.box(-1.05, -3.8, 0.16, 2.2, 1.2, 1.3, DARKWOOD, { solid: false });
  i.box(right - 0.5, -1.7, 0.7, 1.9, 0.25, 0.7, WOOD);
  for (let n = 0; n < 3; n++) i.box(right - 0.5, -2.3 + n * 0.65, 0.42 - n * 0.05, 0.66, 0.7 + n * 0.04, 1.1 + n * 0.02, 0x24262b, { solid: false }); // an old cannon
  torch(0.6, -0.2, -1);
  torch(4.9, -0.2, -1);
}

/* ---------- 5. Gaganam: the round house of the sky ---------- */

export function skyHome(k: Kit, inside: Kit): void {
  const h = HOMES[4], c = h.ceiling, lo = -0.05, { a: A, b: B, r: R } = ROUND, i = inside;
  const night = 0x24305e, blue = 0x35519a, white = 0xf8f8f6, inner = R - T;
  // The round wall in straight pieces, open at the front door.
  const from = 0.31, n = 26, step = (Math.PI * 2 - from + 0.023) / n;
  for (let j = 0; j < n; j++) {
    const t = from + (j + 0.5) * step, s = Math.sin(t), z = Math.cos(t), w = 2 * Math.tan(step / 2);
    k.box(A + s * (R - T / 4), B + z * (R - T / 4), R * w, T / 2, lo, h.top, 0xc4ccd2, { rot: t });
    i.box(A + s * (R - T * 0.75), B + z * (R - T * 0.75), (R - T / 2) * w, T / 2, lo, h.top, j % 2 ? 0x2c3a6e : night, { rot: t });
    if (z > 0.1 && j % 2) i.box(A + s * (inner - 0.03), B + z * (inner - 0.03), 1.4, 0.05, 0.9, 2.4, 0xffffff, { mat: 'glass', solid: false, rot: t });
  }
  for (const [a0, a1] of [[-3.4, DOOR - 1.2], [DOOR + 1.2, 0.2]]) k.span(a0, a1, 7.3, 8.9, lo, 3.4, white);
  k.span(DOOR - 1.2, DOOR + 1.2, 7.3, 8.9, 2.95, 3.4, white, { solid: false });
  frontDoor(k, i, 8.9, 7.35, 2.95, 0x9fb6c8, 0x2b5d7a);
  // The walls between the rooms.
  const wall = roomWall(k, i, T, white, 0x9fb6c8);
  wall('a', BACK_B, A - HALF + 0.05, A + HALF - 0.05, lo, c, 0, 0x2c3a6e, [{ c: -6, w: 2, h: 2.65 }, { c: 1.6, w: 2, h: 2.65 }]);
  wall('b', ROUND_SIDE, BACK[1] + 0.1, BACK_B - T / 2, lo, c, 0, 0x33427a);
  wall('a', -5.75, ROUND_SIDE + T / 2, A + 6.5, lo, c, 0, 0x2f3c70); // behind the cupboard
  for (let j = 0; j < 36; j++) { // the ceiling, in strips across the circle
    const w = (inner * 2) / 36, b = -inner + (j + 0.5) * w, half = Math.sqrt((inner + 0.17) ** 2 - b * b);
    i.span(A - half, A + half, B + b - w / 2, B + b + w / 2, c, c + 0.05, 0x17204a, { solid: false });
  }
  i.cyl(A, B, inner + 0.1, inner + 0.1, 0, FL, 0x39447a, { solid: false, seg: 26 });
  // Stars and planets under the ceiling.
  for (let j = 0; j < 34; j++) {
    const t = j * 2.4, d = 1 + ((j * 0.77) % 6.6);
    i.box(A + Math.sin(t) * d, B + Math.cos(t) * d, 0.09 + (j % 3) * 0.04, 0.09 + (j % 3) * 0.04, c - 0.03, c, j % 4 ? 0xfff6dc : CYAN, { mat: 'lamp', rot: j });
  }
  for (const [a, b, r, y, col] of [[-8.6, 3.2, 0.34, 2.5, 0xe8924a], [-5.4, 4.6, 0.24, 2.7, 0x5fb0e8], [2.2, 4.2, 0.3, 2.55, 0xd96a5a]] as const) {
    i.cyl(a, b, 0.012, 0.012, y, c, IRON, { solid: false, seg: 4 });
    i.ball(a, b, r, y, col);
  }
  i.cyl(-8.6, 3.2, 0.58, 0.58, 2.48, 2.52, GOLD, { solid: false, seg: 14 });
  // The party floor, the DJ's desk and two speakers.
  for (let x = 0; x < 6; x++) for (let z = 0; z < 4; z++) i.span(-4.4 + x * 0.95, -3.5 + x * 0.95, 1.4 + z * 0.95, 2.3 + z * 0.95, FL, FL + 0.03, [MAGENTA, 0x4a6dff, CYAN, 0x8a4bff, 0xffc928][(x + z * 2) % 5], { mat: 'lamp' });
  i.box(3.6, 2.5, 0.8, 2, 0, 1, 0x1d2233);
  i.box(3.17, 2.5, 0.04, 1.8, 0.25, 0.85, MAGENTA, { mat: 'lamp' });
  for (const t of [-0.5, 0.5]) i.cyl(3.6, 2.5 + t, 0.28, 0.28, 1, 1.05, 0x9aa3ad, { solid: false, seg: 12 });
  i.box(3.6, 2.5, 0.35, 0.3, 1, 1.1, CYAN, { mat: 'lamp' });
  for (const b of [0.95, 4.2]) {
    i.box(3.7, b, 0.7, 0.7, 0, 1.7, 0x14171f);
    for (const y of [0.5, 1.15]) i.box(3.33, b, 0.04, 0.46, y - 0.2, y + 0.25, 0x4c5566, { solid: false });
  }
  i.cyl(-2, 2.8, 0.02, 0.02, c - 0.4, c, IRON, { solid: false, seg: 4 });
  i.ball(-2, 2.8, 0.32, c - 0.6, 0xdfefff, { mat: 'glass' });
  // A telescope at the window, and a round seat.
  for (const t of [0, 2.1, 4.2]) i.box(-9.2 + Math.sin(t) * 0.28, 2.6 + Math.cos(t) * 0.28, 0.06, 0.06, 0, 1.15, WOOD, { solid: false });
  i.cyl(-9.2, 2.6, 0.3, 0.3, 0.9, 1.1, IRON, { seg: 8 });
  for (let j = 0; j < 5; j++) i.box(-9.65 + j * 0.2, 2.35 + j * 0.13, 0.24, 0.24, 1.55 - j * 0.09, 1.79 - j * 0.09, j ? white : GOLD, { solid: false, rot: 1 });
  i.cyl(-6.9, 4.4, 0.85, 0.85, 0, 0.42, blue, { solid: false, seg: 14 });
  // Bedroom: a round bed like a moon.
  i.cyl(-7.4, -4, 1.65, 1.65, 0, 0.36, white, { seg: 18 });
  i.cyl(-7.4, -4, 1.72, 1.72, 0.05, 0.12, CYAN, { mat: 'lamp', seg: 18 });
  i.cyl(-7.4, -4, 1.5, 1.5, 0.36, 0.62, LINEN, { solid: false, seg: 18 });
  i.cyl(-7.4, -3.7, 1.2, 1.15, 0.6, 0.68, blue, { solid: false, seg: 16 });
  for (const s of [-0.5, 0.5]) i.box(-7.4 + s, -5, 0.8, 0.45, 0.62, 0.8, white, { solid: false });
  i.ball(-4.2, -7, 0.55, 1.5, 0xfff0c0, { mat: 'lamp' }); // the moon lamp
  i.cyl(-4.2, -7, 0.35, 0.12, 0, 1, IRON, { seg: 8 });
  i.box(-2.55, -3.2, 0.7, 1.8, 0, 2.3, white);
  i.box(-2.92, -3.2, 0.03, 1.5, 0.2, 2.1, 0x9fc4e0, { solid: false });
  // Weapon room.
  cupboard(i, 1.6, -5.55, 0x1d2233, 0x55617a, CYAN);
  crates(i, 4, -2.4, 0);
}

/* ---------- 6. Thota Meda: a garden indoors ---------- */

export function gardenHome(k: Kit, inside: Kit): void {
  const h = HOMES[5], c = h.ceiling, warm = 0xcaa16b, pale = 0xefe9dc, green = 0xdce8d0;
  const { left, right, back, front } = rooms(k, inside, h, { out: 0x3b3f45, frame: GOLD, wood: WOOD, walls: [pale, green, 0xe6dcc4], ceiling: 0xd9b98a });
  const i = inside;
  lay(i, left, right, back, front, FL, 0xb98d5f);
  for (let a = left + 0.8; a < right; a += 0.8) lay(i, a, a + 0.03, back, front, FL + 0.01, 0x9a7148, true);
  /** Leaves hanging from the ceiling along a wall. */
  const vines = (a0: number, a1: number, b: number): void => {
    for (let a = a0, j = 0; a < a1; a += 0.75, j++) {
      i.ball(a, b, 0.3 + (j % 3) * 0.07, c - 0.2, j % 2 ? LEAF : BUSH);
      if (j % 2) i.box(a, b, 0.14, 0.14, c - 0.9 - (j % 3) * 0.3, c - 0.2, j % 4 ? LEAF : 0x5aa84c, { solid: false });
      if (j % 3 === 0) i.ball(a + 0.2, b, 0.12, c - 0.5, j % 2 ? PINK : 0xffc928, { fine: true });
    }
  };
  vines(left + 0.3, right, 0.5);
  vines(left + 0.3, -3.4, front - 0.3);
  vines(0.4, right, front - 0.3);
  // Water running down a stone wall into a basin.
  i.box(left + 0.14, 2.6, 0.26, 2.4, 0, c, 0x6f7a72);
  i.box(left + 0.29, 2.6, 0.05, 1.9, 0.4, c - 0.1, 0x8fe0f7, { mat: 'water', solid: false });
  i.box(left + 0.65, 2.6, 0.9, 2.4, 0, 0.42, 0x8b9288);
  i.box(left + 0.65, 2.6, 0.7, 2.2, 0.36, 0.45, 0x4cd0ee, { mat: 'water', solid: false });
  for (const t of [-0.6, 0.5]) i.cyl(left + 0.7, 2.6 + t, 0.2, 0.2, 0.45, 0.48, LEAF, { solid: false, seg: 7 });
  // A cane sofa, a table made of a tree trunk, a hammock.
  sofa(i, -6.6, front - 0.6, 2.4, 0x6f9a56, FL, 1);
  i.cyl(-6.6, 3, 0.55, 0.5, 0, 0.42, WOOD, { seg: 9 });
  i.cyl(-6.6, 3, 0.46, 0.46, 0.42, 0.44, 0xd9b178, { solid: false, seg: 9 });
  for (const a of [3.5, right - 0.2]) i.cyl(a, 3.3, 0.13, 0.1, 0, 2, WOOD, { seg: 6 });
  for (let j = 0; j < 7; j++) {
    const t = (j - 3) / 3;
    i.box(4.85 + t * 1.1, 3.3, 0.4, 0.8, 0.62 + t * t * 0.7, 0.7 + t * t * 0.7, j % 2 ? 0xf2683c : 0xffe1a0, { solid: j === 3 });
  }
  for (const [a, b, f] of [[0.6, front - 0.6, PINK], [-3.8, front - 0.6, 0xffc928], [right - 0.6, 0.9, 0xffffff], [-3.3, 0.75, PINK]] as const) i.pot(a, b, 0xb5653f, LEAF, f, 0);
  for (const a of [-7.7, -5.1, 1.8, 5]) i.window('back', front, a, 1.8, 0.5, 2.3, GOLD, 1);
  fan(i, -6.6, 2.6, c, warm);
  fan(i, 1.2, 3, c, warm);
  // Bedroom: green, with a tree growing in the corner.
  bed(i, -7.6, back, warm, 0x5c7a4a, LINEN, 0x7fae5a);
  vines(left + 0.3, -1.7, back + 0.3);
  carpet(i, -6, -3, back + 2.6, back + 4.8, FL, 0x5c8a4a);
  i.box(-2.3, back + 0.8, 1, 1, 0, 0.5, 0x8b9288);
  i.cyl(-2.3, back + 0.8, 0.13, 0.08, 0.5, 2, WOOD, { solid: false, seg: 6 });
  i.ball(-2.3, back + 0.8, 0.75, 2.4, LEAF);
  i.ball(-2.6, back + 1.1, 0.5, 2.7, 0x5fa64a);
  i.box(left + 0.4, -1.7, 0.8, 2.2, 0, 2.3, warm);
  i.box(left + 0.82, -1.7, 0.03, 0.05, 0.1, 2.2, DARKWOOD, { solid: false });
  i.window('front', back, -4.2, 1.8, 0.6, 2.1, GOLD, 1);
  fan(i, -5.6, -3.8, c, warm);
  // Potting room: shelves of seedlings, a watering can, and the cupboard.
  cupboard(i, 2.6, back, WOOD, warm, GOLD);
  for (const y of [0.5, 1.1, 1.7]) {
    i.box(right - 0.3, -2.6, 0.55, 2.6, y, y + 0.07, WOOD, { solid: y < 1 });
    for (let j = 0; j < 5; j++) {
      i.cyl(right - 0.3, -3.6 + j * 0.5, 0.1, 0.14, y + 0.07, y + 0.27, 0xb5653f, { solid: false, seg: 6 });
      i.ball(right - 0.3, -3.6 + j * 0.5, 0.17, y + 0.4, (j + y * 10) % 3 > 1 ? 0x7fc35a : LEAF);
    }
  }
  for (const t of [-1.3, 1.3]) i.box(right - 0.3, -2.6 + t, 0.55, 0.07, 0, 1.9, WOOD);
  i.cyl(-0.8, -2, 0.24, 0.2, 0, 0.42, 0x3d8fd6, { solid: false, seg: 9 });
  i.box(-0.5, -2, 0.4, 0.06, 0.3, 0.36, 0x3d8fd6, { solid: false });
  i.pot(-0.7, back + 0.7, 0xb5653f, LEAF, 0xffc928, 0);
  fan(i, 2.6, -3.6, c, warm);
}
