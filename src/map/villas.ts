import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { Kit, outline, type Ground, type Part, type Plate, type Walk } from './villaKit';
import { GARAGE_PAINT, HOUSES } from './villaHouses';
import { BAYS, BAY_B, GARAGE, GARAGE_CEILING, HOME_LOT, garage, type Rect } from './villaHome';
import { HOMES } from './villaInteriors';
import type { Room } from './palace';

// The villas (task N.2, Bunny 2026-12-28): a walled colony of six on the empty point where the
// Handri meets the Tungabhadra, just outside the old city. An invented place; the map file only
// says where its gate is. This file is the plan: where everything stands, as one list of parts
// (villaKit.ts) that villasMesh.ts draws and the collision world makes its walls from. The houses
// are in villaHouses.ts, their rooms in villaHome.ts and villaInteriors.ts. Solo players start at a front
// door here.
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
export const WALL_H = 2.6;
const HEDGE_H = 1.1;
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
  /** which house (villaHouses.ts) */
  look: number;
}

export const LOTS: readonly VillaLot[] = Array.from({ length: VILLA_COUNT }, (_, i) => ({
  u: FIRST_U + (i >> 1) * LOT,
  side: i % 2 ? 1 : -1,
  hand: (i >> 1) % 2 ? -1 : 1,
  look: i,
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
  const [x, z] = villaAt(map, ...lotPoint(l, -1.6, 24));
  return { x, z, heading: l.side < 0 ? 0 : Math.PI };
}

/** Where each villa's own vehicle stands: under the car porch, nose out, so the drive to the garage is free. */
export function villaDrives(map: MapData): { x: number; z: number; a: number }[] {
  if (!map.villas) return [];
  return LOTS.map((l) => {
    const [x, z] = villaAt(map, ...lotPoint(l, 7, HOMES[l.look].porchB));
    return { x, z, a: l.side < 0 ? 0 : Math.PI };
  });
}

/** Palms along the avenue and by the river, clear of the drives (u 39, 73, 135) and garden paths. */
export const PALMS: readonly Pt[] = [
  ...[8, 20, 46, 56, 64, 94, 104, 116, 143].flatMap((u): Pt[] => [[u, -6.6], [u, 6.6]]),
  ...[-80, -44, -20, 20, 44, 80].map((v): Pt => [178.4, v]),
];
export const LAMPS: readonly Pt[] = [
  ...[14, 50, 88, 110, 148].flatMap((u): Pt[] => [[u, -5.4], [u, 5.4]]),
  ...[-72, -48, -24, 24, 48, 72].map((v): Pt => [WALK_U + 1, v]),
];
/** Leafy trees: [u, v]. */
export const TREES: readonly Pt[] = [
  ...LOTS.flatMap((l): Pt[] => ([[-21, 28], [-21.5, -7], [21, -13], [-20, -34], [20, -34], [17, 29], [-8, -35]] as Pt[]).map(([a, b]) => lotPoint(l, a, b))),
  [156, -46], [175, -46], [156, -64], [156, 22], [176, 52], [157, 52], [176, 64],
];
export const palmHeight = (i: number): number => 5.4 + (i % 3) * 0.6;
/** The guard's cabin: middle and half size. */
export const CABIN = { u: 5, v: -9.9, h: 1.6 };
/** Badminton court, clubhouse, play area; pond and water tower. */
export const COURT = { u: 166, v: -30, hu: 3.05, hv: 6.7 };
export const POND = { u: 166, v: 36, r: 7 };
export const POOL = { a: 0, b: -21, w: 7, d: 3.4 };

const WALL = 0xeadcc0, CAP = 0xa8553a, STONE = 0xb9ad98, PALE = 0xf4f1ea, GOLD = 0xe0b64c, METAL = 0x3a3d44, WOOD = 0x7a4a2c;
const HEDGE = 0x3f7a3a, LEAF = 0x4c9a45, WATER = 0x4cd0ee, TERRACOTTA = 0xb5653f, THATCH = 0xc9a45c;
const FLOWERS = [0xe0588c, 0xffc928, 0xffffff, 0xf2683c] as const;
/** Sunbeds and umbrellas, a colour for each house. */
const ACCENT = [0xe0b64c, 0x49b9d6, 0xf2683c, 0x3b6a6b, 0x4a86d8, 0xe0588c] as const;

export interface VillaPlan {
  parts: Part[];
  /** what you only see from inside a house */
  inner: Part[];
  walks: Walk[];
  plates: Plate[];
}

/** The ground every house keeps to, and its ground floor over the highest point there. */
const HOUSE: Rect = [-17, 12, -9, 13], FLOOR = 0.6;

/** The highest and the lowest ground at the corners of a piece of a lot. */
function lotGround(ground: Ground, l: VillaLot, [a0, a1, b0, b1]: Rect): { top: number; low: number } {
  const h = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => ground(...lotPoint(l, a, b)));
  return { top: Math.max(...h), low: Math.min(...h) };
}

/** Everything that stands in the villas. */
export function villaPlan(map: MapData): VillaPlan {
  const plan: VillaPlan = { parts: [], inner: [], walks: [], plates: [] };
  if (!map.villas) return plan;
  const ground: Ground = (u, v) => groundY(...villaAt(map, u, v));
  const site = new Kit(ground, plan.parts, plan.walks, plan.plates);
  outerWall(site);
  entrance(site);
  avenue(site);
  for (const l of LOTS) {
    const lot = (parts: Part[]): Kit => new Kit(ground, parts, plan.walks, plan.plates, ...lotPoint(l, 0, 0), l.hand, l.side < 0 ? 1 : -1);
    const k = lot(plan.parts), inside = lot(plan.inner);
    const { top, low } = lotGround(ground, l, HOUSE);
    HOUSES[l.look](k.at(0, 0, top + FLOOR), top + FLOOR - low, inside.at(0, 0, top + FLOOR));
    garden(k, l);
    const g = lotGround(ground, l, GARAGE);
    garage(k.at(0, 0, g.top), inside.at(0, 0, g.top), g.top - g.low, ...GARAGE_PAINT[l.look]);
  }
  // Hedges between the lots.
  for (const u of [FIRST_U + LOT / 2, FIRST_U + LOT * 1.5]) for (const s of [-1, 1]) for (let v = 9; v < HALF - 1; v += 6) {
    const L = Math.min(6, HALF - 1 - v), k = site.at(u, s * (v + L / 2));
    k.box(0, 0, 0.8, L, -0.4, HEDGE_H, HEDGE);
    k.ball(0, 0, 0.75, HEDGE_H + 0.1, HEDGE, { fine: true });
  }
  fountain(site);
  club(site);
  park(site);
  riverWalk(site);
  PALMS.forEach(([u, v], i) => site.at(u, v).cyl(0, 0, 0.24, 0.14, -0.4, palmHeight(i), 0x8a6a48, { seg: 7 }));
  TREES.forEach(([u, v], i) => {
    const k = site.at(u, v), s = 1 + (i % 4) * 0.13;
    k.cyl(0, 0, 0.26, 0.17, -0.4, 2.6 * s, WOOD, { seg: 7 });
    k.ball(0, 0, 1.9 * s, 3.5 * s, i % 3 ? LEAF : 0x5fa64a);
    k.ball(0.9, 0.5, 1.3 * s, 4.7 * s, i % 3 ? 0x57a34c : LEAF);
    k.ball(-0.8, -0.6, 1.2 * s, 4.3 * s, LEAF, { fine: true });
    if (i % 5 === 0) for (let j = 0; j < 6; j++) k.ball(Math.sin(j) * 1.7 * s, Math.cos(j * 2) * 1.5 * s, 0.3, (3.3 + (j % 3) * 0.6) * s, FLOWERS[i % 2], { fine: true });
  });
  return plan;
}

/** Outer wall in 8 m lengths with posts, so it follows the ground; a railing by the river. */
function outerWall(site: Kit): void {
  const run = (u0: number, v0: number, u1: number, v1: number, railing: boolean): void => {
    const L = Math.hypot(u1 - u0, v1 - v0), n = Math.ceil(L / 8), alongU = Math.abs(u1 - u0) > Math.abs(v1 - v0), l = L / n;
    for (let i = 0; i <= n; i++) {
      const u = u0 + ((u1 - u0) * i) / n, v = v0 + ((v1 - v0) * i) / n, p = site.at(u, v);
      if (railing) {
        p.box(0, 0, 0.4, 0.4, -0.5, 1.35, PALE, { solid: false });
        if (i % 3 === 1) p.lantern(0, 0, 1.35, 0.3);
      } else {
        p.box(0, 0, 0.6, 0.6, -0.5, WALL_H + 0.3, STONE, { solid: false });
        p.roof(-0.42, 0.42, -0.42, 0.42, WALL_H + 0.3, WALL_H + 0.65, 0.38, 0.38, CAP);
      }
      if (i === n) continue;
      const m = site.at(u + (u1 - u0) / n / 2, v + (v1 - v0) / n / 2);
      const piece = (y0: number, y1: number, w: number, c: number, solid: boolean): void => m.box(0, 0, alongU ? l : w, alongU ? w : l, y0, y1, c, { solid });
      if (railing) {
        piece(-0.5, 0.25, 0.35, STONE, false);
        piece(1.05, 1.15, 0.14, METAL, true);
        for (const h of [0.45, 0.75]) piece(h, h + 0.06, 0.07, METAL, false);
      } else {
        piece(-0.5, WALL_H, 0.28, WALL, true);
        m.box(0, 0, alongU ? l : 0.4, alongU ? 0.4 : l, 0, 0.55, STONE, { fine: true });
        piece(WALL_H, WALL_H + 0.14, 0.46, CAP, false);
      }
    }
  };
  for (const s of [-1, 1]) {
    run(0, s * (GATE_HALF + 2.8), 0, s * HALF, false);
    run(0, s * HALF, DEPTH, s * HALF, false);
  }
  run(DEPTH, -HALF, DEPTH, HALF, true);
}

/** Two gate towers with domes, the name beam, the guard and his cabin, water walls and flags. */
function entrance(site: Kit): void {
  const g = site.at(0, 0);
  for (const s of [-1, 1]) {
    const v = s * (GATE_HALF + 1.4), t = site.at(0, v, g.y);
    t.box(0, 0, 2.8, 2.8, -0.6, 7.4, WALL);
    t.box(0, 0, 3.1, 3.1, -0.6, 1.1, STONE, { solid: false });
    for (const y of [3.6, 7.2]) t.box(0, 0, 3.1, 3.1, y, y + 0.3, GOLD, { solid: false });
    for (const f of ['left', 'right'] as const) t.window(f, f === 'left' ? -1.4 : 1.4, 0, 1.1, 4.4, 2.1, GOLD);
    t.chhatri(0, 0, 2.6, 7.5, PALE, GOLD);
    t.lantern(-1.8, 0, 2.4, 0.45);
    t.lantern(1.8, 0, 2.4, 0.45);
    // A wall of water with flowers at its foot, and a flag.
    const w = site.at(0.9, s * 13);
    w.box(0, 0, 0.5, 6, -0.4, 3.3, 0x4a5058);
    w.box(0.3, 0, 0.1, 5.2, 0.4, 3, 0x8fe0f7, { mat: 'water', solid: false });
    w.box(0.95, 0, 1.2, 6, -0.3, 0.5, STONE);
    w.box(0.95, 0, 0.9, 5.7, 0.4, 0.55, WATER, { mat: 'water', solid: false });
    const p = site.at(2.4, s * 18);
    p.cyl(0, 0, 0.1, 0.06, -0.3, 9, PALE, { seg: 6 });
    p.box(1.1, 0, 2.1, 0.06, 7.5, 8.8, s < 0 ? 0xffc928 : 0x3f9f7a, { solid: false });
    site.at(3.2, s * 22).flowerBed(-1, 1, -3, 3, FLOWERS);
  }
  g.box(0, 0, 0.7, GATE_HALF * 2, 5.1, 6.6, WOOD, { solid: false });
  g.box(0, 0, 1.1, GATE_HALF * 2 + 0.2, 6.6, 6.85, GOLD, { solid: false });
  g.box(0, 0, 0.9, GATE_HALF * 2, 4.95, 5.1, GOLD, { solid: false });
  for (const v of [-3, 0, 3]) g.cyl(0, v, v ? 0.35 : 0.5, 0.05, 6.85, v ? 7.6 : 8.3, GOLD, { solid: false, seg: 8 });
  // Barrier, raised.
  g.box(1.9, -5.5, 0.4, 0.4, -0.2, 1.1, METAL);
  for (let i = 0; i < 6; i++) g.box(1.9, -5.5, 0.13, 0.13, 1.1 + i * 0.75, 1.85 + i * 0.75, i % 2 ? PALE : 0xd13b32, { solid: false });
  const c = site.at(CABIN.u, CABIN.v);
  c.box(0, 0, CABIN.h * 2, CABIN.h * 2, -0.5, 2.7, PALE);
  c.roof(-2.2, 2.2, -2.2, 2.2, 2.7, 3.9, 1.7, 1.7, CAP);
  c.window('front', CABIN.h, 0, 2, 1, 1.2, METAL);
  c.window('left', -CABIN.h, 0, 2, 1, 1.2, METAL);
  c.box(2.1, 0.6, 0.5, 0.5, 0, 0.5, WOOD);
  const guard = site.at(3, -6.9);
  for (const s of [-0.13, 0.13]) guard.box(0, s, 0.22, 0.2, 0, 0.8, 0x2b3142, { solid: false });
  guard.box(0, 0, 0.34, 0.56, 0.8, 1.45, 0x5a78a8, { solid: false });
  for (const s of [-0.36, 0.36]) guard.box(0, s, 0.16, 0.15, 0.75, 1.42, 0x5a78a8, { solid: false });
  guard.box(0, 0, 0.3, 0.3, 0, 1.8, 0xb98260);
  guard.box(-0.05, 0, 0.44, 0.36, 1.76, 1.88, 0x2b3142, { solid: false });
  // Camera pole, notice board and a speed sign.
  const cam = site.at(10, -7.4);
  cam.cyl(0, 0, 0.09, 0.07, -0.3, 5, METAL, { seg: 6 });
  cam.box(-0.35, 0, 0.7, 0.24, 4.7, 4.95, PALE, { solid: false });
  const board = site.at(11, 8.6);
  for (const s of [-1, 1]) board.box(s, 0, 0.14, 0.14, -0.3, 2.3, WOOD);
  board.box(0, 0, 2.3, 0.12, 1, 2.1, 0x2f6b5a, { solid: false });
  board.roof(-1.4, 1.4, -0.4, 0.4, 2.3, 2.7, 0, 0.36, CAP);
  for (const a of [-0.7, 0, 0.7]) board.box(a, -0.08, 0.5, 0.03, 1.25, 1.85, PALE, { fine: true });
}

/** Kerbs, street lamps, bins, hydrants and flower beds along the avenue. */
function avenue(site: Kit): void {
  const end = CIRCLE.u - 13;
  for (const s of [-1, 1]) {
    for (let u = 1.5; u < end; u += 3) site.at(u, s * (AVENUE_HALF + 0.12)).box(0, 0, 2.94, 0.24, -0.2, 0.3, Math.round(u / 3) % 2 ? PALE : 0x4a4d55, { solid: false });
    for (const u of [23, 99]) {
      const h = site.at(u, s * 5.6);
      h.cyl(0, 0, 0.2, 0.2, -0.2, 0.75, 0xd13b32, { seg: 8 });
      h.dome(0, 0, 0.23, 0.75, 0.98, 0xd13b32, { seg: 8 });
      h.box(0, 0, 0.62, 0.16, 0.42, 0.58, GOLD, { fine: true });
    }
    for (const u of [53, 112]) {
      const b = site.at(u, s * 5.7);
      b.cyl(0, 0, 0.26, 0.32, -0.1, 0.95, 0x2f7d5a, { seg: 8 });
      b.cyl(0, 0, 0.36, 0.36, 0.95, 1.05, METAL, { solid: false, seg: 8 });
    }
  }
  for (const [u, v] of LAMPS) {
    const k = site.at(u, v), arm = u >= WALK_U ? 0 : v > 0 ? -1 : 1; // over the avenue
    k.box(0, 0, 0.42, 0.42, -0.3, 0.5, STONE);
    k.cyl(0, 0, 0.1, 0.07, 0.5, 4.8, METAL, { solid: false, seg: 6 });
    k.box(0, arm * 0.45, 0.08, arm ? 1.7 : 1.2, 4.6, 4.7, METAL, { solid: false });
    for (const s of [arm * 0.45 - 0.7, arm * 0.45 + 0.7]) k.lantern(0, s, 4.12, 0.36);
    k.ball(0, 0, 0.16, 4.95, GOLD, { fine: true });
  }
}

/** What every lot has: the street wall and gates, the path, flower beds, the pool and its bar. */
function garden(k: Kit, l: VillaLot): void {
  const accent = ACCENT[l.look], base = [PALE, 0x3f4850, 0xd9b98c, 0xc98f5c, PALE, 0x3b3f45][l.look];
  const wall = (a0: number, a1: number): void => {
    const n = Math.max(1, Math.round((a1 - a0) / 4.5)), w = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
      const m = k.at(a0 + w * (i + 0.5), 38);
      m.box(0, 0, w, 0.3, -0.4, 0.7, base);
      m.box(0, 0, w, 0.1, 1.32, 1.4, METAL);
      for (let j = 0; j < 10; j++) m.box(-w / 2 + (w * (j + 0.5)) / 10, 0, 0.06, 0.06, 0.7, 1.45, METAL, { fine: true });
      if (i > 0) k.at(a0 + w * i, 38).box(0, 0, 0.5, 0.5, -0.4, 1.55, base);
    }
  };
  wall(-23.4, -3.4);
  wall(10.7, 23.4);
  for (const a of [-3.4, 0.2, 3.5, 10.6]) {
    const p = k.at(a, 38);
    p.box(0, 0, 0.7, 0.7, -0.4, 2.1, base);
    p.box(0, 0, 0.9, 0.9, 2.1, 2.25, accent, { solid: false });
    p.lantern(0, 0, 2.25, 0.4);
  }
  // Gates, standing open.
  for (const [a, w] of [[3.95, 2.9], [10.15, 2.9]]) {
    const p = k.at(a, 37.4 - w / 2);
    p.box(0, 0, 0.08, w, 1.7, 1.8, METAL);
    p.box(0, 0, 0.08, w, 0.2, 0.3, METAL, { solid: false });
    for (let j = 0; j < 8; j++) p.box(0, -w / 2 + (w * (j + 0.5)) / 8, 0.06, 0.06, 0.2, 1.95, j % 2 ? accent : METAL, { fine: true });
  }
  // The name of the house, between the path and the drive.
  const n = k.at(1.85, 38);
  n.box(0, 0, 3, 0.4, -0.4, 1.75, base);
  n.box(0, 0, 3.1, 0.5, 1.75, 1.87, accent, { solid: false });
  n.plate(0, 0.22, 1.2, 2.7, 0.68, l.look + 1);
  for (const [a0, a1] of [[-22.8, -4.2], [11.4, 22.8]]) {
    for (let a = a0; a < a1 - 1; a += 4.8) k.at(a, 39).flowerBed(0, Math.min(4.3, a1 - a), -0.4, 0.4, FLOWERS);
  }
  // Cut bushes and low lamps along the garden path, and along the drive.
  for (let i = 0; i < 5; i++) for (const a of [-3.8, 0.6]) {
    const p = k.at(a, 17.5 + i * 4.4);
    p.box(0, 0, 0.8, 0.8, -0.2, 0.4, base);
    if (i % 2) {
      p.ball(0, 0, 0.55, 0.85, LEAF);
      p.ball(0, 0, 0.36, 1.6, LEAF);
    } else p.cyl(0, 0, 0.5, 0.05, 0.4, 2, HEDGE, { solid: false, seg: 8 });
    k.at(a, 19.7 + i * 4.4).lantern(0, 0, 0.12, 0.2);
  }
  k.at(11.4, 24).flowerBed(-0.5, 0.5, -3, 8, FLOWERS); // room to turn into the garage
  // Pool, deck, sunbeds, umbrellas and a thatched bar.
  const p = k.at(POOL.a, POOL.b);
  p.box(0, 0, (POOL.w + 0.5) * 2, (POOL.d + 0.5) * 2, -0.6, 0.45, PALE);
  p.box(0, 0, POOL.w * 2, POOL.d * 2, 0.3, 0.49, WATER, { mat: 'water', solid: false });
  p.box(-POOL.w - 0.3, 0, 0.7, 0.8, 0.45, 1.1, METAL);
  p.box(-POOL.w + 0.9, 0, 2.6, 0.6, 1.1, 1.2, PALE);
  for (const a of [-4.5, -1.5, 1.5, 4.5]) {
    const s = k.at(a, -28);
    s.box(0, 0, 0.8, 1.9, 0.3, 0.45, PALE);
    s.box(0, 0.05, 0.7, 1.6, 0.45, 0.53, accent, { solid: false });
    s.roof(-0.38, 0.38, -1, -0.4, 0.45, 1, 0, 0.27, accent);
  }
  for (const a of [-3, 3]) {
    const s = k.at(a, -28.4);
    s.cyl(0, 0, 0.06, 0.05, 0, 2.5, PALE, { seg: 6 });
    s.cyl(0, 0, 1.7, 0.06, 2.2, 2.85, accent, { solid: false, seg: 10 });
    s.cyl(0, 0, 1.72, 1.72, 2.1, 2.22, PALE, { solid: false, fine: true, seg: 10 });
  }
  const bar = k.at(-14.5, -21);
  for (const s of [-1.9, 1.9]) for (const t of [-1.5, 1.5]) bar.cyl(s, t, 0.13, 0.1, -0.3, 2.6, WOOD, { seg: 6 });
  bar.roof(-2.8, 2.8, -2.4, 2.4, 2.5, 4.2, 2.1, 2.1, THATCH);
  bar.box(1, 0, 0.7, 3, 0, 1.05, WOOD);
  bar.box(1, 0, 0.95, 3.3, 1.05, 1.15, accent, { solid: false });
  for (const t of [-1, 0, 1]) bar.cyl(2.2, t, 0.12, 0.24, 0, 0.75, METAL, { seg: 6 });
  for (let i = 0; i < 5; i++) bar.box(0.9, -1.1 + i * 0.5, 0.12, 0.12, 1.15, 1.5, [0x2f9e5b, 0xd13b32, 0xf2b33d][i % 3], { fine: true });
  for (const [a, b] of [[-9, -12.6], [9.4, -12.6], [-9.2, -27], [9.2, -27]]) k.at(a, b).pot(0, 0, TERRACOTTA, LEAF, FLOWERS[l.look % 4]);
  corner(l.look === 2 ? k.at(-12.8, 27) : k.at(-12.5, 23), l.look);
}

/** Something different in the side garden of each house. */
function corner(k: Kit, look: number): void {
  if (look === 0) {
    k.cyl(0, 0, 2, 2, -0.3, 0.5, PALE, { seg: 16 });
    k.cyl(0, 0, 1.8, 1.8, 0.4, 0.55, WATER, { mat: 'water', solid: false, seg: 16 });
    k.cyl(0, 0, 0.3, 0.2, 0.5, 1.8, PALE, { solid: false });
    k.cyl(0, 0, 0.3, 1, 1.8, 2.1, GOLD, { solid: false });
    k.cyl(0, 0, 0.25, 0.02, 2.1, 3.2, 0xcfeaf5, { mat: 'water', solid: false, seg: 6 });
  } else if (look === 1) {
    k.box(0, -4, 0.2, 0.2, -0.3, 3.4, METAL);
    k.box(0, -3.6, 1.8, 0.1, 2.7, 3.9, PALE, { solid: false });
    k.box(0, -3.54, 0.6, 0.04, 2.95, 3.35, 0xd13b32, { fine: true });
    k.cyl(0, -3.25, 0.26, 0.28, 2.9, 2.96, 0xf2683c, { solid: false, seg: 10 });
    k.ball(1.2, 1, 0.18, 0.3, 0xd8702c);
  } else if (look === 2) {
    k.cyl(0, 0, 1.3, 1.3, -0.3, 0.9, 0xb98a68, { seg: 12 });
    k.cyl(0, 0, 1.05, 1.05, 0.8, 0.93, 0x23414c, { solid: false, seg: 12 });
    for (const s of [-1.2, 1.2]) k.box(s, 0, 0.16, 0.16, 0.9, 2.6, WOOD, { solid: false });
    k.box(0, 0, 2.6, 0.14, 2.5, 2.64, WOOD, { solid: false });
    k.roof(-1.7, 1.7, -1.1, 1.1, 2.7, 3.6, 0.5, 1, CAP);
    k.cyl(0.5, 1.7, 0.2, 0.26, 0, 0.45, GOLD, { seg: 8 });
  } else if (look === 3) {
    for (let i = 0; i < 8; i++) k.box(Math.sin(i * 0.785) * 1, Math.cos(i * 0.785) * 1, 0.5, 0.4, -0.1, 0.45, STONE, { rot: i * 0.785 });
    k.cyl(0, 0, 0.6, 0.02, 0.2, 1.5, 0xff9a3c, { mat: 'lamp', seg: 6 });
    for (const t of [0.4, 2.5, 4.6]) k.box(Math.sin(t) * 2.8, Math.cos(t) * 2.8, 2, 0.5, 0, 0.5, WOOD, { rot: t });
  } else if (look === 4) {
    k.cyl(0, 0, 0.5, 0.35, -0.2, 0.9, PALE, { seg: 8 });
    k.ball(0, 0, 0.95, 1.9, 0x4a86d8);
    for (const t of [0.5, 2.1]) k.cyl(0, 0, 1.35, 1.35, 1.75 + t * 0.12, 1.83 + t * 0.12, GOLD, { solid: false, seg: 18 });
  } else {
    for (const s of [-1.6, 1.6]) for (const t of [-3, 0, 3]) k.box(s, t, 0.2, 0.2, -0.3, 2.6, PALE);
    for (let i = 0; i < 8; i++) k.box(0, -3.4 + i * 0.97, 4, 0.14, 2.6, 2.75, WOOD, { solid: false });
    for (let i = 0; i < 7; i++) k.ball(i % 2 ? 1.5 : -1.5, -3 + i, 0.55, 2.8, i % 3 ? LEAF : 0xc05fd0);
  }
}

/** Three bowls, jets and lit rims in the round end of the avenue. */
function fountain(site: Kit): void {
  const k = site.at(CIRCLE.u, 0), r = CIRCLE.fountain;
  k.cyl(0, 0, r, r, -0.4, 0.75, STONE, { seg: 20 });
  k.cyl(0, 0, r + 0.12, r + 0.12, 0.62, 0.78, GOLD, { solid: false, seg: 20 });
  k.cyl(0, 0, r - 0.4, r - 0.4, 0.6, 0.8, WATER, { mat: 'water', solid: false, seg: 20 });
  k.cyl(0, 0, 0.8, 0.5, 0.6, 2.6, PALE);
  k.cyl(0, 0, 0.6, 2.2, 2.4, 2.9, PALE, { solid: false, seg: 16 });
  k.cyl(0, 0, 2.05, 2.05, 2.85, 2.95, WATER, { mat: 'water', solid: false, seg: 16 });
  k.cyl(0, 0, 0.45, 0.3, 2.9, 4.3, PALE, { solid: false });
  k.cyl(0, 0, 0.35, 1.2, 4.2, 4.55, GOLD, { solid: false, seg: 12 });
  k.cyl(0, 0, 0.3, 0.02, 4.5, 6.6, 0xcfeaf5, { mat: 'water', solid: false, seg: 6 });
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4;
    k.cyl(Math.sin(t) * 2.9, Math.cos(t) * 2.9, 0.16, 0.02, 0.75, 2.3, 0xcfeaf5, { mat: 'water', solid: false, seg: 5 });
    k.box(Math.sin(t) * 2.1, Math.cos(t) * 2.1, 0.1, 0.1, 1.2, 2.85, 0x8fe0f7, { mat: 'water', solid: false });
    k.box(Math.sin(t + 0.39) * (r + 0.05), Math.cos(t + 0.39) * (r + 0.05), 0.22, 0.22, 0.2, 0.5, 0xff8fd0, { mat: 'lamp', rot: t + 0.39 });
  }
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6 + 0.26;
    k.ball(Math.sin(t) * (r + 0.95), Math.cos(t) * (r + 0.95), 0.45, 0.45, i % 2 ? HEDGE : LEAF, { solid: true });
    k.ball(Math.sin(t) * (r + 1.1), Math.cos(t) * (r + 1.1), 0.2, 0.9, FLOWERS[i % 4], { fine: true });
  }
}

/** North end: badminton court, a small club and a play area. */
function club(site: Kit): void {
  const c = site.at(COURT.u, COURT.v);
  for (const s of [-1, 1]) c.box(s * (COURT.hu + 0.1), 0, 0.1, 0.1, -0.2, 1.6, METAL, { solid: false });
  c.box(0, 0, COURT.hu * 2, 0.05, 0.75, 1.55, PALE);
  for (const s of [-1, 1]) {
    const f = site.at(COURT.u + s * 6, COURT.v);
    f.cyl(0, 0, 0.12, 0.09, -0.3, 6.5, METAL, { seg: 6 });
    f.box(-s * 0.2, 0, 0.3, 1.4, 6.2, 6.9, 0xffffff, { mat: 'lamp' });
  }
  const h = site.at(165, -76), y = 0.35;
  h.box(0, 0, 18, 11, -0.6, y, STONE, { solid: false });
  h.walk(-9, 9, -5.5, 5.5, y);
  h.box(0, -1, 15, 7.5, y, 4, PALE);
  h.roof(-9, 9, -5.8, 5.6, 4, 6.4, 4, 4.4, CAP);
  h.window('front', 2.75, -4.6, 3.6, 0.9, 2.2, WOOD, 3);
  h.window('front', 2.75, 4.6, 3.6, 0.9, 2.2, WOOD, 3);
  h.box(0, 2.82, 2.4, 0.12, y, 3, WOOD, { solid: false });
  for (const a of [-7.5, -3.8, 3.8, 7.5]) h.column(a, 4.7, 0.2, y, 4, PALE);
  for (const a of [-5.6, 5.6]) h.pot(a, 4.6, TERRACOTTA, LEAF, FLOWERS[0], y);
  h.plate(0, 2.92, 3.45, 4.4, 0.9, 7);
  // Slide, swings, see-saw, roundabout.
  const p = site.at(161, -55);
  for (const s of [-0.5, 0.5]) for (const t of [-0.5, 0.5]) p.box(s, t, 0.12, 0.12, -0.2, 2.9, 0xd13b32);
  p.box(0, 0, 1.2, 1.2, 1.5, 1.62, 0xffc928, { solid: false });
  p.roof(-0.8, 0.8, -0.8, 0.8, 2.9, 3.7, 0.75, 0.75, 0x4a86d8);
  for (let i = 0; i < 6; i++) p.box(0, 0.8 + i * 0.5, 0.9, 0.52, 1.3 - i * 0.24, 1.42 - i * 0.24, 0x4a86d8, { solid: i > 1 });
  const s = site.at(170, -56);
  for (const v of [-2.4, 2.4]) for (const a of [-0.8, 0.8]) s.box(a, v, 0.12, 0.12, -0.2, 2.5, 0x2f9e5b);
  s.box(0, 0, 0.14, 5, 2.45, 2.6, 0x2f9e5b, { solid: false });
  for (const v of [-1.2, 1.2]) {
    for (const d of [-0.3, 0.3]) s.box(0, v + d, 0.04, 0.04, 0.6, 2.5, METAL, { fine: true });
    s.box(0, v, 0.35, 0.8, 0.5, 0.58, 0xffc928);
  }
  const w = site.at(166, -64);
  w.box(0, 0, 0.4, 0.4, 0, 0.6, METAL, { solid: false });
  w.box(0, 0, 4.4, 0.35, 0.55, 0.68, 0xf2683c);
  const r = site.at(172, -66);
  r.cyl(0, 0, 1.5, 1.5, 0.15, 0.45, 0xffc928, { seg: 12 });
  for (let i = 0; i < 4; i++) r.box(Math.sin(i * 1.57) * 1.1, Math.cos(i * 1.57) * 1.1, 0.08, 0.08, 0.45, 1.2, 0xd13b32, { solid: false });
  r.cyl(0, 0, 1.15, 1.15, 1.12, 1.2, 0xd13b32, { solid: false, fine: true, seg: 12 });
}

/** South end: lotus pond with a pavilion, the water tower and the power yard. */
function park(site: Kit): void {
  const k = site.at(POND.u, POND.v), r = POND.r;
  k.cyl(0, 0, r, r, -0.5, 0.4, STONE, { solid: false, seg: 24 });
  k.cyl(0, 0, r - 0.45, r - 0.45, 0.2, 0.45, 0x3aa7b8, { mat: 'water', solid: false, seg: 24 });
  // Water you cannot walk on, except over the little bridge.
  for (const s of [-1, 1]) k.box(s * (r * 0.42 + 0.75), 0, r * 0.84, r * 1.3, -0.4, 0.42, STONE, { solid: true });
  k.span(-1.1, 1.1, -r - 0.8, r + 0.8, 0.3, 0.6, WOOD, { solid: false });
  k.walk(-1.1, 1.1, -r - 0.8, r + 0.8, 0.6);
  for (const s of [-1.15, 1.15]) for (const [b0, b1] of [[-r - 0.8, -2.3], [2.3, r + 0.8]]) k.balustrade(s, b0, s, b1, 0.6, PALE, 0.9);
  k.cyl(0, 0, 2.9, 2.9, 0.1, 0.6, PALE, { solid: false, seg: 8 });
  k.walk(-2, 2, -2, 2, 0.6);
  for (let i = 0; i < 6; i++) k.cyl(Math.sin(i * 1.047 + 0.52) * 2.4, Math.cos(i * 1.047 + 0.52) * 2.4, 0.16, 0.13, 0.6, 3.4, PALE, { seg: 8 });
  k.cyl(0, 0, 3.3, 3.1, 3.4, 3.7, GOLD, { solid: false, seg: 12 });
  k.dome(0, 0, 2.9, 3.7, 5.6, CAP, { seg: 12 });
  k.cyl(0, 0, 0.12, 0.02, 5.5, 6.6, GOLD, { solid: false, seg: 5 });
  k.lantern(0, 0, 2.9, 0.4);
  for (let i = 0; i < 14; i++) {
    const t = i * 2.4, d = 3.7 + (i % 4) * 0.7, a = Math.sin(t) * d, b = Math.cos(t) * d;
    if (Math.abs(a) < 1.7) continue;
    k.cyl(a, b, 0.5, 0.5, 0.45, 0.49, LEAF, { solid: false, seg: 7 });
    if (i % 2) k.cyl(a, b, 0.08, 0.3, 0.48, 0.8, 0xf59ac4, { solid: false, seg: 6 });
  }
  // The overhead water tank every colony has.
  const t = site.at(168, 75);
  for (const a of [-2.2, 2.2]) for (const b of [-2.2, 2.2]) t.box(a, b, 0.6, 0.6, -0.5, 10, STONE);
  for (const y of [3.3, 6.6]) for (const s of [-2.2, 2.2]) {
    t.box(0, s, 4.4, 0.3, y, y + 0.35, STONE, { solid: false });
    t.box(s, 0, 0.3, 4.4, y, y + 0.35, STONE, { solid: false });
  }
  t.cyl(0, 0, 2.6, 3.7, 10, 11, PALE, { solid: false, seg: 16 });
  t.cyl(0, 0, 3.7, 3.7, 11, 14, PALE, { solid: false, seg: 16 });
  t.cyl(0, 0, 3.76, 3.76, 12, 12.6, 0x4a86d8, { solid: false, seg: 16 });
  t.dome(0, 0, 3.7, 14, 15.3, PALE, { seg: 16 });
  for (let i = 0; i < 24; i++) t.box(2.62, -2.2, 0.06, 0.5, 0.3 + i * 0.42, 0.36 + i * 0.42, METAL, { fine: true });
  t.box(2.62, -2.2, 0.12, 0.6, 0, 0.5, METAL);
  // Transformer and generator behind a fence.
  const y = site.at(156, 77);
  for (const [a, b, wa, wb] of [[0, -4, 9, 0.1], [0, 4, 9, 0.1], [-4.5, 0, 0.1, 8], [4.5, 0, 0.1, 8]]) {
    y.box(a, b, wa, wb, 1.6, 1.7, METAL);
    for (let i = 0; i < 9; i++) y.box(a + (wa > 1 ? -4 + i : 0), b + (wb > 1 ? -3.6 + i * 0.9 : 0), 0.07, 0.07, 0, 1.9, METAL, { fine: true });
  }
  y.box(-2, 0, 1.8, 2.2, -0.2, 2, 0x5b7466);
  for (const s of [-0.6, 0, 0.6]) y.cyl(-2, s, 0.12, 0.08, 2, 2.6, PALE, { solid: false, seg: 6 });
  for (let i = 0; i < 5; i++) y.box(-3.02, -0.8 + i * 0.4, 0.25, 0.1, 0.4, 1.7, 0x4c6256, { fine: true });
  y.box(2, 0, 2, 3.4, -0.2, 1.9, 0xf2b33d);
  y.cyl(2.5, 1.2, 0.1, 0.1, 1.9, 2.8, METAL, { solid: false, seg: 6 });
}

/** Benches, planters, viewers and two shelters along the river. */
function riverWalk(site: Kit): void {
  for (const v of [-60, -36, -12, 12, 36, 60]) {
    const k = site.at(WALK_U + 9, v);
    k.box(0, 0, 0.55, 2, 0.4, 0.52, WOOD);
    k.box(-0.28, 0, 0.08, 2, 0.6, 1.05, WOOD, { solid: false });
    for (const s of [-0.75, 0.75]) k.box(0, s, 0.45, 0.12, -0.2, 0.42, METAL, { solid: false });
  }
  for (const v of [-78, -54, -30, -6, 6, 30, 54, 78]) {
    const k = site.at(WALK_U + 12.6, v);
    k.box(0, 0, 0.9, 2.6, -0.3, 0.6, STONE);
    for (const s of [-0.8, 0, 0.8]) k.ball(0, s, 0.45, 0.85, s ? LEAF : HEDGE);
    for (const s of [-0.5, 0.4]) k.ball(0.15, s, 0.2, 1.25, FLOWERS[Math.abs(v) % 4], { fine: true });
  }
  for (const v of [-18, 18]) {
    const k = site.at(WALK_U + 12.8, v);
    k.cyl(0, 0, 0.3, 0.1, 0, 1.2, METAL, { seg: 8 });
    k.box(0.1, 0, 0.7, 0.35, 1.2, 1.55, 0x4a86d8, { solid: false });
  }
  for (const v of [-67, 67]) {
    const k = site.at(WALK_U + 7, v);
    for (const s of [-2, 2]) for (const t of [-2.6, 2.6]) k.box(s, t, 0.26, 0.26, -0.3, 2.9, PALE);
    for (let i = 0; i < 9; i++) k.box(0, -3 + i * 0.75, 5, 0.14, 2.9, 3.08, WOOD, { solid: false });
    k.box(-1.5, 0, 0.5, 3.6, 0.4, 0.52, WOOD);
    k.lantern(0, 0, 2.4, 0.36);
  }
}

export interface VillaWall {
  pts: Pt[];
  /** blocks people and vehicles whose feet or wheels are between these heights */
  lo: number;
  hi: number;
  /** height above the ground: someone jumping higher clears it */
  top: number;
  /** a floor's edge: people step up, vehicles bump */
  step: boolean;
}

/** Lower than this above the ground you just walk over it (kerbs, paving). */
const TRIP = 0.4;

/** The walls of every solid part and the edges of the floors, in world metres. */
export function villaWalls(map: MapData): VillaWall[] {
  if (!map.villas) return [];
  const { parts, inner, walks } = villaPlan(map);
  const world = (pts: Pt[]): Pt[] => pts.map(([u, v]) => villaAt(map, u, v));
  const out: VillaWall[] = [];
  for (const p of [...parts, ...inner]) {
    const g = groundY(...villaAt(map, p.u, p.v));
    if (!p.solid || p.y1 - g <= TRIP) continue;
    // Something up in the air blocks a body that reaches up to it (1.7 m).
    out.push({ pts: world(outline(p)), lo: p.y0 - (p.high ? 0.1 : p.y0 < g + 0.5 ? 3 : 1.7), hi: p.y1, top: p.y1 - g, step: false });
  }
  for (const { ring, y } of walks) {
    const pts = world([...ring, ring[0]]), g = lowGround(pts);
    if (y - g > 0.25) out.push({ pts, lo: g - 2, hi: y, top: y - g, step: true });
  }
  return out;
}

/** The floors people can step up on to. */
export function villaFloors(map: MapData): Walk[] {
  return villaPlan(map).walks.map(({ ring, y }) => ({ ring: ring.map(([u, v]) => villaAt(map, u, v)), y }));
}

/** The rooms of every home, its garage and its car porch: rings, the heights of people in them, and the ceiling. */
export function villaRooms(map: MapData): Room[] {
  if (!map.villas) return [];
  const ground: Ground = (u, v) => groundY(...villaAt(map, u, v));
  return LOTS.flatMap((l) => {
    const h = HOMES[l.look], y = lotGround(ground, l, HOUSE).top + FLOOR, g = lotGround(ground, l, GARAGE);
    const room = (pts: readonly Pt[], from: number, to: number, ceiling: number): Room => ({ ring: pts.map(([a, b]) => villaAt(map, ...lotPoint(l, a, b))), y0: from, y1: to, ceiling });
    const ring = ([a0, a1, b0, b1]: Rect): Pt[] => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
    return [
      ...h.rooms.map((r) => room(r, y - 0.6, y + h.ceiling - 0.7, y + h.ceiling)),
      room(ring(h.porch), g.low - 1, y + h.porchCeiling - 0.7, y + h.porchCeiling),
      room(ring(GARAGE), g.low - 1, g.top + GARAGE_CEILING - 0.7, g.top + GARAGE_CEILING),
    ];
  });
}

/** In a home or its garage, or right beside them. */
export function nearHome(map: MapData, x: number, z: number): boolean {
  if (!map.villas) return false;
  const u = x - map.villas.x, v = z - map.villas.z;
  if (u < 0 || u > DEPTH || Math.abs(v) > HALF) return false;
  return LOTS.some((l) => {
    const a = (u - l.u) * l.hand, b = HOUSE_V - v * l.side, [a0, , b0, b1] = HOMES[l.look].body;
    return a > a0 - 9 && a < GARAGE[1] + 3 && b > b0 - 4 && b < b1 + 6;
  });
}

/** Which villa's lot this is, or -1. */
export function villaNumber(map: MapData, x: number, z: number): number {
  if (!map.villas) return -1;
  const u = x - map.villas.x, v = z - map.villas.z;
  return LOTS.findIndex((l) => Math.abs(u - l.u) < LOT / 2 && v * l.side > 5 && v * l.side < HALF);
}

/** Where you use the bed and the cupboard of a villa, and from how far (m); the floor's height with it. */
export function homeSpot(map: MapData, id: 'bed' | 'cupboard', slot = HOME_LOT): { x: number; y: number; z: number; r: number } {
  const l = LOTS[slot], s = HOMES[l.look].spots[id], [x, z] = villaAt(map, ...lotPoint(l, s.a, s.b));
  return { x, y: lotGround((u, v) => groundY(...villaAt(map, u, v)), l, HOUSE).top + FLOOR, z, r: s.r };
}

/** The bays of a villa's garage: where a vehicle stands in each, nose out. */
export function homeBays(map: MapData, slot = HOME_LOT): { x: number; z: number; a: number }[] {
  if (!map.villas) return [];
  const l = LOTS[slot];
  return BAYS.map((a) => {
    const [x, z] = villaAt(map, ...lotPoint(l, a, BAY_B));
    return { x, z, a: l.side < 0 ? 0 : Math.PI };
  });
}

/** The ground under a wall's lowest point. */
function lowGround(pts: readonly Pt[]): number {
  return Math.min(...pts.map(([x, z]) => groundY(x, z)));
}
