import type { Kit } from './villaKit';
import {
  A0, A1, A2, A3, B0, B1, B2, B3, B4, BALCONY, BOSS_A, C0, C1, CREAM, F0, F1, GOLD, HALL, IRON, LEAF, MARBLE, MAROON, STAIR, STONE, TEAL, UPPER, WATER, WOOD, carved,
} from './palace';

// What stands inside the palace (palace.ts): paving, carpets, lamps and furniture, room by room.
// Doorways and the way through each room stay clear: tests/palace.test.ts walks the whole route.

const DARK = 0x9c5f49, CASH = 0x5f9a5a, BRASS = 0xd9a93c, LINEN = 0xf4efe4;

export function furnish(k: Kit): void {
  paving(k);
  frontHall(k);
  courtyard(k);
  durbar(k);
  wings(k);
  bossRoom(k);
  sideRooms(k);
  terrace(k);
}

/** A thin layer on a floor. */
export function lay(k: Kit, a0: number, a1: number, b0: number, b1: number, y: number, c: number, fine = false): void {
  k.span(a0, a1, b0, b1, y - 0.03, y, c, { solid: false, fine });
}

/** Square tiles in two colours. */
export function tiles(k: Kit, a0: number, a1: number, b0: number, b1: number, y: number, c1: number, c2: number, size: number): void {
  lay(k, a0, a1, b0, b1, y, c1);
  const n = Math.round((a1 - a0) / size), m = Math.round((b1 - b0) / size), w = (a1 - a0) / n, d = (b1 - b0) / m;
  for (let i = 0; i < n; i++) for (let j = i % 2; j < m; j += 2) lay(k, a0 + i * w, a0 + (i + 1) * w, b0 + j * d, b0 + (j + 1) * d, y + 0.012, c2, true);
}

/** A carpet with a gold border. */
export function carpet(k: Kit, a0: number, a1: number, b0: number, b1: number, y: number, c = MAROON): void {
  lay(k, a0, a1, b0, b1, y + 0.03, GOLD);
  lay(k, a0 + 0.18, a1 - 0.18, b0 + 0.18, b1 - 0.18, y + 0.045, c);
}

function paving(k: Kit): void {
  tiles(k, A0, A3, B2, B3 + 0.4, F0, MARBLE, DARK, 1.6);
  tiles(k, A0, A3, B0, B1, F0, MARBLE, TEAL, 1.75);
  lay(k, A0, A1, B1, B2, F0, 0xcdb894);
  lay(k, A2, STAIR.a, B1, B2, F0, 0xcdb894);
  lay(k, A1, A2, B1, B2, F0, 0xd2b48a);
  tiles(k, -BALCONY, BALCONY, B3 + 0.4, B4, F0, 0xd2b48a, 0xc09c6c, 1.75);
  UPPER.forEach(([a0, a1, b0, b1], i) => {
    if (i === 0) tiles(k, a0, a1, b0, b1, F1, MARBLE, 0x4c4038, 1.4);
    else lay(k, a0, a1, b0, b1, F1, i === 5 || i === 1 ? 0xc99f6d : 0xcdb894);
  });
}

/** A ring of lamps on a chain. */
export function chandelier(k: Kit, a: number, b: number, ceiling: number, r: number): void {
  k.cyl(a, b, 0.04, 0.04, ceiling - 1, ceiling, IRON, { solid: false, seg: 5 });
  k.cyl(a, b, r, r, ceiling - 1.1, ceiling - 1, BRASS, { solid: false, seg: 12 });
  for (let i = 0; i < 8; i++) k.box(a + Math.sin(i * 0.785) * r, b + Math.cos(i * 0.785) * r, 0.14, 0.14, ceiling - 1, ceiling - 0.74, 0xfff0c0, { mat: 'lamp' });
  k.ball(a, b, 0.24, ceiling - 1.2, 0xfff0c0, { mat: 'lamp' });
}

/** A low seat with a back; `rot` turns its front. */
export function sofa(k: Kit, a: number, b: number, w: number, c: number, y: number, back: 1 | -1, along: 'a' | 'b' = 'a'): void {
  const box = (da: number, db: number, wa: number, wb: number, y0: number, y1: number, col: number, solid = true): void =>
    along === 'a' ? k.box(a + da, b + db, wa, wb, y0, y1, col, { solid }) : k.box(a + db, b + da, wb, wa, y0, y1, col, { solid });
  box(0, 0, w, 0.95, y, y + 0.5, c);
  box(0, back * 0.42, w, 0.22, y + 0.5, y + 1.15, c);
  for (const s of [-1, 1]) box(s * (w / 2 - 0.1), 0, 0.2, 0.95, y + 0.5, y + 0.78, BRASS, false);
}

/** Two crossed swords over a round shield, on a wall across `b`. */
export function swords(k: Kit, a: number, b: number, y: number, s: 1 | -1): void {
  k.cyl(a, b, 0.42, 0.42, y - 0.05, y + 0.05, BRASS, { solid: false, seg: 12 });
  for (const t of [-1, 1]) {
    for (let i = 0; i < 5; i++) k.box(a + t * (-0.6 + i * 0.3), b, 0.32, 0.06, y - 0.5 + i * 0.26, y - 0.32 + i * 0.26, 0xcdd3d9, { solid: false, fine: true });
    k.box(a - t * 0.75, b + s * 0.02, 0.2, 0.1, y - 0.72, y - 0.5, WOOD, { solid: false, fine: true });
  }
}

/** A tall picture of the boss: gold frame, dark ground, his face, moustache, white shirt and folded hands. */
function portrait(k: Kit, a: number, b: number, y: number, s: 1 | -1, size: number): void {
  const at = (da: number, w: number, y0: number, y1: number, out: number, c: number): void =>
    k.box(a + da * size, b + s * out, w * size, 0.05, y + y0 * size, y + y1 * size, c, { solid: false });
  at(0, 1.5, 0, 2, 0.02, GOLD);
  at(0, 1.3, 0.1, 1.9, 0.05, 0x3f5a6a);
  at(0, 0.9, 0.1, 0.85, 0.08, LINEN);
  at(0, 0.24, 0.8, 1, 0.09, 0xa8724a);
  at(0, 0.5, 0.95, 1.55, 0.1, 0xb98260);
  at(0, 0.56, 1.5, 1.68, 0.12, 0x1c1a1a);
  at(0, 0.4, 1.1, 1.18, 0.13, 0x1c1a1a);
  for (const t of [-0.12, 0.12]) at(t, 0.17, 1.3, 1.4, 0.13, 0x14161a);
  at(0, 0.3, 0.42, 0.66, 0.12, 0xb98260);
}

export function crates(k: Kit, a: number, b: number, y: number): void {
  k.box(a, b, 1.1, 1.1, y, y + 1, 0x84572f);
  k.box(a, b + 1.2, 1, 1, y, y + 0.9, 0x9a6a3c);
  k.box(a, b + 0.4, 0.95, 0.95, y + 1, y + 1.85, 0x84572f);
}

/** A neat pile of notes. */
function cash(k: Kit, a: number, b: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) k.box(a + (i % 3) * 0.34, b + Math.floor(i / 3) * 0.22, 0.3, 0.17, y, y + 0.12 + (i % 2) * 0.1, CASH, { solid: false, fine: i % 2 === 1 });
}

function frontHall(k: Kit): void {
  carpet(k, -1.5, 1.5, B2 + 0.4, B3 + 0.2, F0);
  carpet(k, 1.5, 15, 0.6, 2.4, F0);
  chandelier(k, 0, 1.5, C0, 1.3);
  for (const s of [-1, 1]) {
    chandelier(k, s * 10.5, 1.5, C0, 0.9);
    carved(k, s * 4.6, B2 + 0.85, F0, C0, CREAM);
    carved(k, s * 8.6, B3 - 0.85, F0, C0, CREAM);
    portrait(k, s * 7.3, B2 + 0.25, F0 + 1.4, 1, 1.15);
    k.pot(s * 3.4, B3 - 1, BRASS, LEAF, undefined, F0);
  }
  sofa(k, -13, B3 - 0.95, 3.4, TEAL, F0, 1);
  sofa(k, -15, 1.4, 2.8, TEAL, F0, -1, 'b');
  k.box(-13, 1.6, 1.5, 0.8, F0, F0 + 0.45, WOOD);
  sofa(k, 12, B3 - 0.95, 3, TEAL, F0, 1);
  swords(k, -14, B2 + 0.3, F0 + 2.4, 1);
}

/** Open to the sky: a fountain in the middle, four pillars with creepers, pots. */
function courtyard(k: Kit): void {
  const a = 0, b = (B1 + B2) / 2;
  for (let i = 0; i < 3; i++) lay(k, a - 5.6 + i * 0.9, a + 5.6 - i * 0.9, b - 3.8 + i * 0.7, b + 3.8 - i * 0.7, F0 + 0.012 * (i + 1), i % 2 ? 0xd2b48a : 0xb98a5a);
  k.cyl(a, b, 1.9, 1.9, F0, F0 + 0.6, CREAM, { seg: 8 });
  k.cyl(a, b, 1.6, 1.6, F0 + 0.5, F0 + 0.63, WATER, { mat: 'water', solid: false, seg: 8 });
  k.cyl(a, b, 0.3, 0.2, F0 + 0.6, F0 + 1.7, CREAM);
  k.cyl(a, b, 0.25, 0.85, F0 + 1.7, F0 + 2, CREAM, { solid: false, seg: 10 });
  k.cyl(a, b, 0.22, 0.02, F0 + 2, F0 + 3, 0xcfeaf5, { mat: 'water', solid: false, seg: 6 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    k.pot(s * 5.9, b + t * 3.9, STONE, LEAF, t > 0 ? 0xe0588c : 0xffc928, F0);
    k.pot(s * 3.6, b + t * 4.1, STONE, 0x3f7a3a, undefined, F0);
    k.lantern(s * 6.6, b + t * 2.6, F0 + 2.5, 0.34);
  }
}

/** The long hall at the back, where the boss sits on a raised seat and people wait. */
function durbar(k: Kit): void {
  carpet(k, -1.4, 1.4, -15.6, B1 + 0.1, F0);
  chandelier(k, 0, -14.6, C0, 1.4);
  for (const s of [-1, 1]) chandelier(k, s * 9, -15.5, C0, 0.9);
  // Two low steps and the seat, against the back wall.
  k.span(-3.4, 3.4, -18.75, -15.9, F0, F0 + 0.2, CREAM, { solid: false });
  k.walk(-3.4, 3.4, -18.75, -15.9, F0 + 0.2);
  k.span(-2.4, 2.4, -18.75, -16.6, F0 + 0.2, F0 + 0.4, MAROON, { solid: false });
  k.walk(-2.4, 2.4, -18.75, -16.6, F0 + 0.4);
  k.box(0, -17.9, 1.7, 1.2, F0 + 0.4, F0 + 0.95, GOLD);
  k.box(0, -18.45, 1.9, 0.3, F0 + 0.4, F0 + 2.6, GOLD);
  k.box(0, -18.28, 1.4, 0.08, F0 + 1.05, F0 + 2.3, MAROON, { solid: false });
  for (const s of [-1, 1]) {
    k.box(s * 0.85, -17.9, 0.25, 1.2, F0 + 0.95, F0 + 1.25, GOLD, { solid: false });
    k.ball(s * 0.85, -18.45, 0.2, F0 + 2.75, GOLD);
    k.at(s * 4.3, -17.4, k.y + F0).lion(0, 0, 0xd9b45a, 0xa8672f, STONE);
    carved(k, s * 6.6, B1 - 0.85, F0, C0, CREAM);
    sofa(k, s * 9.4, B0 + 1, 3.6, MAROON, F0, -1);
    k.box(s * 13.6, B0 + 1, 1.2, 1, F0, F0 + 0.8, WOOD);
    k.lantern(s * 13.6, B0 + 1, F0 + 0.8, 0.4);
  }
  portrait(k, 0, B0 + 0.3, F0 + 2.8, 1, 0.75);
}

function wings(k: Kit): void {
  // Left: the kitchen and a long table with food.
  k.box(-13.4, -7, 1.5, 5, F0 + 0.72, F0 + 0.84, WOOD, { solid: true });
  k.box(-13.4, -7, 1, 4.4, F0, F0 + 0.72, WOOD, { solid: false });
  for (let i = 0; i < 4; i++) {
    k.cyl(-13.4 + (i % 2 ? 0.3 : -0.3), -8.8 + i * 1.2, 0.24, 0.3, F0 + 0.84, F0 + 1.02, i % 2 ? BRASS : LINEN, { solid: false, seg: 8 });
    k.box(-11.95, -8.8 + i * 1.2, 0.5, 0.5, F0, F0 + 0.5, WOOD);
  }
  k.span(A0 + 0.3, A0 + 1.1, -11.4, -10.2, F0, F0 + 1, 0x9aa0a6);
  for (const b of [-11.1, -10.5]) k.cyl(A0 + 0.7, b, 0.24, 0.24, F0 + 1, F0 + 1.35, BRASS, { solid: false, seg: 8 });
  chandelier(k, -11.5, -7, C0, 0.7);
  // Right: the guards' room, with a table, stools, crates and a rack of sticks.
  k.cyl(10, -5.2, 0.85, 0.85, F0 + 0.68, F0 + 0.8, WOOD, { seg: 10 });
  k.cyl(10, -5.2, 0.14, 0.2, F0, F0 + 0.68, WOOD, { solid: false });
  for (let i = 0; i < 3; i++) k.cyl(10 + Math.sin(i * 2.1) * 1.4, -5.2 + Math.cos(i * 2.1) * 1.3, 0.24, 0.24, F0, F0 + 0.48, HALL, { seg: 7 });
  crates(k, 8.1, -11.1, F0);
  k.box(STAIR.a - 0.45, -9.2, 0.25, 2.4, F0, F0 + 1.3, WOOD);
  for (let i = 0; i < 6; i++) k.box(STAIR.a - 0.5, -10.2 + i * 0.4, 0.07, 0.07, F0 + 0.2, F0 + 1.9, 0xa77b3f, { fine: true });
  chandelier(k, 10, -7, C0, 0.7);
}

/** Upstairs at the front, with the balcony over the yard: his table, chair, sofas and safe. */
function bossRoom(k: Kit): void {
  carpet(k, -6.4, 6.4, -0.9, 3.9, F1, 0x7c2330);
  chandelier(k, 0, 1.5, C1, 1.5);
  k.box(-4.7, 1.5, 1.2, 3.2, F1, F1 + 0.92, WOOD);
  k.box(-4.7, 1.5, 1.4, 3.4, F1 + 0.92, F1 + 1.02, GOLD, { solid: false });
  cash(k, -5, 0.3, F1 + 1.02, 6);
  k.box(-6.3, 1.5, 0.95, 1.1, F1, F1 + 0.6, MAROON);
  k.box(-6.75, 1.5, 0.25, 1.2, F1 + 0.6, F1 + 2, MAROON);
  k.box(-6.75, 1.5, 0.2, 1.4, F1 + 2, F1 + 2.15, GOLD, { solid: false });
  sofa(k, 4.6, 4, 3, TEAL, F1, 1);
  sofa(k, 4.6, -1.1, 2.6, TEAL, F1, -1);
  k.box(4.6, 1.5, 1.6, 0.9, F1, F1 + 0.42, WOOD);
  for (const s of [-1, 1]) {
    portrait(k, s * 6.4, B2 + 0.25, F1 + 1.3, 1, 1.2);
    k.pot(s * 8, B3 - 1, BRASS, LEAF, undefined, F1);
    k.pot(s * 8.2, B4 - 1, STONE, LEAF, 0xe0588c, F1);
    k.lantern(s * 2.7, B3 + 0.45, F1 + 2.4, 0.34);
  }
  swords(k, -4.4, B3 - 0.3, F1 + 2.5, -1);
  // His chair on the balcony.
  k.box(-3.4, B4 - 1.8, 0.8, 0.8, F1, F1 + 0.5, WOOD);
  k.box(-3.4, B4 - 2.2, 0.8, 0.14, F1 + 0.5, F1 + 1.4, WOOD);
}

/** The guards' landing and waiting room on one side, bedroom and treasury on the other. */
function sideRooms(k: Kit): void {
  chandelier(k, 12.5, 1.5, C1, 0.8);
  chandelier(k, -12.5, 1.5, C1, 0.8);
  carpet(k, BOSS_A + 0.4, 15, 0.4, 2.6, F1, TEAL);
  sofa(k, 13, B3 - 0.95, 3.2, MAROON, F1, 1);
  k.box(15.2, -1, 0.7, 1.2, F1, F1 + 1, WOOD);
  // The bed.
  k.box(-14.3, 2.6, 2.6, 3, F1, F1 + 0.55, WOOD);
  k.box(-14.2, 2.6, 2.3, 2.8, F1 + 0.55, F1 + 0.78, LINEN, { solid: false });
  k.box(-13.5, 2.6, 1.2, 2.82, F1 + 0.6, F1 + 0.84, MAROON, { solid: false });
  for (const s of [-0.7, 0.7]) k.box(-15.1, 2.6 + s, 0.5, 0.9, F1 + 0.78, F1 + 0.95, GOLD, { solid: false });
  k.box(-15.6, 2.6, 0.2, 3.2, F1, F1 + 1.7, GOLD);
  // The treasury: the safe with its door open, chests, piles of notes.
  k.box(-15, -4.2, 1.1, 1.3, F1, F1 + 1.7, IRON);
  k.box(-14.42, -4.2, 0.06, 1, F1 + 0.15, F1 + 1.55, CASH, { solid: false });
  k.box(-14, -3.45, 1, 0.12, F1 + 0.05, F1 + 1.65, 0x565b64);
  for (const b of [-6.6, -8.2, -9.8]) {
    k.box(-15, b, 1, 1.2, F1, F1 + 0.6, WOOD);
    k.box(-15, b, 1.04, 0.16, F1, F1 + 0.62, GOLD, { solid: false });
    cash(k, -15.3, b - 0.35, F1 + 0.6, 6);
  }
  k.box(-9.3, -10.8, 2.6, 1, F1, F1 + 0.85, WOOD);
  cash(k, -10.2, -11.1, F1 + 0.85, 9);
  chandelier(k, -11.5, -7, C1, 0.7);
  // The landing.
  chandelier(k, 10, -7, C1, 0.7);
  crates(k, 8.1, -11.1, F1);
}

/** Over the durbar hall: open sky, planters, a rope bed and a water tank. */
function terrace(k: Kit): void {
  for (const a of [-12.5, -7.5, 7.5, 12.5]) {
    k.box(a, B0 + 1.1, 2.4, 0.8, F1, F1 + 0.55, STONE);
    for (const d of [-0.7, 0, 0.7]) k.ball(a + d, B0 + 1.1, 0.42, F1 + 0.85, LEAF);
  }
  k.box(-4.5, -14.6, 2, 1, F1 + 0.34, F1 + 0.44, 0xe6d3a8, { solid: true });
  for (const s of [-0.95, 0.95]) for (const t of [-0.45, 0.45]) k.box(-4.5 + s, -14.6 + t, 0.1, 0.1, F1, F1 + 0.55, WOOD, { solid: false });
  k.cyl(3.6, B0 + 1.6, 0.85, 0.85, F1, F1 + 1.9, 0x23262c, { seg: 12 });
  k.cyl(3.6, B0 + 1.6, 0.3, 0.3, F1 + 1.9, F1 + 2.1, 0x23262c, { solid: false, seg: 8 });
  for (const s of [-1, 1]) k.lantern(s * (A2 + 0.6), B1 - 0.5, F1 + 2.5, 0.34);
}
