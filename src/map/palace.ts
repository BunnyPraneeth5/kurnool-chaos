import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { pointInRing } from '../util/rng';
import { Kit, outline, type Part, type Plate, type Walk } from './villaKit';
import { furnish } from './palaceFurniture';

// The Old City boss's palace (task A.7a): an invented place on open land by the river road; the map
// file only says where its middle is and which way the gate faces. Like the villas, one list of parts
// (villaKit.ts) is what palaceMesh.ts draws and what the collision world makes its walls from. You
// can walk through it: gate, yard, front hall, courtyard, durbar hall, and upstairs the boss's room
// with its balcony, a treasury and a terrace. What stands in the rooms is in palaceFurniture.ts.
//
// The plan's own axes: `a` goes across (to the left when you look at the front), `b` forward,
// out of the gate towards the river.

/** Working name until Bunny picks the boss's (docs/design/areas-and-missions.md). */
export const PALACE_NAME = 'Sultan Mahal';

/** Half the compound across and deep (m). */
export const HALF_A = 26, HALF_B = 22;
/** Half the opening in the front gate, and the drive down to the road: how far out it ends. */
export const GATE_HALF = 3.4, DRIVE_END = 36.5;
/** The small gate at the back, in the side wall: its middle along `b`, half its width, where its path ends. */
export const BACK_GATE = { b: -15, half: 1.5, end: 29 };
/** The house: its walls from the outside to the courtyard. */
export const A0 = -16, A1 = -7, A2 = 7, A3 = 16;
export const B0 = -19, B1 = -12, B2 = -2, B3 = 5;
/** Front of the veranda, which carries the boss's balcony. */
export const B4 = 8.9, BALCONY = 9.4;
/** Walls between the boss's room and the rooms beside it. */
export const BOSS_A = 9;
/** The stairs: between this wall and the outer one, from the front hall up to the landing. */
export const STAIR = { a: 12.8, b0: -2.4, step: 0.45, n: 16 };
const LANDING_B = STAIR.b0 - STAIR.step * STAIR.n;

/** Heights above the yard: floors, ceilings and the top of the roof slab. */
export const F0 = 0.7, F1 = 5.5, C0 = F1 - 0.3, C1 = F1 + 4.4, ROOF = C1 + 0.3;
export const WALL_H = 3.4;
const T = 0.5; // walls of the house
/** Floors to walk on reach this far over each other, so there is no hairline gap to fall through. */
const LAP = 0.05;

export const SAND = 0xd8ad74, STONE = 0xb98a5a, CREAM = 0xd8c49e, MAROON = 0x7c2d28, GOLD = 0xe0b64c, WOOD = 0x5f3a22, IRON = 0x3a3d44;
export const MARBLE = 0xd2c8b6, HALL = 0xa8483a, TEAL = 0x2f6a62, LEAF = 0x4c9a45, CEILING = 0xc9b594, HEDGE = 0x3f7a3a, WATER = 0x4cd0ee;

type Rect = [number, number, number, number];

export interface Room {
  ring: Pt[];
  /** you are in it with your feet between these heights (world) */
  y0: number;
  y1: number;
  ceiling: number;
}

/** Plan to world. */
export function palaceAt(map: MapData, a: number, b: number): Pt {
  const p = spot(map), s = Math.sin(p.heading), c = Math.cos(p.heading);
  return [p.x + a * c + b * s, p.z - a * s + b * c];
}

/**
 * Vehicles his people keep here, for anybody to take (the chase needs one): a motorbike on the drive
 * in the yard and a car outside, beside the ramp. `a`, `b` as above, `turn` from facing out of the gate.
 */
export function palaceParking(map: MapData): { type: 'bike' | 'car'; x: number; z: number; a: number }[] {
  if (!map.palace) return [];
  const at = (type: 'bike' | 'car', a: number, b: number, turn: number): { type: 'bike' | 'car'; x: number; z: number; a: number } => {
    const [x, z] = palaceAt(map, a, b);
    return { type, x, z, a: map.palace!.heading + turn };
  };
  return [at('bike', -2.1, 14.8, 0), at('car', -7.4, 30, 0)];
}

/** World to plan. */
export function palacePlanAt(map: MapData, x: number, z: number): Pt {
  const p = spot(map), s = Math.sin(p.heading), c = Math.cos(p.heading), dx = x - p.x, dz = z - p.z;
  return [dx * c - dz * s, dx * s + dz * c];
}

function spot(map: MapData): NonNullable<MapData['palace']> {
  if (!map.palace) throw new Error('This map has no palace');
  return map.palace;
}

/** Inside the outer walls. */
export function inPalace(map: MapData, x: number, z: number): boolean {
  if (!map.palace) return false;
  const [a, b] = palacePlanAt(map, x, z);
  return Math.abs(a) < HALF_A && Math.abs(b) < HALF_B;
}

/** The yard is one level terrace, just above the highest ground inside the walls (the river side drops 3 m). */
export function yardY(map: MapData): number {
  let top = -Infinity;
  for (let a = -HALF_A; a <= HALF_A; a += 2) for (let b = -HALF_B; b <= HALF_B; b += 2) top = Math.max(top, groundY(...palaceAt(map, a, b)));
  return top + 0.15;
}

export interface PalacePlan {
  /** walls, roofs and the yard */
  outer: Part[];
  /** what you only see from inside */
  inner: Part[];
  walks: Walk[];
  plates: Plate[];
}

/** An opening in a wall: its middle along the wall, width and height; arched unless it says not. */
interface Gap {
  c: number;
  w: number;
  h: number;
  flat?: boolean;
}

/** Everything that stands in the palace, in plan metres and world heights. */
export function palacePlan(map: MapData): PalacePlan {
  const plan: PalacePlan = { outer: [], inner: [], walks: [], plates: [] };
  if (!map.palace) return plan;
  const y = yardY(map);
  const level = (): number => y;
  const k = new Kit(level, plan.outer, plan.walks, plan.plates, 0, 0, 1, 1, y);
  const ground = (a: number, b: number): number => groundY(...palaceAt(map, a, b)) - y;
  compound(k, ground);
  yard(k);
  const inside = new Kit(level, plan.inner, plan.walks, plan.plates, 0, 0, 1, 1, y);
  house(k, inside);
  furnish(inside);
  return plan;
}

/* ---------- the walls round it ---------- */

function compound(k: Kit, ground: (a: number, b: number) => number): void {
  // Outer wall in short lengths, each going down to the ground outside.
  const run = (a0: number, b0: number, a1: number, b1: number): void => {
    const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / 6)), along = Math.abs(a1 - a0) > Math.abs(b1 - b0);
    const at = (t: number): Pt => [a0 + (a1 - a0) * t, b0 + (b1 - b0) * t];
    for (let i = 0; i < n; i++) {
      const [a, b] = at((i + 0.5) / n), l = L / n, low = Math.min(ground(...at(i / n)), ground(...at((i + 1) / n)), 0) - 0.8;
      const piece = (y0: number, y1: number, w: number, c: number, solid: boolean): void => k.box(a, b, along ? l : w, along ? w : l, y0, y1, c, { solid });
      piece(low, WALL_H, 0.7, SAND, true);
      piece(low, 0.35, 1, STONE, false);
      piece(WALL_H, WALL_H + 0.18, 0.95, CREAM, false);
      const [pa, pb] = at(i / n);
      if (i > 0) {
        k.box(pa, pb, 1.1, 1.1, low, WALL_H + 0.45, STONE);
        k.roof(pa - 0.62, pa + 0.62, pb - 0.62, pb + 0.62, WALL_H + 0.45, WALL_H + 0.95, 0.58, 0.58, MAROON);
      }
    }
    k.battlements(a0, b0, a1, b1, WALL_H + 0.18, SAND);
  };
  const G = GATE_HALF + 3.2, back = BACK_GATE;
  run(-HALF_A, HALF_B, -G, HALF_B);
  run(G, HALF_B, HALF_A, HALF_B);
  run(-HALF_A, -HALF_B, HALF_A, -HALF_B);
  run(HALF_A, -HALF_B, HALF_A, HALF_B);
  run(-HALF_A, back.b + back.half + 0.8, -HALF_A, HALF_B);
  run(-HALF_A, -HALF_B, -HALF_A, back.b - back.half - 0.8);
  // Round towers at the corners.
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const a = s * HALF_A, b = t * HALF_B, low = Math.min(ground(a, b), 0) - 1.5;
    k.cyl(a, b, 2.5, 2.1, low, WALL_H + 1.5, SAND, { seg: 12 });
    k.cyl(a, b, 2.45, 2.45, WALL_H + 1.5, WALL_H + 1.85, CREAM, { solid: false, seg: 12 });
    k.dome(a, b, 2, WALL_H + 1.85, WALL_H + 3.9, MAROON);
    k.cyl(a, b, 0.12, 0.02, WALL_H + 3.8, WALL_H + 5, GOLD, { solid: false, seg: 5 });
  }
  frontGate(k, ground);
  backGate(k, ground);
}

/** Two towers with a pointed arch between them, the big wooden leaves standing open, and the ramp to the road. */
function frontGate(k: Kit, ground: (a: number, b: number) => number): void {
  const g = GATE_HALF;
  for (const s of [-1, 1]) {
    const a = s * (g + 1.6), low = Math.min(ground(a, HALF_B + 2), 0) - 1;
    k.box(a, HALF_B, 3.2, 4, low, 7.6, SAND);
    k.box(a, HALF_B, 3.5, 4.3, low, 1.1, STONE, { solid: false });
    for (const h of [3.7, 7.4]) k.box(a, HALF_B, 3.5, 4.3, h, h + 0.3, CREAM, { solid: false });
    k.window('front', HALF_B + 2, a, 1.1, 4.7, 1.9, CREAM);
    k.window('back', HALF_B - 2, a, 1.1, 4.7, 1.9, CREAM);
    k.chhatri(a, HALF_B, 2.8, 7.7, CREAM, MAROON);
    k.lantern(a, HALF_B + 2.35, 2.5, 0.45);
    k.lantern(a, HALF_B - 2.35, 2.5, 0.45);
    // A leaf of the gate, folded back along the inside, with iron bands and spikes.
    const la = s * (g - 0.14), lb = HALF_B - 2 - g / 2;
    k.box(la, lb, 0.22, g, 0.05, 4.2, WOOD);
    for (const h of [0.6, 2, 3.4]) {
      k.box(la - s * 0.13, lb, 0.06, g - 0.1, h, h + 0.22, IRON, { fine: true });
      for (let i = 0; i < 5; i++) k.box(la - s * 0.2, lb - g / 2 + (g * (i + 0.5)) / 5, 0.12, 0.12, h + 0.05, h + 0.17, GOLD, { fine: true });
    }
  }
  k.arch(0, HALF_B, g * 2, 3.4, 3, 6.4, g * 2, 2.6, SAND);
  k.box(0, HALF_B, g * 2 + 0.1, 3.8, 6.4, 6.7, CREAM, { solid: false });
  k.battlements(-g, HALF_B + 1.4, g, HALF_B + 1.4, 6.7, SAND);
  k.battlements(-g, HALF_B - 1.4, g, HALF_B - 1.4, 6.7, SAND);
  k.plates.push({ u: 0, v: HALF_B + 1.74, y: k.y + 5.98, rot: 0, w: 4.6, h: 0.7, text: 0 });
  // The ramp: a slab in lengths that follow its slope, a low wall each side.
  const L = DRIVE_END - HALF_B - 2, n = 7;
  for (let i = 0; i < n; i++) {
    const b = HALF_B + 2 + (L * (i + 0.5)) / n, top = driveHeight(k.y, ground, b) - k.y, low = Math.min(ground(-g, b), ground(g, b)) - 0.8;
    for (const s of [-1, 1]) {
      k.box(s * (g + 0.3), b, 0.6, L / n + 0.02, low, top + 0.75, SAND);
      k.box(s * (g + 0.3), b, 0.8, L / n + 0.02, top + 0.75, top + 0.9, CREAM, { solid: false });
    }
  }
  for (const s of [-1, 1]) k.at(s * (g + 1.7), HALF_B + 3.2, k.y + Math.min(0, ground(s * (g + 1.7), HALF_B + 3.2)) + 1.6).lion(0, 0, 0xd9b45a, 0xa8672f, STONE);
}

function backGate(k: Kit, ground: (a: number, b: number) => number): void {
  const { b, half } = BACK_GATE;
  for (const s of [-1, 1]) {
    const c = b + s * (half + 0.5), low = Math.min(ground(-HALF_A, c), 0) - 0.8;
    k.box(-HALF_A, c, 1.1, 1, low, WALL_H + 0.7, STONE);
    k.box(-HALF_A, c, 1.3, 1.2, WALL_H + 0.7, WALL_H + 0.95, CREAM, { solid: false });
  }
  k.box(-HALF_A, b, 0.7, half * 2, 2.9, WALL_H + 0.4, SAND, { solid: false });
  k.box(-HALF_A + half / 2 + 0.3, b - half + 0.06, half, 0.12, 0.05, 2.7, WOOD); // the door, standing open
  k.lantern(-HALF_A - 0.7, b + half + 0.5, 2.2, 0.32);
}

/* ---------- the yard ---------- */

function yard(k: Kit): void {
  for (const s of [-1, 1]) {
    // Fountain beds, elephants facing the gate, cut bushes along the drive, trees and lamps.
    k.elephant(s * 6.2, 14.6, 0x8d8a86, MAROON, STONE);
    for (const b of [11.4, 17.6]) k.pot(s * 5.4, b, STONE, LEAF, 0xe0588c);
    k.box(s * 15.5, 14.4, 11, 0.5, -0.1, 0.45, STONE);
    k.at(s * 15.5, 15.3).flowerBed(-5.4, 5.4, -0.6, 0.6, [0xe0588c, 0xffc928, 0xffffff]);
    for (const [a, b, h] of [[23, 17, 1.2], [22.5, 5, 1], [22.8, -8, 1.25], [20, -19.5, 0.95]]) {
      if (s < 0 && b < -10) continue; // the way in from the back gate
      k.cyl(s * a, b, 0.28, 0.18, -0.2, 2.6 * h, WOOD, { seg: 7 });
      k.ball(s * a, b, 1.9 * h, 3.6 * h, LEAF);
      k.ball(s * a + 0.8, b + 0.6, 1.3 * h, 4.8 * h, 0x57a34c);
      k.ball(s * a - 0.7, b - 0.6, 1.2 * h, 4.4 * h, HEDGE, { fine: true });
    }
    for (const [a, b] of LAMP_POSTS) {
      k.box(s * a, b, 0.4, 0.4, 0, 0.5, STONE);
      k.cyl(s * a, b, 0.09, 0.07, 0.5, 3.6, IRON, { solid: false, seg: 6 });
      k.lantern(s * a, b, 3.6, 0.42);
    }
    // Things to hide behind.
    for (const [a, b, h] of [[18.6, 9.4, 1.1], [19.9, 9.3, 1.1], [19.2, 9.3, 2.1]]) k.box(s * a, b, 1.2, 1.2, h - 1.1, h, h > 1.5 ? 0x9a6a3c : 0x84572f);
    k.box(s * 21.4, -2, 1.1, 3.2, 0, 1.05, 0x8a7a5c);
  }
  k.pot(-9.8, 9.8, STONE, HEDGE);
  k.pot(9.8, 9.8, STONE, HEDGE);
}

/** Lamp posts in the yard, on both sides: [a, b]. */
export const LAMP_POSTS: readonly Pt[] = [[4.6, 18.4], [11.5, 11.2], [21, 12], [20.6, -5], [18.4, -10.5]];

/* ---------- the house ---------- */

function house(k: Kit, inside: Kit): void {
  // Floors: stone underneath, the paving of each room on top (palaceFurniture.ts).
  k.span(A0 - 0.4, A3 + 0.4, B0 - 0.4, B3 + 0.4, -0.4, F0 - 0.03, STONE, { solid: false });
  k.walk(A0 - 0.4, A3 + 0.4, B0 - 0.4, B3 + 0.4, F0);
  k.span(-BALCONY, BALCONY, B3 + 0.4, B4, -0.4, F0, STONE, { solid: false });
  k.walk(-BALCONY, BALCONY, B3 + 0.4, B4, F0);
  k.at(0, B4, k.y + F0).steps(-3.6, 3.6, 0, 3, F0, CREAM, STONE);
  for (const [a0, a1, b0, b1] of UPPER) {
    k.span(a0, a1, b0, b1, C0, F1 - 0.03, CREAM, { solid: false });
    k.walk(a0 - LAP, a1 + LAP, b0 - LAP, b1 + LAP, F1);
    inside.span(a0 + 0.1, a1 - 0.1, b0 + 0.1, b1 - 0.1, C0 - 0.03, C0, CEILING, { solid: false });
  }

  /** A wall along `a` (at b = m) or along `b`, painted outside and inside, with openings. `s`: which side is outside, 0 = neither. */
  const wall = (dir: 'a' | 'b', m: number, c0: number, c1: number, y0: number, y1: number, s: -1 | 0 | 1, cIn: number, gaps: Gap[] = []): void => {
    const box = (from: number, to: number, lo: number, hi: number, solid: boolean): void => {
      if (to - from < 0.01) return;
      const half = (side: number, t: number, kit: Kit, c: number): void => {
        const at = m + side;
        if (dir === 'a') kit.span(from, to, at - t / 2, at + t / 2, lo, hi, c, { solid });
        else kit.span(at - t / 2, at + t / 2, from, to, lo, hi, c, { solid });
      };
      if (s === 0) half(0, T, inside, cIn);
      else {
        half((s * T) / 4, T / 2, k, SAND);
        half((-s * T) / 4, T / 2, inside, cIn);
      }
    };
    let at = c0;
    for (const g of [...gaps].sort((p, q) => p.c - q.c)) {
      box(at, g.c - g.w / 2, y0, y1, true);
      at = g.c + g.w / 2;
      box(g.c - g.w / 2, at, y0 + g.h, y1, false);
      if (g.flat) continue;
      const rise = Math.min(1.5, g.w * 0.42), top = y0 + g.h, kit = s === 0 ? inside : k;
      if (dir === 'a') kit.arch(g.c, m, g.w, T * 0.9, top - rise, top, g.w, rise * 0.94, CREAM);
      else kit.arch(m, g.c, g.w, T * 0.9, top - rise, top, g.w, rise * 0.94, CREAM, Math.PI / 2);
      // A carved frame down both sides.
      for (const e of [-1, 1]) {
        const c = g.c + e * (g.w / 2 + 0.12);
        if (dir === 'a') kit.box(c, m, 0.24, T + 0.16, y0, top, CREAM, { solid: false });
        else kit.box(m, c, T + 0.16, 0.24, y0, top, CREAM, { solid: false });
      }
    }
    box(at, c1, y0, y1, true);
  };

  // Downstairs.
  const lo = F0 - 0.05, hi = C0;
  wall('a', B3, A0, A3, lo, hi, 1, HALL, [{ c: -6.6, w: 2.6, h: 3.3 }, { c: 0, w: 4, h: 4 }, { c: 6.6, w: 2.6, h: 3.3 }]);
  wall('a', B2, A0, A3, lo, hi, 0, CREAM, [{ c: -11.5, w: 2.4, h: 3.2 }, { c: 0, w: 5, h: 4 }, { c: 10, w: 2.2, h: 3.2 }, { c: 14.4, w: 2.5, h: 4.1 }]);
  wall('a', B1, A0, A3, lo, hi, 0, CREAM, [{ c: -11.5, w: 2.4, h: 3.2 }, { c: 0, w: 5, h: 4 }, { c: 10, w: 2.2, h: 3.2 }]);
  wall('a', B0, A0, A3, lo, hi, -1, TEAL, [{ c: -6.4, w: 2.2, h: 3 }]);
  wall('b', A0, B0, B3, lo, hi, -1, HALL);
  wall('b', A3, B0, B3, lo, hi, 1, HALL);
  wall('b', A1, B1, B2, lo, hi, 0, CREAM, [{ c: -7, w: 3.2, h: 3.5 }]);
  wall('b', A2, B1, B2, lo, hi, 0, CREAM, [{ c: -7, w: 3.2, h: 3.5 }]);
  wall('b', STAIR.a, B1, B2, lo, hi, 0, CREAM);

  // Upstairs.
  const lo1 = F1 - 0.3, hi1 = C1;
  wall('a', B3, A0, A3, lo1, hi1, 1, TEAL, [{ c: 0, w: 4.4, h: 4 }]);
  wall('a', B2, A0, A3, lo1, hi1, 0, CREAM, [{ c: -11.5, w: 2.4, h: 3.5 }, { c: 0, w: 5, h: 4 }, { c: 10, w: 2.4, h: 3.5 }]);
  wall('a', B1, A0, A1, lo1, hi1, 0, CREAM, [{ c: -11.5, w: 2.4, h: 3.5 }]);
  wall('a', B1, A2, A3, lo1, hi1, 0, CREAM, [{ c: 10, w: 2.4, h: 3.5 }]);
  wall('b', A0, B1, B3, lo1, hi1, -1, HALL);
  wall('b', A3, B1, B3, lo1, hi1, 1, HALL);
  wall('b', A1, B1, B2, lo1, hi1, 0, CREAM, [{ c: -7, w: 4, h: 3.7 }]);
  wall('b', A2, B1, B2, lo1, hi1, 0, CREAM, [{ c: -7, w: 4, h: 3.7 }]);
  for (const s of [-1, 1]) wall('b', s * BOSS_A, B2, B3, lo1, hi1, 0, CREAM, [{ c: 1.5, w: 2.4, h: 3.5 }]);

  // Railings: over the courtyard, round the stairs, the balcony and the terrace.
  k.balustrade(-2.5, B2, 2.5, B2, F1, CREAM);
  for (const a of [A1, A2]) k.balustrade(a, -9, a, -5, F1, CREAM);
  k.balustrade(STAIR.a, LANDING_B, STAIR.a, B2 - T / 2, F1, CREAM);
  k.balustrade(-BALCONY + 0.2, B4 - 0.2, BALCONY - 0.2, B4 - 0.2, F1, CREAM);
  for (const s of [-1, 1]) {
    k.balustrade(s * (BALCONY - 0.2), B3 + T / 2, s * (BALCONY - 0.2), B4 - 0.2, F1, CREAM);
    k.balustrade(s * (A3 - 0.2), B0 + 0.2, s * (A3 - 0.2), B1 - T / 2, F1, CREAM);
  }
  k.balustrade(A0 + 0.2, B0 + 0.2, A3 - 0.2, B0 + 0.2, F1, CREAM);
  k.balustrade(A1 + T / 2, B1, A2 - T / 2, B1, F1, CREAM);

  // Stairs.
  for (let i = 0; i < STAIR.n; i++) {
    const b1 = STAIR.b0 - i * STAIR.step, b0 = b1 - STAIR.step, y = F0 + ((F1 - F0) * (i + 1)) / STAIR.n;
    inside.span(STAIR.a + T / 2, A3 - T / 2, b0, b1, F0, y, i % 2 ? MARBLE : 0xdccfb8, { solid: false });
    inside.span(STAIR.a + 0.8, A3 - 0.8, b0, b1 + 0.02, y, y + 0.03, MAROON, { solid: false });
    k.walk(STAIR.a, A3, b0 - LAP, b1 + LAP, y);
  }

  // The veranda: carved pillars with pointed arches, holding up the boss's balcony.
  const pillars = [-9, -5.4, -1.9, 1.9, 5.4, 9];
  for (const a of pillars) carved(k, a, B4 - 0.45, F0, C0, CREAM);
  for (let i = 1; i < pillars.length; i++) {
    const w = pillars[i] - pillars[i - 1];
    k.arch((pillars[i] + pillars[i - 1]) / 2, B4 - 0.45, w, 0.42, C0 - 1.35, C0, w - 0.6, 1.1, SAND);
  }
  for (const s of [-1, 1]) k.arch(s * 9, (B3 + B4) / 2, B4 - B3, 0.42, C0 - 1.35, C0, B4 - B3 - 0.7, 1.1, SAND, Math.PI / 2);
  k.span(-BALCONY - 0.15, BALCONY + 0.15, B3, B4 + 0.15, C0, C0 + 0.16, MAROON, { solid: false });

  // Windows, bands and jharokhas on the outside.
  k.windows('front', B3 + T / 2, 9.6, A3 - 0.4, 2, 1.3, F0 + 1, 2.3, CREAM);
  k.windows('front', B3 + T / 2, A0 + 0.4, -9.6, 2, 1.3, F0 + 1, 2.3, CREAM);
  for (const s of [-1, 1]) {
    k.windows('front', B3 + T / 2, s < 0 ? -8.6 : 2.8, s < 0 ? -2.8 : 8.6, 2, 1.4, F1 + 0.9, 2.3, CREAM);
    const face = s < 0 ? 'left' : 'right', m = s * (A3 + T / 2);
    k.windows(face, m, B0, B3, 6, 1.2, F0 + 1.2, 2, CREAM);
    k.windows(face, m, B1, B3, 5, 1.2, F1 + 1, 2.1, CREAM);
    // A closed balcony on brackets at each end of the front.
    const a = s * 12.8;
    k.span(a - 1.7, a + 1.7, B3 + T / 2, B3 + 1.5, F1 - 0.35, F1 + 0.05, STONE, { solid: false });
    k.span(a - 1.5, a + 1.5, B3 + T / 2, B3 + 1.35, F1 + 0.05, F1 + 0.95, CREAM, { solid: false });
    k.window('front', B3 + 1.2, a, 2.3, F1 + 1, 1.9, MAROON, 3);
    k.span(a - 1.5, a + 1.5, B3 + T / 2, B3 + 1.2, F1 + 0.95, F1 + 3, SAND, { solid: false });
    k.roof(a - 1.95, a + 1.95, B3 + 0.1, B3 + 1.85, F1 + 3, F1 + 3.8, 1.3, 0.7, MAROON);
  }
  k.windows('back', B0 - T / 2, -3, A3, 5, 1.2, F0 + 1.2, 2, CREAM);
  for (const [y, h] of [[C0, 0.3], [C1, 0.3]]) {
    const b0 = y > C0 ? B1 : B0;
    k.span(A0 - 0.45, A3 + 0.45, B3 + T / 2, B3 + 0.45, y, y + h, MAROON, { solid: false });
    k.span(A0 - 0.45, A3 + 0.45, b0 - 0.45, b0 - T / 2, y, y + h, MAROON, { solid: false });
    for (const s of [-1, 1]) k.span(s < 0 ? A0 - 0.45 : A3 + T / 2, s < 0 ? A0 - T / 2 : A3 + 0.45, b0 - 0.45, B3 + 0.45, y, y + h, MAROON, { solid: false });
  }

  // Roof slabs, battlements, kiosks and domes.
  for (const [a0, a1, b0, b1] of [[A0, A3, B2, B3], [A0, A1, B1, B2], [A2, A3, B1, B2]]) {
    k.span(a0 - 0.25, a1 + 0.25, b0 - 0.25, b1 + 0.25, C1, ROOF, CREAM, { solid: false });
    inside.span(a0 + 0.1, a1 - 0.1, b0 + 0.1, b1 - 0.1, C1 - 0.03, C1, CEILING, { solid: false });
  }
  k.battlements(A0, B3, A3, B3, ROOF, SAND);
  k.battlements(A0, B1, A1, B1, ROOF, SAND);
  k.battlements(A2, B1, A3, B1, ROOF, SAND);
  for (const a of [A0, A3]) k.battlements(a, B1, a, B3, ROOF, SAND);
  for (const s of [-1, 1]) {
    k.chhatri(s * 13.6, 2.6, 3, ROOF, CREAM, MAROON);
    k.chhatri(s * 13.6, B1 + 2.2, 2.4, ROOF, CREAM, MAROON);
    k.chhatri(s * 6.6, 3.4, 1.8, ROOF, CREAM, GOLD);
    // Flags on the front corners.
    k.cyl(s * A3, B3, 0.08, 0.05, ROOF, ROOF + 5.2, IRON, { solid: false, seg: 5 });
    k.box(s * A3 - 1, B3, 1.9, 0.06, ROOF + 3.9, ROOF + 5, MAROON, { solid: false });
  }
  k.cyl(0, 1.5, 3.5, 3.4, ROOF, ROOF + 1.5, CREAM, { solid: false, seg: 16 });
  for (let i = 0; i < 12; i++) k.box(Math.sin(i * 0.5236) * 3.45, 1.5 + Math.cos(i * 0.5236) * 3.45, 0.75, 0.12, ROOF + 0.35, ROOF + 1.2, 0xffffff, { mat: 'glass', solid: false, rot: i * 0.5236 });
  k.cyl(0, 1.5, 3.75, 3.75, ROOF + 1.5, ROOF + 1.8, GOLD, { solid: false, seg: 16 });
  k.dome(0, 1.5, 3.5, ROOF + 1.8, ROOF + 6, MAROON, { seg: 16 });
  k.cyl(0, 1.5, 0.35, 0.1, ROOF + 5.8, ROOF + 6.7, GOLD, { solid: false, seg: 8 });
  k.cyl(0, 1.5, 0.12, 0.02, ROOF + 6.6, ROOF + 8.2, GOLD, { solid: false, seg: 5 });
}

/** A carved pillar: stepped foot, eight sides, gold rings and a spreading head. */
export function carved(k: Kit, a: number, b: number, y0: number, y1: number, c: number): void {
  k.box(a, b, 0.95, 0.95, y0, y0 + 0.35, c);
  k.box(a, b, 0.75, 0.75, y0 + 0.35, y0 + 0.75, c, { solid: false });
  k.cyl(a, b, 0.32, 0.27, y0 + 0.75, y1 - 0.7, c, { seg: 8 });
  for (const h of [y0 + 1, y0 + 2.4, y1 - 1]) k.cyl(a, b, 0.38, 0.38, h, h + 0.12, GOLD, { solid: false, fine: true, seg: 8 });
  k.cyl(a, b, 0.28, 0.5, y1 - 0.7, y1 - 0.3, c, { solid: false, seg: 8 });
  k.box(a, b, 1.05, 1.05, y1 - 0.3, y1, c, { solid: false });
}

/** Upstairs floors: none over the courtyard and the stairs. */
export const UPPER: readonly Rect[] = [
  [A0, A3, B2, B3],
  [-BALCONY, BALCONY, B3, B4],
  [A0, A1, B1, B2],
  [A2, STAIR.a + 0.15, B1, B2],
  [STAIR.a + 0.15, A3, B1, LANDING_B],
  [A0, A3, B0, B1],
];

/* ---------- for the collision world and the camera ---------- */

export interface PalaceWall {
  pts: Pt[];
  lo: number;
  hi: number;
  top: number;
  step: boolean;
}

/** A level or sloping floor that vehicles use too: from `a` to `b`, `hw` to each side. */
export interface PalaceDeck {
  a: Pt;
  b: Pt;
  hw: number;
  ya: number;
  yb: number;
}

/** Lower than this above the floor you just walk over it. */
const TRIP = 0.4;

const driveHeight = (yard: number, ground: (a: number, b: number) => number, b: number): number => {
  const t = Math.max(0, Math.min(1, (b - HALF_B) / (DRIVE_END - HALF_B)));
  return yard + (ground(0, DRIVE_END) + 0.06) * t;
};

/** The yard, the drive down to the road and the path to the back gate. */
export function palaceDecks(map: MapData): PalaceDeck[] {
  if (!map.palace) return [];
  const y = yardY(map), at = (a: number, b: number): Pt => palaceAt(map, a, b);
  const g = (a: number, b: number): number => groundY(...at(a, b)) + 0.06;
  return [
    { a: at(0, -HALF_B - 0.01), b: at(0, HALF_B + 0.01), hw: HALF_A + 0.01, ya: y, yb: y },
    { a: at(0, HALF_B), b: at(0, DRIVE_END), hw: GATE_HALF, ya: y, yb: g(0, DRIVE_END) },
    { a: at(-HALF_A, BACK_GATE.b), b: at(-BACK_GATE.end, BACK_GATE.b), hw: BACK_GATE.half, ya: y, yb: g(-BACK_GATE.end, BACK_GATE.b) },
  ];
}

/** The walls of every solid part and the edge of the ground floor, in world metres. */
export function palaceWalls(map: MapData): PalaceWall[] {
  if (!map.palace) return [];
  const { outer, inner, walks } = palacePlan(map);
  const y = yardY(map), out: PalaceWall[] = [];
  const world = (pts: Pt[]): Pt[] => pts.map(([a, b]) => palaceAt(map, a, b));
  /** The floor a part stands on: the highest one at its foot (looking a little round it: railings stand on edges). */
  const floorOf = (p: Part): number => {
    let f = y;
    for (const w of walks) if (w.y > f && w.y <= p.y0 + 0.3 && [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([a, b]) => pointInRing(p.u + a, p.v + b, w.ring))) f = w.y;
    return f;
  };
  for (const p of [...outer, ...inner]) {
    if (!p.solid) continue;
    const f = floorOf(p);
    if (p.y1 - f <= TRIP) continue;
    // Something up in the air blocks a body that reaches up to it (1.7 m).
    out.push({ pts: world(outline(p)), lo: p.y0 - (p.y0 < y + 0.5 ? 3 : 1.7), hi: p.y1, top: p.y1 - f, step: false });
  }
  for (const { ring, y: h } of walks) if (h > y + 0.25 && h < y + 1) out.push({ pts: world([...ring, ring[0]]), lo: y - 1, hi: h, top: h - y, step: true });
  return out;
}

/** The floors people can step up on to. */
export function palaceFloors(map: MapData): Walk[] {
  return palacePlan(map).walks.map(({ ring, y }) => ({ ring: ring.map(([a, b]) => palaceAt(map, a, b)), y }));
}

/** Every room with a ceiling: the camera comes closer in there and stays under it. */
export function palaceRooms(map: MapData): Room[] {
  if (!map.palace) return [];
  const y = yardY(map);
  const room = ([a0, a1, b0, b1]: Rect, from: number, to: number, ceiling: number): Room => ({
    ring: [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => palaceAt(map, a, b)), y0: y + from - 0.6, y1: y + to, ceiling: y + ceiling,
  });
  const down: Rect[] = [[A0, A3, B2, B3], [A0, A1, B1, B2], [A2, STAIR.a, B1, B2], [A0, A3, B0, B1], [-BALCONY, BALCONY, B3, B4]];
  const up: Rect[] = [[A0, A3, B2, B3], [A0, A1, B1, B2], [A2, STAIR.a, B1, B2]];
  return [
    room([STAIR.a, A3, B1, B2], F0, C1, C1),
    ...down.map((r) => room(r, F0, F1 - 0.7, C0)),
    ...up.map((r) => room(r, F1, C1, C1)),
  ];
}
