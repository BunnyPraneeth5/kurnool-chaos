import type { Kit } from './villaKit';
import { DOOR, HOME_BODY, HOME_WALL, homeRooms } from './villaHome';
import { HOMES, ROUND, fortHome, gardenHome, modernHome, skyHome, villageHome } from './villaInteriors';

// The six houses of Seema Villas (task N.3), each its own design. Axes: `a` across the lot
// (towards the car porch), `b` forward to the avenue, heights from the ground floor. All keep to
// a -17..12 and b -9..13; the front door is on the garden path (a -1.6) and the drive ends under
// the car porch (a 4..10). The ground floors can be walked into: villaHome.ts and villaInteriors.ts.
// What is over their rooms is marked `high`, so it stops nobody below it.

/** Names on the plates at the front walls (invented). */
/** Walls and trim of each house's garage. */
export const GARAGE_PAINT: readonly (readonly [number, number])[] = [[0xfaf5e9, 0xe0b64c], [0xf4f5f6, 0x3f4850], [0xf0c674, 0x8f3d24], [0xc98f5c, 0xdfb27f], [0xf8f8f6, 0x6fa8d0], [0xcaa16b, 0x3b3f45]];
export const HOUSE_NAMES = ['Raja Bhavanam', 'Addala Meda', 'Penkutillu', 'Kota Illu', 'Gaganam', 'Thota Meda'] as const;

const GOLD = 0xe0b64c, WHITE = 0xf6f3ec, IRON = 0x3a3d44, WOOD = 0x7a4a2c, DARKWOOD = 0x54321f;
const LEAF = 0x4c9a45, BUSH = 0x3f7a3a, PINK = 0xe0588c;

/** Floor slab people can walk on, down to the ground. */
function plinth(k: Kit, low: number, a0: number, a1: number, b0: number, b1: number, c: number): void {
  k.span(a0, a1, b0, b1, -low - 0.5, 0, c, { solid: false });
  k.walk(a0, a1, b0, b1, 0);
}

function solarPanels(k: Kit, a: number, b: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    k.box(a + i * 1.8, b, 1.6, 0.12, y, y + 0.9, IRON, { fine: true });
    k.roof(a + i * 1.8 - 0.8, a + i * 1.8 + 0.8, b - 0.2, b + 1.6, y, y + 0.7, 0, 0.8, 0x24406b);
  }
}

/** Overhead tank and an air conditioner or two: every roof here has them. */
function roofKit(k: Kit, a: number, b: number, y: number): void {
  k.cyl(a, b, 0.75, 0.75, y + 0.3, y + 1.7, 0x23272e, { solid: false, seg: 10 });
  k.cyl(a, b, 0.5, 0.3, y + 1.7, y + 1.95, 0x23272e, { solid: false, seg: 10 });
  k.box(a, b, 1.3, 1.3, y, y + 0.3, 0xb9ad98, { solid: false });
  k.box(a + 1.8, b, 1, 0.5, y, y + 0.7, WHITE, { fine: true });
}

/** 1. White palace: tall columns, a gable, a golden dome and two lions. */
function palace(k: Kit, low: number, inside: Kit): void {
  const wall = 0xfaf5e9, trim = 0xe9d9b4;
  plinth(k, low, -17, 12, -9, 7, trim);
  plinth(k, low, -7.6, 4.4, 7, 11, trim);
  k.steps(-6.2, 3, 11, 3, low, WHITE, trim);
  homeRooms(k, inside);
  k.span(...HOME_BODY, HOME_WALL, 7.6, wall, { high: true });
  for (const [a0, a1] of [[-16, -10], [6.8, 11.2]]) {
    k.span(a0, a1, -7, 4, 0, 6.9, wall);
    k.span(a0 - 0.25, a1 + 0.25, -7.25, 4.25, 6.9, 7.25, GOLD, { solid: false });
    k.balustrade(a0, 4.1, a1, 4.1, 7.25, WHITE, 0.8);
    const m = (a0 + a1) / 2;
    k.cyl(m, -1, 1.7, 1.7, 7.25, 8.6, wall, { solid: false, seg: 12 });
    k.dome(m, -1, 1.9, 8.6, 10.4, GOLD);
    k.cyl(m, -1, 0.1, 0.02, 10.3, 11.4, GOLD, { solid: false, seg: 5 });
    k.windows('front', 4, a0, a1, 2, 1.4, 0.8, 2, GOLD);
    k.windows('front', 4, a0, a1, 2, 1.4, 4.2, 1.8, GOLD);
    k.windows('back', -7, a0, a1, 2, 1.4, 4.2, 1.8, GOLD);
  }
  k.span(-10.1, 6.9, -8.1, 6.1, 3.6, 3.85, trim, { solid: false });
  k.span(-10.4, 7.2, -8.4, 6.4, 7.6, 8.05, GOLD, { solid: false });
  k.balustrade(-10.2, 6.2, 7, 6.2, 8.05, WHITE);
  for (const a of [-10.2, 7]) k.balustrade(a, -8.2, a, 6, 8.05, WHITE);
  // The portico.
  for (const a of [-7, -5, 1.8, 3.8]) k.column(a, 10.2, 0.42, 0, 7, WHITE, GOLD);
  for (const a of [-7, 3.8]) k.column(a, 7, 0.36, 0, 7, WHITE, GOLD);
  k.span(-7.7, 4.5, 6, 10.9, 7, 7.8, wall, { solid: false });
  k.span(-7.9, 4.7, 6, 11.1, 7.8, 8, GOLD, { solid: false });
  k.roof(-7.9, 4.7, 6, 11, 8, 10.4, 6.25, 0, wall);
  k.cyl(DOOR, 11.05, 0.02, 0.6, 8.5, 9.3, GOLD, { solid: false, seg: 8 });
  k.span(-4.6, 1.4, 6, 8.2, 3.7, 3.95, WHITE, { solid: false });
  k.balustrade(-4.6, 8.1, 1.4, 8.1, 3.95, GOLD, 0.9);
  k.window('front', 6, DOOR, 2.4, 4.1, 2.4, GOLD, 3);
  for (const c of [-8.4, -5.2, 2, 5.2]) for (const y of [0.8, 4.4]) k.window('front', 6, c, 1.5, y, 2.1, GOLD);
  k.windows('back', -8, -9.5, 6.5, 5, 1.7, 0.8, 2.1, GOLD);
  k.windows('back', -8, -9.5, 6.5, 5, 1.7, 4.4, 2.1, GOLD);
  k.windows('left', -16, -6.5, 3.5, 3, 1.5, 0.8, 2, GOLD);
  k.windows('left', -16, -6.5, 3.5, 3, 1.5, 4.2, 1.8, GOLD);
  k.windows('right', 11.2, -6.5, 3.5, 3, 1.5, 4.2, 1.8, GOLD);
  // The great dome.
  k.cyl(DOOR, -1.5, 3.7, 3.7, 8.05, 9, trim, { solid: false, seg: 16 });
  k.cyl(DOOR, -1.5, 3.2, 3.2, 9, 11, wall, { solid: false, seg: 16 });
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4;
    k.box(DOOR + Math.sin(t) * 3.2, -1.5 + Math.cos(t) * 3.2, 0.9, 0.14, 9.3, 10.6, 0xffffff, { mat: 'glass', solid: false, rot: t });
  }
  k.cyl(DOOR, -1.5, 3.6, 3.6, 11, 11.3, GOLD, { solid: false, seg: 16 });
  k.dome(DOOR, -1.5, 3.4, 11.3, 14.6, GOLD, { seg: 18 });
  k.cyl(DOOR, -1.5, 0.45, 0.3, 14.4, 15.2, WHITE, { solid: false, seg: 8 });
  k.cyl(DOOR, -1.5, 0.12, 0.02, 15.2, 16.8, GOLD, { solid: false, seg: 5 });
  // Car porch.
  for (const a of [4.2, 10.4]) k.column(a, 12, 0.32, -low, 3.3, WHITE, GOLD);
  k.span(3.7, 10.9, 4, 12.5, 3.3, 3.75, wall, { solid: false });
  k.span(3.5, 11.1, 4, 12.7, 3.75, 3.9, GOLD, { solid: false });
  k.balustrade(4.6, 12.4, 10.9, 12.4, 3.9, WHITE, 0.8);
  roofKit(k, 4.5, -6.5, 8.05);
  for (const a of [-6.4, 3.2]) k.at(a, 14.6).lion(0, 0, GOLD, 0xb98a2e, WHITE);
}

/** 2. Glass boxes stacked askew, light strips and a pool on the roof. */
function glassHouse(k: Kit, low: number, inside: Kit): void {
  const white = 0xf4f5f6, slate = 0x3f4850, wood = 0xa86f3f, CYAN = 0x49e0ff, MAGENTA = 0xff5fc8;
  plinth(k, low, -16.5, 11, -9, 10.5, 0xaeb2b4);
  k.steps(-4.2, 1, 10.5, 3, low, white, slate);
  /** A storey: two slabs, a glass front between them and a light strip under the edge. */
  const box = (a0: number, a1: number, b0: number, b1: number, y: number, h: number, back: number, strip: number): void => {
    k.span(a0, a1, b0, b1, y, y + 0.35, white, { solid: false });
    k.span(a0, a1, b0, b1, y + h - 0.4, y + h, white, { solid: false });
    k.span(a0 + 0.5, a1 - 0.5, b0 + 0.4, b1 - 1.2, y + 0.35, y + h - 0.4, back, { high: true });
    const n = Math.round((a1 - a0) / 2.6);
    k.windows('front', b1 - 1.2, a0 + 0.6, a1 - 0.6, n, (a1 - a0 - 1.2) / n - 0.16, y + 0.45, h - 1, IRON, 0);
    k.span(a0 + 0.2, a1 - 0.2, b1 - 0.02, b1 + 0.05, y + 0.02, y + 0.14, strip, { mat: 'lamp' });
    for (const a of [a0, a1]) k.box(a, (b0 + b1) / 2, 0.35, b1 - b0, y, y + h, white);
  };
  // The ground floor: rooms you can walk into, and a closed wing beside them.
  modernHome(k, inside);
  const front = HOMES[1].body[3];
  k.span(-12.5, HOMES[1].body[0], -7.6, 4.8, 0, 3.2, slate);
  k.span(-13, 7, -8, 6, 3.2, 3.6, white, { solid: false });
  k.span(-12.8, 6.8, 5.98, 6.05, 3.3, 3.42, CYAN, { mat: 'lamp' });
  for (const a of [-13, 7]) k.box(a, -1, 0.35, 14, 0, 3.6, white);
  k.window('front', 4.8, -11.3, 2, 0.45, 2.6, IRON, 0);
  for (const a of [-8.4, -5.4, 1.6, 5.2]) k.window('front', front, a, 2.4, 0.45, 2.5, IRON, 0);
  box(-16.5, 2.6, -6, 10, 3.6, 3.7, white, MAGENTA);
  box(-7, 10.5, -8, 4.5, 7.3, 3.4, wood, CYAN);
  for (const y of [1, 4.7, 8.3]) k.windows('back', y > 8 ? -7.6 : y > 4 ? -5.6 : -7.98, y > 8 ? -6 : -12, y > 4 && y < 8 ? 2 : 6.5, 4, 3, y, 1.7, IRON);
  k.windows('left', -16, -5, 8, 3, 3, 4.6, 1.8, IRON);
  k.windows('right', 10, -7, 3, 3, 2.6, 8.2, 1.8, IRON);
  // Thin pillars under the overhang, the stone fin and the door.
  for (const a of [-15.8, -10.5, 2]) k.cyl(a, 9.4, 0.17, 0.17, 0, 3.6, IRON, { seg: 8 });
  k.span(2.8, 3.6, front, 9.2, -low, 3.2, slate);
  k.span(2.8, 3.6, 4, 9.2, 3.2, 11.8, slate, { high: true });
  k.span(3.62, 3.7, 8.9, 9.1, 0.4, 11.4, CYAN, { mat: 'lamp' });
  // Roof pool with a glass side, sunbeds and an umbrella.
  k.span(-16, -7.6, -5.4, 9.2, 7.3, 7.42, 0xc9b48f, { solid: false });
  k.span(-15.7, -10, 3, 8.8, 7.42, 8.1, white, { solid: false });
  k.span(-15.5, -10.2, 3.2, 8.6, 8.02, 8.14, 0x4cd0ee, { mat: 'water', solid: false });
  k.glassRail(-16.4, 9.8, 2.6, 9.8, 7.3);
  k.glassRail(-16.4, -5.8, -16.4, 9.8, 7.3);
  for (const b of [-3.5, -1.5]) k.box(-13, b, 2, 0.8, 7.5, 7.75, 0xf2b33d, { solid: false });
  k.cyl(-11.2, -2.5, 0.05, 0.05, 7.42, 9.6, IRON, { solid: false, seg: 6 });
  k.cyl(-11.2, -2.5, 1.7, 0.05, 9.3, 9.9, 0xff7a59, { solid: false, seg: 10 });
  // Car porch: a slab hung from the fin.
  k.span(3.2, 11.3, 4.5, 13, 3.2, 3.55, white, { solid: false });
  k.span(3.4, 11.1, 12.98, 13.06, 3.24, 3.36, MAGENTA, { mat: 'lamp' });
  k.box(10.9, 9.9, 0.35, 2, -low, 3.2, slate);
  solarPanels(k, -4.5, -5, 10.7, 6);
  roofKit(k, 7.5, -6, 10.7);
  k.at(-10, 13.4).flowerBed(-5, 4.5, -0.7, 0.7, [0xffffff, MAGENTA]);
}

/** 3. Old mansion under tiled roofs: a wooden verandah, carved balconies and roof kiosks. */
function haveli(k: Kit, low: number, inside: Kit): void {
  const wall = 0xf0c674, stone = 0xd9b98c, tile = 0xb5502f, ridge = 0x8f3d24, green = 0x2f6b5a;
  plinth(k, low, -16.5, 12, -9, 9.6, stone);
  k.steps(-4.2, 1, 9.6, 3, low, stone, wall);
  villageHome(k, inside);
  k.span(-15.5, HOMES[2].body[0], -8, 5, 0, 3.8, wall);
  k.span(HOMES[2].body[1], 11, -8, 5, 0, 3.8, wall);
  // Verandah roof on turned posts, in two runs round the entrance.
  k.roof(-17, 12.4, 4.6, 10.2, 3.5, 4.9, 0.2, 2.6, tile);
  k.span(-17, 12.4, 10, 10.2, 3.3, 3.55, DARKWOOD, { solid: false });
  for (const a of [-16, -12.6, -9.2, -5.4, 2.2, 11.6]) {
    k.box(a, 9.2, 0.55, 0.55, 0, 0.5, stone);
    k.cyl(a, 9.2, 0.2, 0.15, 0.5, 2.9, WOOD, { seg: 8 });
    k.box(a, 9.2, 0.75, 0.32, 2.9, 3.3, DARKWOOD, { solid: false });
  }
  for (const [a0, a1] of [[-16, -12.6], [-12.6, -9.2], [-9.2, -5.4]]) k.balustrade(a0, 9.2, a1, 9.2, 0, WOOD, 0.8);
  // Upstairs, with two hanging balconies.
  k.span(-12.5, 8, -7, 3.4, 3.8, 7.4, 0xf7dfae, { high: true });
  k.span(-12.8, 8.3, -7.3, 3.7, 7.1, 7.4, green, { solid: false });
  k.roof(-14, 9.5, -8.5, 4.9, 7.4, 10.6, 5, 6.2, tile);
  k.span(-9.2, 4.7, -2.1, -1.5, 10.5, 10.85, ridge, { solid: false });
  for (const a of [-9.6, 5]) {
    k.span(a - 1.5, a + 1.5, 3.4, 4.8, 4.5, 4.8, DARKWOOD, { solid: false });
    k.balustrade(a - 1.4, 4.7, a + 1.4, 4.7, 4.8, WOOD, 0.8);
    for (const s of [-1.35, 1.35]) k.box(a + s, 4.65, 0.14, 0.14, 4.8, 6.9, WOOD, { solid: false });
    k.roof(a - 1.9, a + 1.9, 3.3, 5.3, 6.8, 7.7, 0.9, 0.6, tile);
    k.window('front', 3.4, a, 1.7, 5, 1.8, green, 2);
  }
  for (const c of [-6, -1.6, 1.6]) k.window('front', 3.4, c, 1.4, 5, 1.7, green, 2);
  // The tower over the door.
  k.span(-4, 0.8, -4, 0.8, 9, 12.2, wall, { solid: false });
  for (const f of ['front', 'back', 'left', 'right'] as const) {
    k.window(f, f === 'front' ? 0.8 : f === 'back' ? -4 : f === 'left' ? -4 : 0.8, f === 'front' || f === 'back' ? DOOR : -1.6, 1.8, 10.4, 1.3, green, 2);
  }
  k.roof(-5, 1.8, -5, 1.8, 12.2, 14.6, 3.3, 3.3, tile);
  k.cyl(DOOR, DOOR, 0.14, 0.03, 14.5, 16, GOLD, { solid: false, seg: 6 });
  for (const a of [-14.6, 10]) k.chhatri(a, -6.6, 1.8, 3.8, stone, tile);
  // A green-and-marigold garland over the door.
  for (let i = 0; i < 9; i++) k.box(DOOR - 1.6 + i * 0.4, 5.3, 0.2, 0.08, 2.95 - (i % 2) * 0.15, 3.3, i % 2 ? 0x3f8f3a : 0xf5a21c, { fine: true });
  k.windows('front', 5, -15, -4, 4, 1.4, 0.9, 1.8, green, 2);
  k.window('front', 5, 2, 1.3, 0.9, 1.8, green, 2);
  k.windows('back', -8, -15, 10.5, 6, 1.6, 0.9, 1.8, green, 2);
  k.windows('back', -7, -12, 7.5, 5, 1.6, 5, 1.7, green, 2);
  k.windows('left', -15.5, -7.5, 4.5, 3, 1.5, 0.9, 1.8, green, 2);
  k.windows('right', 11, -7.5, 4.5, 3, 1.5, 0.9, 1.8, green, 2);
  // Car porch under its own tiled roof.
  for (const a of [4.2, 10.4]) {
    k.box(a, 11.2, 0.7, 0.7, -low, 0.6, stone);
    k.cyl(a, 11.2, 0.24, 0.18, 0.6, 3.3, WOOD, { seg: 8 });
  }
  k.roof(3, 11.6, 6, 13.6, 3.3, 5.4, 3.6, 1.6, tile);
  // Tulasi pedestal and a swing in the front garden.
  const t = k.at(-7.6, 17);
  t.box(0, 0, 1.6, 1.6, -0.2, 0.35, stone);
  t.box(0, 0, 0.9, 0.9, 0.35, 1.3, tile);
  t.box(0, 0, 1.1, 1.1, 1.3, 1.45, 0xf5a21c, { solid: false });
  t.ball(0, 0, 0.5, 1.85, LEAF);
  const s = k.at(-13.5, 18);
  for (const d of [-1.6, 1.6]) {
    s.box(d, 0, 0.16, 0.16, -0.2, 2.6, WOOD);
    s.box(d * 0.62, 0, 0.05, 0.05, 0.6, 2.5, GOLD, { fine: true });
  }
  s.box(0, 0, 3.6, 0.2, 2.5, 2.7, DARKWOOD, { solid: false });
  s.box(0, 0, 2.2, 0.8, 0.5, 0.6, WOOD);
  s.box(0, -0.38, 2.2, 0.08, 0.6, 1.15, WOOD, { solid: false });
}

/** 4. Fort house: round bastions, battlements, a keep with a flag, and two cannons. */
function fort(k: Kit, low: number, inside: Kit): void {
  const wall = 0xc98f5c, dark = 0xa87046, pale = 0xdfb27f;
  plinth(k, low, -17, 11.5, -9, 8, dark);
  k.steps(-4.4, 1.2, 8, 3, low, pale, dark);
  const [left, right] = HOMES[3].body;
  fortHome(k, inside);
  k.span(-14, left, -7.5, 5, 0, 7.4, wall);
  k.span(right, 9, -7.5, 5, 0, 7.4, wall);
  k.span(left, right, -7.5, 5, HOMES[3].top, 7.4, wall, { high: true });
  k.span(-14.15, 9.15, -7.65, 5.15, 3.5, 3.8, pale, { solid: false });
  k.battlements(-14, 4.9, 9, 4.9, 7.4, wall);
  k.battlements(-14, -7.4, 9, -7.4, 7.4, wall);
  for (const a of [-13.9, 8.9]) k.battlements(a, -7, a, 4.6, 7.4, wall);
  for (const [a, b] of [[-14, 5], [9, 3.4], [-14, -7], [9, -7]]) {
    k.cyl(a, b, 2.7, 2.25, -low - 0.5, 8.8, wall, { seg: 14 });
    k.cyl(a, b, 2.4, 2.7, 8.8, 9.4, dark, { solid: false, seg: 14 });
    for (let i = 0; i < 8; i++) {
      const t = (i * Math.PI) / 4;
      k.box(a + Math.sin(t) * 2.4, b + Math.cos(t) * 2.4, 0.9, 0.4, 9.4, 10.2, wall, { solid: false, rot: t });
    }
    for (const y of [2, 5.6]) k.box(a, b + 2.42, 0.45, 0.2, y, y + 1.5, 0xffffff, { mat: 'glass', solid: false });
    k.cyl(a, b, 1.5, 0.05, 9.4, 11.6, 0x3b6a6b, { solid: false, seg: 10 });
  }
  // Gatehouse with an arch over the door.
  k.span(-5.4, DOOR - 1.2, 5, 7, 0, 8.6, pale);
  k.span(DOOR + 1.2, 2.2, 5, 7, 0, 8.6, pale);
  k.span(DOOR - 1.2, DOOR + 1.2, 5, 7, 2.95, 8.6, pale, { high: true });
  k.battlements(-5.4, 6.9, 2.2, 6.9, 8.6, pale);
  for (let i = 0; i < 9; i++) {
    const t = (i / 8 - 0.5) * Math.PI;
    k.box(DOOR + Math.sin(t) * 2.1, 7.15, 0.62, 0.3, 3.2 + Math.cos(t) * 1.7, 3.8 + Math.cos(t) * 1.7, i % 2 ? dark : WHITE, { solid: false });
  }
  k.windows('front', 7, -4.6, 1.4, 3, 0.9, 6, 1.5, WHITE, 0);
  for (const c of [-10, -7.4, 4.6]) for (const y of [1, 4.6]) k.window('front', 5, c, 1.1, y, 1.9, WHITE);
  k.windows('back', -7.5, -11, 6, 5, 1.2, 1, 1.9, WHITE);
  k.windows('back', -7.5, -11, 6, 5, 1.2, 4.6, 1.9, WHITE);
  k.windows('left', -14, -3.5, 1.5, 2, 1.2, 4.6, 1.8, WHITE);
  // The keep.
  k.span(-5.6, 2.4, -5.5, 1.5, 7.4, 12.6, wall, { solid: false });
  k.span(-5.9, 2.7, -5.8, 1.8, 12.6, 13, dark, { solid: false });
  for (const b of [-5.6, 1.6]) k.battlements(-5.8, b, 2.6, b, 13, wall);
  for (const a of [-5.7, 2.5]) k.battlements(a, -5.2, a, 1.2, 13, wall);
  k.windows('front', 1.5, -5, 1.8, 3, 1.1, 9.4, 2, WHITE);
  k.windows('back', -5.5, -5, 1.8, 3, 1.1, 9.4, 2, WHITE);
  for (const f of ['left', 'right'] as const) k.windows(f, f === 'left' ? -5.6 : 2.4, -5, 1, 2, 1.1, 9.4, 2, WHITE);
  k.chhatri(DOOR, -2, 2.4, 13, pale, 0x3b6a6b);
  k.cyl(-4.6, 0.6, 0.07, 0.05, 13, 18.5, IRON, { solid: false, seg: 6 });
  k.box(-3.5, 0.6, 2.1, 0.06, 17, 18.3, 0xffc928, { solid: false });
  k.box(-3.5, 0.6, 2.12, 0.07, 17, 17.4, 0x1d1d1f, { solid: false });
  // Car porch: a stone arch.
  for (const a of [4, 10.5]) k.box(a, 11.6, 0.9, 1.4, -low, 3.4, wall);
  k.span(3.5, 11, 5, 12.4, 3.4, 4.2, pale, { solid: false });
  k.battlements(3.6, 12.2, 10.9, 12.2, 4.2, wall);
  for (const a of [-7.2, 3]) {
    const c = k.at(a, 15);
    c.box(0, -0.2, 0.7, 1.7, 0.25, 0.7, WOOD);
    for (const s of [-0.5, 0.5]) c.box(s, 0.1, 0.16, 1, -0.05, 0.95, DARKWOOD, { solid: false });
    for (let i = 0; i < 4; i++) c.box(0, -0.9 + i * 0.65, 0.5 - i * 0.05, 0.66, 0.75 + i * 0.09, 1.2 + i * 0.07, 0x24262b);
    for (const [x, y] of [[0.95, 0], [1.35, 0], [1.15, 0.33]]) c.ball(x * (a < 0 ? -1 : 1) * 0.95, -0.5, 0.21, y + 0.24, 0x24262b);
  }
}

/** 5. Round house: white rings, glass all round, and a helicopter on the roof. */
function roundHouse(k: Kit, low: number, inside: Kit): void {
  const white = 0xf8f8f6, grey = 0xc4ccd2, { a: CA, b: CB } = ROUND, BLUE = 0x66c8ff;
  const slab = (r: number, y0: number, y1: number, c: number): void => k.cyl(CA, CB, r, r, y0, y1, c, { solid: false, seg: 28 });
  slab(11.6, -low - 0.5, 0, grey);
  // A square walking floor inside the round one, and the way in.
  k.walk(CA - 8.2, CA + 8.2, CB - 8.2, CB + 8.2, 0);
  plinth(k, low, -4.4, 1.2, 7.4, 12, grey);
  k.steps(-4, 0.8, 12, 2, low, white, grey);
  const storey = (r: number, y: number, h: number, wall: number): void => {
    if (y > 0) k.cyl(CA, CB, r - 0.12, r - 0.12, y, y + h, wall, { seg: 28, high: true });
    const n = Math.round(r * 2.4);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n) * Math.PI * 2;
      const w = ((Math.PI * 2 * r) / n) * 0.84;
      if (y === 0 && Math.cos(t) > 0 && Math.abs(CA + Math.sin(t) * r - DOOR) < 1.8 + w / 2) continue; // the front door
      k.box(CA + Math.sin(t) * (r - 0.02), CB + Math.cos(t) * (r - 0.02), w, 0.12, y + 0.5, y + h - 0.35, 0xffffff, { mat: 'glass', solid: false, rot: t });
    }
  };
  /** A light strip round a slab's edge. */
  const halo = (r: number, y: number): void => k.cyl(CA, CB, r, r, y, y + 0.12, BLUE, { mat: 'lamp', seg: 28 });
  skyHome(k, inside);
  storey(8.8, 0, 3.4, grey);
  slab(11.2, 3.4, 3.85, white);
  halo(11.05, 3.3);
  storey(7.6, 3.85, 3.2, white);
  slab(9.6, 7.05, 7.5, white);
  halo(9.45, 6.95);
  storey(5.4, 7.5, 2.6, grey);
  slab(8, 10.1, 10.6, white);
  halo(7.85, 10);
  for (let i = 0; i < 12; i++) {
    const t = ((i + 0.5) / 12) * Math.PI * 2, x = CA + Math.sin(t) * 10.4, z = CB + Math.cos(t) * 10.4;
    if (Math.abs(x - DOOR) > 2.6 || z < 0) k.cyl(x, z, 0.2, 0.2, -low, 3.4, white, { seg: 8 });
  }
  // Curved railings: short straight pieces.
  for (const [r, y] of [[10.9, 3.85], [9.3, 7.5]]) for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2, w = (Math.PI * 2 * r) / 24;
    k.box(CA + Math.sin(t) * r, CB + Math.cos(t) * r, w, 0.06, y, y + 0.9, 0xffffff, { mat: 'glass', solid: false, rot: t });
    k.box(CA + Math.sin(t) * r, CB + Math.cos(t) * r, w, 0.12, y + 0.9, y + 0.98, IRON, { fine: true, rot: t });
  }
  // Helipad: a ring, an H and lights round the edge.
  k.cyl(CA, CB, 6.6, 6.6, 10.6, 10.66, 0xf2c21b, { solid: false, seg: 28 });
  k.cyl(CA, CB, 6.1, 6.1, 10.6, 10.69, 0x4b5560, { solid: false, seg: 28 });
  for (const s of [-1.6, 1.6]) k.box(CA + s, CB, 0.7, 5, 10.6, 10.72, white, { solid: false });
  k.box(CA, CB, 3, 0.8, 10.6, 10.72, white, { solid: false });
  for (let i = 0; i < 10; i++) k.box(CA + Math.sin(i * 0.628) * 7.3, CB + Math.cos(i * 0.628) * 7.3, 0.25, 0.25, 10.6, 10.85, 0x6dff9a, { mat: 'lamp' });
  helicopter(k.at(CA, CB, k.y + 10.7));
  // Car porch: one disc on two slim posts.
  k.cyl(7.2, 9.4, 4.4, 4.4, 3.2, 3.6, white, { solid: false, seg: 22 });
  k.cyl(7.2, 9.4, 4.3, 4.3, 3.1, 3.2, BLUE, { mat: 'lamp', seg: 22 });
  for (const a of [4, 10.4]) k.cyl(a, 10.6, 0.2, 0.2, -low, 3.2, white, { seg: 8 });
  const pond = k.at(-11, 14.5);
  pond.cyl(0, 0, 3, 3, -0.3, 0.45, white, { seg: 18 });
  pond.cyl(0, 0, 2.7, 2.7, 0.3, 0.48, 0x4cd0ee, { mat: 'water', solid: false, seg: 18 });
  pond.cyl(0, 0, 0.5, 0.9, 0.3, 1.5, grey, { solid: false });
  pond.ball(0, 0, 0.85, 2.1, 0xbfe9ff, { mat: 'lamp' });
}

function helicopter(k: Kit): void {
  const body = 0xd8342c;
  k.ball(0, 0.5, 1.35, 1.75, body);
  k.box(0, 0.1, 1.9, 2.6, 0.75, 2.4, body, { solid: false });
  k.box(0, 1.5, 1.6, 0.8, 1.3, 2.3, 0xffffff, { mat: 'glass', solid: false });
  k.box(0, -3, 0.42, 4, 1.7, 2.2, body, { solid: false });
  k.box(0, -4.9, 0.14, 0.8, 1.7, 3.3, WHITE, { solid: false });
  k.box(0.2, -4.9, 0.06, 1.5, 2.6, 2.75, IRON, { solid: false });
  for (const s of [-0.95, 0.95]) {
    k.box(s, 0.2, 0.12, 3.4, 0.1, 0.22, IRON, { solid: false });
    for (const b of [-0.6, 1]) k.box(s * 0.9, b, 0.1, 0.1, 0.2, 0.9, IRON, { solid: false });
  }
  k.cyl(0, 0, 0.14, 0.14, 2.4, 3, IRON, { solid: false, seg: 6 });
  for (const t of [0.5, 0.5 + Math.PI / 2]) k.box(0, 0, 0.3, 8.6, 3, 3.07, 0x2a2d33, { solid: false, rot: t });
}

/** 6. Garden terraces: plants over every edge, a waterfall and a glass top. */
function terraces(k: Kit, low: number, inside: Kit): void {
  const wall = 0x3b3f45, warm = 0xcaa16b, pale = 0xefe9dc;
  plinth(k, low, -17, 11.5, -9, 9.6, 0xb9ad98);
  k.steps(-4.2, 1, 9.6, 3, low, pale, wall);
  /** One storey, its planted edge and hanging plants. */
  const floor = (a0: number, a1: number, b0: number, b1: number, y: number, h: number, c: number): void => {
    if (y > 0) k.span(a0, a1, b0, b1, y, y + h, c, { high: true });
    k.span(a0 - 0.6, a1 + 0.6, b0 - 0.6, b1 + 0.6, y + h, y + h + 0.3, pale, { solid: false });
    k.span(a0 - 0.62, a1 + 0.62, b1 + 0.6, b1 + 0.66, y + h + 0.05, y + h + 0.2, GOLD, { solid: false });
    const edge = (n: number, at: (t: number) => [number, number]): void => {
      for (let i = 0; i < n; i++) {
        const [a, b] = at((i + 0.5) / n);
        k.ball(a, b, 0.62 + (i % 3) * 0.1, y + h + 0.65, i % 2 ? LEAF : BUSH);
        if (i % 3 === 0) k.ball(a + 0.2, b + 0.25, 0.26, y + h + 1.15, i % 2 ? PINK : 0xffc928, { fine: true });
        if (i % 2 === 0) k.box(a, b, 0.5, 0.5, y + h - 0.5 - (i % 3) * 0.35, y + h + 0.4, i % 4 ? LEAF : 0x5aa84c, { fine: true });
      }
    };
    edge(Math.round((a1 - a0) / 1.3), (t) => [a0 + (a1 - a0) * t, b1 + 0.35]);
    edge(Math.round((b1 - b0) / 1.6), (t) => [a0 - 0.35, b0 + (b1 - b0) * t]);
    edge(Math.round((b1 - b0) / 1.6), (t) => [a1 + 0.35, b0 + (b1 - b0) * t]);
  };
  gardenHome(k, inside);
  k.span(-16, HOMES[5].body[0], -8.2, 5.6, 0, 3.5, wall);
  k.span(HOMES[5].body[1], 10.6, -8.2, 5.6, 0, 3.5, wall);
  floor(-16, 10.6, -8.2, 5.6, 0, 3.5, wall);
  floor(-13, 7.6, -7.6, 2.8, 3.8, 3.2, warm);
  floor(-9.6, 4.4, -7, 0, 7.3, 3, wall);
  k.windows('front', 5.6, -15.6, -8.6, 2, 2.9, 0.4, 2.7, GOLD, 2);
  k.windows('front', 5.6, 1, 4, 1, 2.4, 0.4, 2.7, GOLD, 1);
  k.windows('front', 2.8, -8, 7.2, 5, 2.4, 4.2, 2.3, GOLD, 1);
  k.windows('front', 0, -9.2, 4, 4, 2.6, 7.7, 2.1, GOLD, 1);
  k.windows('back', -8.2, -15, 10, 6, 2.6, 0.7, 2.1, GOLD);
  k.windows('back', -7.6, -12, 7, 5, 2.4, 4.4, 2, GOLD);
  k.windows('left', -16, -7.4, 4.6, 3, 2.4, 0.7, 2.1, GOLD);
  k.windows('left', -13, -6.8, 2, 2, 2.6, 4.4, 2, GOLD);
  k.windows('right', 7.6, -6.8, 2, 2, 2.6, 4.4, 2, GOLD);
  for (const a of [-3.6, 0.4]) {
    k.box(a, 7.6, 0.5, 0.5, 0, 3.5, warm);
    k.lantern(a, 7.95, 2.2);
  }
  k.span(-4.4, 1.2, 5.6, 8.2, 3.5, 3.8, pale, { solid: false });
  // The greenhouse on top.
  k.roof(-6.6, 1.4, -6.4, -1, 10.6, 14, 3.4, 2.2, 0xffffff, { mat: 'glass' });
  for (const a of [-6.6, 1.4]) for (const b of [-6.4, -1]) k.cyl(a, b, 0.12, 0.12, 10.6, 11.4, GOLD, { solid: false, seg: 6 });
  k.ball(-2.6, -3.7, 1.2, 11.7, LEAF);
  // The waterfall, floor by floor, into a pool by the path.
  for (const [b, y0, y1] of [[0.75, 7.6, 10.7], [3.55, 4, 7.4], [6.35, 0.2, 3.9]]) k.box(-7.3, b, 1.7, 0.16, y0, y1, 0x8fe0f7, { mat: 'water', solid: false });
  k.box(-7.3, 2.2, 1.7, 2.8, 7.32, 7.42, 0x8fe0f7, { mat: 'water', solid: false });
  k.box(-7.3, 5, 1.7, 2.8, 3.82, 3.92, 0x8fe0f7, { mat: 'water', solid: false });
  k.span(-9.4, -5.2, 6.2, 9.2, -low, 0.5, pale);
  k.span(-9.1, -5.5, 6.5, 8.9, 0.4, 0.54, 0x4cd0ee, { mat: 'water', solid: false });
  // Car porch with plants on it.
  for (const a of [4.1, 10.5]) k.box(a, 12, 0.5, 0.5, -low, 3.3, warm);
  k.span(3.5, 11.1, 6, 12.6, 3.3, 3.65, pale, { solid: false });
  for (let i = 0; i < 6; i++) k.ball(4.2 + i * 1.25, 12.2, 0.6, 4, i % 2 ? LEAF : BUSH);
  for (const a of [-6.6, 3.2]) k.at(a, 15.6).elephant(0, 0, 0x8b8f98, PINK, pale);
  roofKit(k, 5, -6, 7.3);
}

/** `inside` takes the rooms you only see from within. */
export const HOUSES: readonly ((k: Kit, low: number, inside: Kit) => void)[] = [palace, glassHouse, haveli, fort, roundHouse, terraces];
