import type { MapData, Pt } from './types';
import { groundY } from './terrain';

// The villas (task N.2, Bunny 2026-12-28): a walled colony of six on the empty point where the
// Handri meets the Tungabhadra, just outside the old city. An invented place; the map file only
// says where its gate is. This file is the plan (plain numbers, shared by the walls you bump
// into and the drawing in villasMesh.ts); solo players start at a front door here.
//
// The plan's own axes: u goes in from the gate towards the river (east), v goes south.

export const VILLAS_NAME = 'Seema Villas';
export const VILLA_COUNT = 6;

/** Gate to river railing, and middle to side wall (m). */
export const DEPTH = 194;
export const HALF = 86;
export const GATE_HALF = 5.9;
export const AVENUE_HALF = 4;
/** The round end of the avenue, with the fountain. */
export const CIRCLE = { u: 164, r: 13, fountain: 4 };
/** The paved river walk along the railing. */
export const WALK_U = 180;
export const WALL_H = 2.4;
const HEDGE_H = 1;
const LOT = 48;
const FIRST_U = 32;
/** House middle to the avenue's middle. */
export const HOUSE_V = 46;

export interface VillaLot {
  /** middle of the lot along the avenue */
  u: number;
  /** -1 north of the avenue, 1 south */
  side: 1 | -1;
  /** the car porch is on the river side (1) or the gate side (-1) */
  hand: 1 | -1;
  look: number;
}

export const LOTS: readonly VillaLot[] = Array.from({ length: VILLA_COUNT }, (_, i) => ({
  u: FIRST_U + (i >> 1) * LOT,
  side: i % 2 ? 1 : -1,
  hand: (i >> 1) % 2 ? -1 : 1,
  look: (i + (i >> 1)) % 3,
}));

/** A point of a lot: `a` across (towards the porch), `b` forward from the house's middle to the avenue. */
export function lotPoint(l: VillaLot, a: number, b: number): Pt {
  return [l.u + a * l.hand, l.side * (HOUSE_V - b)];
}

/** Plan to world. */
export function villaAt(map: MapData, u: number, v: number): Pt {
  if (!map.villas) throw new Error('This map has no villas');
  return [map.villas.x + u, map.villas.z + v];
}

/** Inside the walls. */
export function inVillas(map: MapData, x: number, z: number): boolean {
  if (!map.villas) return false;
  const u = x - map.villas.x, v = z - map.villas.z;
  return u > 0 && u < DEPTH && Math.abs(v) < HALF;
}

/** On the garden path of villa `slot`, looking at the avenue, with room for the camera behind. */
export function villaDoor(map: MapData, slot: number): { x: number; z: number; heading: number } {
  const l = LOTS[((slot % VILLA_COUNT) + VILLA_COUNT) % VILLA_COUNT];
  const [x, z] = villaAt(map, ...lotPoint(l, -1.6, 21));
  return { x, z, heading: l.side < 0 ? 0 : Math.PI };
}

/** Where each villa's own vehicle stands: on the drive in front of the porch, nose out. */
export function villaDrives(map: MapData): { x: number; z: number; a: number }[] {
  if (!map.villas) return [];
  return LOTS.map((l) => {
    const [x, z] = villaAt(map, ...lotPoint(l, 7, 17));
    return { x, z, a: l.side < 0 ? 0 : Math.PI };
  });
}

/** Posts and trunks, clear of the drives (u 39, 73, 135) and garden paths: small solid squares [u, v, half width]. Drawn in villasMesh.ts. */
export const PALMS: readonly Pt[] = [8, 20, 46, 56, 64, 94, 104, 116, 143].flatMap((u): Pt[] => [[u, -6.6], [u, 6.6]]);
export const LAMPS: readonly Pt[] = [
  ...[14, 60, 110].map((u): Pt => [u, -5.4]),
  ...[26, 88, 121].map((u): Pt => [u, 5.4]),
  ...[-72, -48, -24, 24, 48, 72].map((v): Pt => [WALK_U + 1, v]),
];
export const TREES: readonly Pt[] = [
  ...LOTS.flatMap((l): Pt[] => [lotPoint(l, -17, 21), lotPoint(l, -18, -4), lotPoint(l, 16, -22), lotPoint(l, -8, -31)]),
  [168, -40], [170, -64], [168, 40], [170, 64],
];
export const BENCHES: readonly Pt[] = [-60, -36, -12, 12, 36, 60].map((v): Pt => [WALK_U + 9, v]);
/** The guard's cabin: middle and half size. */
export const CABIN = { u: 5, v: -9.4, h: 1.6 };
export const POOL = { a: 6, b: -21, w: 5, d: 2.6 };

export interface VillaWall {
  pts: Pt[];
  /** solid up to this height above the ground (m) */
  top: number;
}

/** Every solid thing, in world metres. */
export function villaWalls(map: MapData): VillaWall[] {
  if (!map.villas) return [];
  const out: VillaWall[] = [];
  const add = (top: number, ...pts: Pt[]): void => void out.push({ top, pts: pts.map(([u, v]) => villaAt(map, u, v)) });
  const box = (top: number, u: number, v: number, hu: number, hv = hu): void =>
    add(top, [u - hu, v - hv], [u + hu, v - hv], [u + hu, v + hv], [u - hu, v + hv], [u - hu, v - hv]);
  // Outer wall, open at the gate; the river side is a railing.
  add(WALL_H, [0, -GATE_HALF], [0, -HALF], [DEPTH, -HALF]);
  add(WALL_H, [0, GATE_HALF], [0, HALF], [DEPTH, HALF]);
  add(1.15, [DEPTH, -HALF], [DEPTH, HALF]);
  for (const s of [-1, 1]) box(6, 0, s * (GATE_HALF + 0.6), 0.6);
  box(3, CABIN.u, CABIN.v, CABIN.h);
  for (const l of LOTS) {
    const at = (a: number, b: number): Pt => lotPoint(l, a, b);
    // The house: a block and a wing behind the porch.
    add(7, at(-10, -7.5), at(-10, 6), at(4, 6), at(4, 3), at(10, 3), at(10, -7.5), at(-10, -7.5));
    for (const a of [4, 10]) box(3.4, ...at(a, 11.5), 0.2);
    box(0.5, ...at(POOL.a, POOL.b), POOL.w + 0.3, POOL.d + 0.3);
    // Hedges: the front, open at the drive and the garden path, and between lots.
    add(HEDGE_H, at(-22, 38), at(-3, 38));
    add(HEDGE_H, at(0, 38), at(4, 38));
    add(HEDGE_H, at(10, 38), at(22, 38));
  }
  for (const u of [FIRST_U + LOT / 2, FIRST_U + LOT * 1.5]) for (const s of [-1, 1]) add(HEDGE_H, [u, s * 9], [u, s * (HALF - 1)]);
  // The fountain.
  const ring: Pt[] = [];
  for (let i = 0; i <= 12; i++) ring.push([CIRCLE.u + Math.sin((i * Math.PI) / 6) * CIRCLE.fountain, Math.cos((i * Math.PI) / 6) * CIRCLE.fountain]);
  add(0.7, ...ring);
  for (const [u, v] of [...PALMS, ...TREES]) box(5, u, v, 0.2);
  for (const [u, v] of LAMPS) box(5, u, v, 0.12);
  for (const [u, v] of BENCHES) box(0.5, u, v, 0.3, 1);
  return out;
}

/** The ground under a wall's lowest point. */
export function lowGround(pts: readonly Pt[]): number {
  return Math.min(...pts.map(([x, z]) => groundY(x, z)));
}
