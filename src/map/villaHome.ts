import type { Kit } from './villaKit';
import { carpet, crates, lay, sofa, swords, tiles } from './palaceFurniture';
import { roomWall } from './roomWall';

// Raja Bhavanam from the inside (task A.7b), and what all six homes share: the front door, the bed,
// the weapon cupboard, the fan, and a garage with three bays in the side garden. A hall behind the
// front door, a bedroom and a weapon room behind it. The other five are in villaInteriors.ts. The outside of the house is in villaHouses.ts; what the bed, the cupboard and the garage
// do is in economy/home.ts. Axes as there: `a` across the lot, `b` forward to the avenue.

export type Rect = readonly [number, number, number, number];

/** Which lot is yours when you play alone: the first one. In a room it is your number in the room. */
export const HOME_LOT = 0;
/** The middle of the front door, and of the garden path that leads to it. */
export const DOOR = -1.6;
/** Outside walls of the part you can walk into, and the height of its ceiling over the floor. */
export const HOME_BODY: Rect = [-10, 6.8, -8, 6];
export const HOME_CEILING = 3.5;
/** The top of the ground floor's walls, where the closed upper floor begins. */
export const HOME_WALL = 3.6;
/** How thick the outside walls are. */
export const T = 0.4;
/** Walls between the hall and the rooms behind it, and between those two. */
export const BACK_B = 0, SIDE_A = -1.4;

/** Where you stand to use them, and from how far. */
export const HOME_SPOTS = {
  bed: { a: -6.2, b: -4.8, r: 2.4 },
  cupboard: { a: 2.6, b: -5.7, r: 2.2 },
} as const;

/** The garage: its walls, and the middle of each bay. */
export const GARAGE: Rect = [12.6, 23.1, -8.4, -1];
export const GARAGE_CEILING = 3.15;
export const BAYS: readonly number[] = [14.35, 17.85, 21.35];
export const BAY_B = -4.6;
/** Half the inside width of a bay. */
export const BAY_HALF = 1.6;
/** The paved yard between the drive and the garage. */
export const YARD: Rect = [9.7, 23.3, -8.4, 20];

const WALL = 0xfaf5e9, GOLD = 0xe0b64c, DARKWOOD = 0x54321f, WOOD = 0x7a4a2c, IRON = 0x3a3d44, WHITE = 0xf6f3ec;
const MARBLE = 0xd2c8b6, TILE = 0xb9a583, PAINT = 0xe9dcc0, SKY = 0xbcd0cf, OLIVE = 0xb9b48c, CEILING = 0xe6dcc6, TEAL = 0x2f6a62, MAROON = 0x7c2d28, LEAF = 0x4c9a45, LINEN = 0xf4efe4;
/** Floors lie this much over the slab, so the two never flicker. */
const FL = 0.02;

/** Ground floor walls, doors, ceiling and furniture. `inside` takes what you only see from in there. */
export function homeRooms(k: Kit, inside: Kit): void {
  const [a0, a1, b0, b1] = HOME_BODY, lo = -0.05, c = HOME_CEILING;
  const wall = roomWall(k, inside, T, WALL, GOLD);
  wall('a', b1 - T / 2, a0, a1, lo, HOME_WALL, 1, PAINT, [{ c: DOOR, w: 2.4, h: 2.95, flat: true }]);
  wall('a', b0 + T / 2, a0, a1, lo, HOME_WALL, -1, PAINT);
  wall('b', a0 + T / 2, b0, b1, lo, HOME_WALL, -1, PAINT);
  wall('b', a1 - T / 2, b0, b1, lo, HOME_WALL, 1, PAINT);
  wall('a', BACK_B, a0 + T, a1 - T, lo, c, 0, PAINT, [{ c: -5.4, w: 2, h: 2.75 }, { c: 2.6, w: 2, h: 2.75 }]);
  wall('b', SIDE_A, b0 + T, BACK_B - T / 2, lo, c, 0, PAINT);
  inside.span(a0 + T / 2, a1 - T / 2, b0 + T / 2, b1 - T / 2, c, HOME_WALL, CEILING, { solid: false });
  frontDoor(k, inside, b1, b1 - T, 2.95, GOLD, DARKWOOD);
  hall(inside);
  bedroom(inside);
  weaponRoom(inside);
}

/** Two leaves folded back into the hall (whose wall ends at `inner`), a frame at `b`, and mango leaves over it. */
export function frontDoor(k: Kit, inside: Kit, b: number, inner: number, h: number, frame: number, wood: number): void {
  for (const s of [-1, 1]) {
    k.box(DOOR + s * 1.33, b, 0.26, 0.26, 0, h + 0.15, frame, { solid: false });
    const a = DOOR + s * 1.27;
    inside.box(a, inner - 0.62, 0.1, 1.2, 0.03, h - 0.1, wood);
    for (const y of [0.3, 1.5]) inside.box(a - s * 0.06, inner - 0.62, 0.04, 0.8, y, y + 1, frame, { fine: true });
  }
  k.box(DOOR, b, 2.92, 0.26, h - 0.05, h + 0.21, frame, { solid: false });
  for (let i = 0; i < 11; i++) k.box(DOOR - 1.15 + i * 0.23, b + 0.16, 0.13, 0.03, h - (i % 2 ? 0.33 : 0.23), h - 0.03, i % 2 ? LEAF : 0xf2a02c, { fine: true });
}

/** A ceiling fan with a round lamp under it. */
export function fan(k: Kit, a: number, b: number, c = HOME_CEILING, wood = WOOD): void {
  k.cyl(a, b, 0.04, 0.04, c - 0.45, c, IRON, { solid: false, seg: 5 });
  k.cyl(a, b, 0.17, 0.17, c - 0.55, c - 0.42, wood, { solid: false, seg: 8 });
  for (let i = 0; i < 3; i++) {
    const t = i * 2.094 + 0.4;
    k.box(a + Math.sin(t) * 0.68, b + Math.cos(t) * 0.68, 0.2, 1.05, c - 0.5, c - 0.47, wood, { solid: false, rot: t });
  }
  k.cyl(a, b, 0.12, 0.2, c - 0.72, c - 0.55, 0xfff0c0, { mat: 'lamp', seg: 8 });
}

/** A double bed with its head at the back wall (`back`), and a table with a lamp on each side. */
export function bed(k: Kit, a: number, back: number, wood: number, head: number, linen: number, cover: number): void {
  k.box(a, back + 1.5, 2.4, 2.7, 0, 0.42, wood);
  k.box(a, back + 1.55, 2.25, 2.55, 0.42, 0.66, linen, { solid: false });
  k.box(a, back + 2.1, 2.32, 1.5, 0.46, 0.7, cover, { solid: false });
  k.box(a, back + 0.1, 2.7, 0.18, 0, 1.45, head);
  for (const s of [-0.58, 0.58]) k.box(a + s, back + 0.55, 0.85, 0.5, 0.66, 0.84, WHITE, { solid: false });
  for (const s of [-1.65, 1.65]) {
    k.box(a + s, back + 0.4, 0.55, 0.6, 0, 0.55, wood);
    k.cyl(a + s, back + 0.4, 0.05, 0.05, 0.55, 0.85, IRON, { solid: false, seg: 5 });
    k.cyl(a + s, back + 0.4, 0.22, 0.13, 0.85, 1.15, 0xffe2a8, { mat: 'lamp', seg: 8 });
  }
}

/** The open weapon cupboard at the back wall, with what lies on its shelves: guns, a bat, boxes of bullets. */
export function cupboard(k: Kit, a: number, back: number, dark: number, wood: number, trim: number): void {
  const b = back + 0.35;
  k.box(a, back + 0.1, 3.8, 0.2, 0, 2.7, dark);
  for (const s of [-1.9, 0, 1.9]) k.box(a + s, b, 0.12, 0.7, 0, 2.7, wood, { solid: s !== 0 });
  k.box(a, b, 3.8, 0.7, 2.6, 2.72, trim, { solid: false });
  k.box(a, b, 3.8, 0.7, 0, 0.55, wood);
  for (const y of [1.15, 1.8]) k.box(a, b, 3.7, 0.55, y, y + 0.06, wood, { solid: false });
  const gun = (c: number, y: number, w: number, col: number): void => {
    k.box(a + c, b + 0.1, w, 0.09, y + 0.12, y + 0.22, col, { solid: false });
    k.box(a + c - w * 0.32, b + 0.1, 0.12, 0.08, y, y + 0.13, WOOD, { solid: false });
  };
  gun(-0.95, 1.21, 0.95, IRON);
  gun(1, 1.21, 1.1, IRON);
  gun(-1.3, 1.86, 0.45, 0x565b64);
  gun(-0.5, 1.86, 0.45, 0x565b64);
  k.box(a + 1, b + 0.1, 1.2, 0.12, 1.9, 1.99, 0xd9b178, { solid: false });
  for (let i = 0; i < 5; i++) k.box(a - 1.5 + i * 0.75, b + 0.08, 0.42, 0.32, 0.55, 0.78, i % 2 ? 0x6b7a4a : 0x9a6a3c, { solid: false });
  for (const s of [-1, 1]) k.box(a + s * 2.35, back + 0.85, 0.85, 0.08, 0.1, 2.6, wood, { rot: s * 0.35, solid: false }); // its doors, open
}

function hall(k: Kit): void {
  tiles(k, -9.6, 6.4, 0.2, 5.6, FL, MARBLE, TILE, 1.35);
  carpet(k, DOOR - 1.1, DOOR + 1.1, 0.7, 4.2, FL);
  fan(k, -6.8, 2.9);
  fan(k, 3.6, 2.9);
  // Sofa, table and television.
  sofa(k, -8.1, 5, 2.7, TEAL, FL, 1);
  k.box(-8.1, 3, 1.3, 0.7, 0, 0.42, WOOD);
  k.box(-8.1, 0.5, 2.3, 0.5, 0, 0.5, DARKWOOD);
  k.box(-8.1, 0.32, 1.9, 0.1, 0.72, 1.82, 0x15181c, { solid: false });
  k.box(-8.1, 0.38, 1.7, 0.03, 0.8, 1.74, 0x5aa8c8, { mat: 'glass', solid: false });
  // The wooden swing every big house has, on its chains.
  for (const s of [-0.95, 0.95]) for (const t of [-0.3, 0.3]) k.box(4.1 + s, 2.9 + t, 0.05, 0.05, 0.5, HOME_CEILING, 0xc9a24c, { solid: false });
  k.box(4.1, 2.9, 2.1, 0.75, 0.42, 0.54, WOOD);
  k.box(4.1, 3.24, 2.1, 0.07, 0.6, 1.1, WOOD, { solid: false });
  k.box(4.1, 2.85, 1.7, 0.55, 0.54, 0.64, MAROON, { solid: false });
  k.pot(0.6, 5, GOLD, LEAF, undefined, 0);
  k.pot(-3.9, 5, GOLD, LEAF, undefined, 0);
  k.pot(5.9, 0.8, GOLD, LEAF, 0xe0588c, 0);
  // Pictures: hills at sunset, and the river.
  for (const [a, sky, land] of [[-1.4, 0xf2a35e, 0x7c4a5a], [5, 0x9fd0de, 0x3f8a7a]] as const) {
    k.box(a, 0.23, 1.5, 0.05, 1.3, 2.3, GOLD, { solid: false });
    k.box(a, 0.26, 1.3, 0.05, 1.4, 2.2, sky, { solid: false });
    k.box(a, 0.29, 1.3, 0.04, 1.4, 1.72, land, { solid: false });
  }
  for (const a of [-8.4, -5.2, 2, 5.2]) k.window('back', 5.6, a, 1.5, 0.8, 2.1, GOLD);
}

function bedroom(k: Kit): void {
  lay(k, -9.6, -1.6, -7.6, -0.2, FL, 0xb98a5a);
  for (let a = -9; a < -1.7; a += 0.9) lay(k, a, a + 0.03, -7.6, -0.2, FL + 0.01, 0x8f6a45, true);
  carpet(k, -9, -4.6, -5.6, -2.6, FL, TEAL);
  fan(k, -5.6, -3.8);
  bed(k, -7.6, -7.6, WOOD, GOLD, LINEN, MAROON);
  // Wardrobe, mirror and chair.
  k.box(-9.15, -1.7, 0.85, 2.4, 0, 2.4, DARKWOOD);
  for (const t of [-0.6, 0.6]) k.box(-8.71, -1.7 + t, 0.04, 1.05, 0.15, 2.25, WOOD, { solid: false });
  k.box(-1.64, -4.4, 0.06, 1.3, 0.6, 2.2, GOLD, { solid: false });
  k.box(-1.68, -4.4, 0.05, 1.1, 0.7, 2.1, SKY, { solid: false });
  k.box(-2.1, -4.4, 0.6, 1.5, 0, 0.75, WOOD);
  k.window('front', -7.6, -3.6, 1.7, 0.8, 2.1, GOLD);
  k.pot(-2.1, -7, GOLD, LEAF, 0xffc928, 0);
}

/** The cupboard with your weapons, crates, a punching bag and a safe. */
function weaponRoom(k: Kit): void {
  tiles(k, -1.2, 6.4, -7.6, -0.2, FL, 0x8d8a78, 0x7b7968, 1.25);
  fan(k, 2.6, -3.6);
  cupboard(k, 2.6, -7.6, DARKWOOD, WOOD, GOLD);
  crates(k, 5.7, -4.6, 0);
  k.cyl(-0.3, -2.2, 0.27, 0.27, 0.75, 1.9, 0xa8342c, { seg: 10 });
  k.box(-0.3, -2.2, 0.05, 0.05, 1.9, HOME_CEILING, IRON, { solid: false });
  k.box(-0.65, -6.9, 0.9, 0.9, 0, 1.15, IRON);
  k.cyl(-0.65, -6.42, 0.14, 0.14, 0.6, 0.66, GOLD, { solid: false, fine: true, seg: 8 });
  swords(k, 4.95, -0.27, 1.85, -1);
  k.box(6.38, -2.2, 0.06, 1.8, 1.2, 2.2, OLIVE, { solid: false }); // a map of the city
  k.box(6.34, -2.2, 0.05, 1.6, 1.3, 2.1, LINEN, { solid: false });
  for (const [t, y] of [[-0.4, 1.5], [0.2, 1.85], [0.5, 1.45]]) k.box(6.31, -2.2 + t, 0.04, 0.12, y, y + 0.12, 0xd13b32, { fine: true });
}

/** Three bays side by side, open to the yard. `k` and `inside` stand level with the highest ground under it. */
export function garage(k: Kit, inside: Kit, low: number, out = WALL, trim = GOLD): void {
  const [a0, a1, b0, b1] = GARAGE, t = 0.3, lo = -low - 0.6, c = GARAGE_CEILING;
  const wall = roomWall(k, inside, t, out, trim);
  wall('a', b0, a0 - t / 2, a1 + t / 2, lo, c, -1, 0xd8d2c2);
  wall('b', a0, b0, b1, lo, c, -1, 0xd8d2c2);
  wall('b', a1, b0, b1, lo, c, 1, 0xd8d2c2);
  for (const a of [(BAYS[0] + BAYS[1]) / 2, (BAYS[1] + BAYS[2]) / 2]) wall('b', a, b0, b1, lo, c, 0, 0xd8d2c2);
  inside.span(a0, a1, b0, b1, c, c + 0.05, CEILING, { solid: false });
  k.span(a0 - 0.4, a1 + 0.3, b0 - 0.3, b1 + 0.5, c + 0.05, c + 0.35, out, { solid: false });
  k.span(a0 - 0.5, a1 + 0.35, b0 - 0.4, b1 + 0.6, c + 0.35, c + 0.5, trim, { solid: false });
  k.span(a0 - 0.2, a1 + 0.2, b1 - 0.15, b1 + 0.15, c - 0.25, c + 0.05, out, { solid: false });
  k.balustrade(a0 - 0.2, b1 + 0.4, a1 + 0.1, b1 + 0.4, c + 0.5, WHITE, 0.7);
  k.plate((a0 + a1) / 2, b1 + 0.62, c + 0.95, 3.4, 0.8, 8);
  k.box((a0 + a1) / 2, b1 + 0.5, 3.6, 0.2, c + 0.5, c + 1.4, DARKWOOD, { solid: false });
  for (const a of [a0, (BAYS[0] + BAYS[1]) / 2, (BAYS[1] + BAYS[2]) / 2, a1]) {
    k.box(a, b1, 0.5, 0.5, lo, c, out);
    k.box(a, b1, 0.62, 0.62, lo, 0.5, trim, { solid: false });
  }
  for (const [i, a] of BAYS.entries()) {
    // The rolled-up shutter, a strip lamp, shelves with cans, a pile of tyres.
    k.box(a, b1 - 0.25, 2.9, 0.34, c - 0.42, c - 0.05, 0x9aa0a6, { solid: false });
    inside.box(a, -4.6, 0.22, 2.2, c - 0.1, c, 0xfff6dc, { mat: 'lamp' });
    inside.box(a, b0 + 0.35, 2.6, 0.4, 1.7, 1.78, WOOD, { solid: false });
    for (let j = 0; j < 4; j++) inside.cyl(a - 0.9 + j * 0.6, b0 + 0.35, 0.13, 0.13, 1.78, 2.05 + (j % 2) * 0.1, [0xd13b32, 0x3d8fd6, 0xf2b33d, 0x2f9e5b][(i + j) % 4], { solid: false, seg: 7 });
    for (let j = 0; j < 2; j++) inside.cyl(a - 1.15, b0 + 0.55, 0.34, 0.34, j * 0.24, 0.22 + j * 0.24, 0x23262c, { solid: false, seg: 10 });
  }
}
