import { block, post } from '../police/stations';
import { lawn, put, SAND, signPost, weed, wire } from './campusParts';
import { front, person } from './collegeBlocks';
import { rain } from './emergency';
import { bed, bench, many, tanks } from './hospitalParts';
import { apart } from './level';
import { officeCar, oldTree } from './officeParts';
import { board, SIDES } from './parts';
import type { Builder, CivicPlan } from './plans';
import { bigDoor, court, cycles, door, F, flight, hall, lay, motorbikes, nameBoard, round, ST, tiles, win, wing, type Look as Paint } from './schoolParts';
import { dice } from './wear';

// Homes on the campus (Hospital Side, step 7): one old block of flats in several lengths and
// colours for the staff and the hostels, and a small house with a tiled roof for the doctors.
// Plots: x to the right from the road in front, z 0 at that road.

const GREY: Paint = { wall: 0xddd3bd, trim: 0xefe7d2, band: 0x6f6a5e, post: 0xefe7d2, rail: 0x9c8f78, door: 0x54736a };
const PINK: Paint = { wall: 0xf0cfc4, trim: 0xfaeee4, band: 0xa84a5e, post: 0xfaeee4, rail: 0xc9788a, door: 0x6d2b3a };
const SKY: Paint = { wall: 0xcfdde4, trim: 0xf1f5f4, band: 0x2f5d85, post: 0xf1f5f4, rail: 0x5b86a8, door: 0x23467f };
const SUN: Paint = { wall: 0xeed9a0, trim: 0xf9eed2, band: 0x9c5a2a, post: 0xf9eed2, rail: 0xc98a4a, door: 0x6e452b };
const CLOTHES = [0xd8433c, 0x3d8fd6, 0xf2c230, 0xf4f1ea, 0x2f9e6b, 0xe2558c, 0x8a4fb0];

/** Shirts and sarees over the railings of a block that looks to the front; the railing stands at `z`. */
function washing(p: CivicPlan, r: () => number, x0: number, x1: number, z: number, floors: number): void {
  for (let f = 1; f < floors; f++) for (let x = x0 + 1.4; x < x1 - 1; x += 1.9) if (r() < 0.34) many(p.house, CLOTHES[Math.floor(r() * 7)], [[x - 0.45, x + 0.45, F + f * ST + 0.25 + r() * 0.3, F + f * ST + 1, z - 0.02, z + 0.06]], 'ftlr');
}

/** A block of flats, `long` m, its door in the middle; the veranda's edge is at `z`. */
function flats(p: CivicPlan, r: () => number, c: Paint, x: number, z: number, long: number, floors: number, name: string, sign: number): void {
  const k = p.house, V = 2.2, zw = z - V, rooms = Math.round(long / 9), T = wing(p, c, front(x - long / 2, zw), long, { floors, deep: 8, wide: V, rooms, back: 1, rail: 'wall', open: [[long / 2 - 1.8, long / 2 + 1.8]] });
  flight(p, front(x, zw), 0, 3, V + 0.1);
  nameBoard(k, front(x, z + 0.12), 0, F + ST - 0.9, 0, 6.4, 0.85, sign, board(name, '#ffffff', `#${sign.toString(16).padStart(6, '0')}`));
  tanks(k, Array.from({ length: Math.max(2, rooms - 2) }, (_, i) => [x - long / 2 + 3 + i * 2.5, zw - 5] as const), T + 0.3);
  washing(p, r, x - long / 2, x + long / 2, z, floors);
  rain(p, r, x - long / 2, x + long / 2, z + 0.12, T + 0.6);
  put(p, r() < 0.5 ? 'crack' : 'brick', x + long / 2 + 0.07, 5.4, zw - 4, 2.2, 2.2, { face: 'left' });
  weed(k, x + long / 4, T + 1, z, 1.1);
  // Dishes and a wire that somebody hung up.
  k.ball([1, 1, 0.3], 0xc9ced4, [x + long / 2 - 3, T + 1.7, zw - 1], [-0.6, 0.5, 0], 10).bar([x + long / 2 - 3, T, zw - 1.2], [x + long / 2 - 3, T + 1.6, zw - 1.1], 0.05, 0x6b7178, 5);
  wire(k, [x - long / 2 + 1, T - 0.3, z + 0.2], [x - 4, T - 0.8, z + 0.2], 0.6);
}

const quarters = (c: Paint, seed: number, blocks: readonly (readonly [x: number, name: string])[]): Builder => (p) => {
  const r = dice(seed), stand = person(p);
  p.dust = 0.22;
  for (const [x, name] of blocks) {
    flats(p, r, c, x, -8, 38, 3, name, 0x54504a);
    lay(p, x - 1.6, x + 1.6, -5, 0, SAND, 0.09);
    for (const s of SIDES) { lawn(p, x + Math.min(s * 3.4, s * 18), x + Math.max(s * 3.4, s * 18), -5.2, -1); oldTree(p, x + s * 13, -3, 7.2, 2.4, 8); }
    motorbikes(p, x + 5, x + 9, -3, 3);
    stand('aunty', x - 6, -3, 0.4);
    stand('kid', x - 4.8, -2.6, -1);
  }
};
export const staffQuartersA = quarters(GREY, 121, [[0, 'Staff block 1']]);
export const staffQuartersB = quarters(GREY, 122, [[-24.5, 'Staff block 3'], [24.5, 'Staff block 2']]);
export const staffQuartersC = quarters(SUN, 123, [[0, 'Staff block 4']]);

const girls = (n: number): Builder => (p) => {
  const r = dice(130 + n), stand = person(p);
  p.dust = 0.14;
  flats(p, r, PINK, 0, -8.6, 54, 4, `Girls hostel ${n}`, 0xa84a5e);
  lay(p, -1.6, 1.6, -5.6, 0, SAND, 0.09);
  for (const s of SIDES) { lawn(p, Math.min(s * 3.4, s * 28), Math.max(s * 3.4, s * 28), -5.6, -1); oldTree(p, s * 12, -3.3, 7.2, 2.4, 8); oldTree(p, s * 23, -3.3, 7.6, 2.6, 8); bed(p, Math.min(s * 4, s * 8), Math.max(s * 4, s * 8), -2.6, -1.6, 0.5, 0xe2558c, 0x5c8438); }
  cycles(p, 14, 20, -3.2, 7);
  stand('student', -2.6, -2.4, 0.5); stand('student', -1.5, -2, -0.9); stand('aunty', 3, -4.6, 0.2);
};
export const girlsHostel1 = girls(1), girlsHostel2 = girls(2);

/** Two long blocks that look at each other over the boys' volleyball court. */
export const boysHostels: Builder = (p) => {
  const k = p.house, r = dice(141), L = 60, B = -70, V = 2.2, c = SKY;
  p.dust = 0.2;
  const T = wing(p, c, { x: -18.4, z: -8, t: 1 }, L, { floors: 4, deep: 8, wide: V, rooms: 6, back: 1, rail: 'wall' });
  wing(p, c, { x: 18.4, z: B + 2, t: 3 }, L, { floors: 4, deep: 8, wide: V, rooms: 6, back: 1, rail: 'wall' });
  for (const s of SIDES) {
    // Washing over the railings that look into the yard.
    for (let f = 1; f < 4; f++) for (let z = B + 4; z < -10; z += 2.1) if (r() < 0.32) many(k, CLOTHES[Math.floor(r() * 7)], [[Math.min(s * 16.24, s * 16.1), Math.max(s * 16.24, s * 16.1), F + f * ST + 0.3, F + f * ST + 1, z - 0.45, z + 0.45]], s > 0 ? 'rtkf' : 'ltkf');
    tanks(k, [[s * 22, -14], [s * 22, -16.5], [s * 22, B + 8], [s * 22, B + 10.5]], T + 0.3);
    nameBoard(k, front(s * 22, -7.86), 0, F + 2 * ST - 0.3, 0, 6.6, 0.9, 0x23467f, board(`Boys hostel ${s > 0 ? 2 : 1}`, '#ffffff', '#23467f'));
    rain(p, r, s * 22 - 4, s * 22 + 4, -7.86, T);
  }
  // The court: net, lines, a tyre swing in the old tree.
  lay(p, -6, 6, -44, -24, 0xb98a5a, 0.1);
  court(p, 0, -34, 9, 18);
  for (const x of [-5, 5]) { p.yard.bar([x, -0.2, -34], [x, 2.6, -34], 0.06, 0x3a3f46, 6); post(p, x, -34, 0.2, 2.6); }
  for (const h of [1.6, 1.95, 2.3]) p.yard.bar([-5, h, -34], [5, h, -34], 0.015, 0xf4f1ea, 3);
  for (let x = -5; x <= 5; x += 0.8) p.yard.bar([x, 1.6, -34], [x, 2.3, -34], 0.012, 0xf4f1ea, 3);
  oldTree(p, 0, -58, 10, 4, 8);
  oldTree(p, 0, -13, 8.6, 3.2, 8);
  motorbikes(p, -12, -5, -5, 6);
  cycles(p, 5, 12, -4.6, 7);
  for (const x of [-8.6, 8.6]) bench(p, x, -50);
  const stand = person(p);
  stand('student', -2, -29, Math.PI); stand('student', 2, -27, Math.PI); stand('student', -1, -38, 0); stand('student', 2.4, -41, 0); stand('student', -8.2, -48.6, 0.6);
};

/** A hostel round its own yard: a long front with a gate in it, and three sides behind. */
const square = (n: number, c: Paint, w: number, d: number): Builder => (p) => {
  const k = p.house, r = dice(150 + n), X = w / 2, V = 2.2, Z = -7, zw = Z - V, side = d - 12;
  p.dust = 0.18;
  const T = wing(p, c, front(-X, zw), w, { floors: 4, deep: 7, wide: V, rooms: 4, back: 1, rail: 'wall', open: [[X - 2, X + 2]] });
  for (const s of SIDES) hall(p, c, [Math.min(s * X, s * (X - 7)), Math.max(s * X, s * (X - 7)), zw - 7 - side, zw - 7], 4, [0, s > 0 ? 5 : 4, 0, s > 0 ? 4 : 5], { size: [1.5, 1.3] });
  flight(p, front(0, zw), 0, 3.2, V + 0.1);
  bigDoor(k, front(0, zw), 0, F, 2.4, 2.4, 0.05, c);
  nameBoard(k, front(0, Z + 0.12), 0, F + ST - 0.9, 0, 7, 0.9, c.band, board(`Boys hostel ${n}`, '#ffffff', `#${c.band.toString(16).padStart(6, '0')}`));
  tanks(k, [[-X + 3, zw - 5], [-X + 5.5, zw - 5], [X - 3, zw - 5]], T + 0.3);
  washing(p, r, -X, X, Z, 4);
  rain(p, r, -X, X, Z + 0.12, T + 0.6);
  lay(p, -1.7, 1.7, Z + 2, 0, SAND, 0.09);
  for (const s of SIDES) { lawn(p, Math.min(s * 3.4, s * (X - 1)), Math.max(s * 3.4, s * (X - 1)), -4.6, -0.8); oldTree(p, s * (X - 6), -2.7, 7, 2.2, 8); }
  motorbikes(p, 4, 9, -2.6, 4);
  oldTree(p, 0, zw - 7 - side * 0.6, 9, 3.2, 8);
  const stand = person(p);
  stand('student', -4.6, -2.2, 0.4); stand('student', -5.8, -2.4, 1.2); stand('student', 2.6, -3.6, 0);
};
export const boysHostel3 = square(3, SUN, 40, 30), boysHostel4 = square(4, SKY, 48, 36);

// ---- The doctors' houses ----

/** Six small houses in two rows with their gardens: x, the front wall's z, colours. */
const HOUSES: readonly (readonly [x: number, z: number, wall: number, band: number])[] = [[-22, -8, 0xf4ead0, 0x9c342c], [0, -8, 0xdfe8dc, 0x2f6b52], [22, -8, 0xf3d9c4, 0x8a4a33], [-22, -33, 0xd9e4ea, 0x2f5d85], [0, -33, 0xf1e0a8, 0x8a5a2a], [22, -33, 0xf0d3da, 0x8a3f5a]];
export const doctorsHouses: Builder = (p, s) => {
  const k = p.house, y = p.yard;
  p.dust = 0.1;
  HOUSES.forEach(([x, z, wall, band], i) => {
    const c: Paint = { wall, trim: 0xfbf5e6, band, post: 0xfbf5e6, rail: band, door: 0x6e452b }, H = 3.7;
    apart(p, s, x - 6, x + 6, z - 10, z, () => {
      hall(p, c, [x - 5.5, x + 5.5, z - 10, z - 1.8], 1, [0, 2, 2, 2], { h: H, roof: false });
      const f = front(x, z - 1.8);
      for (const q of SIDES) win(k, f, q * 3.4, F + 0.9, 1.8, 1.5, c);
      door(k, f, 0, F, c, 1.2);
      many(k, 0xcbb994, [[x - 5.5, x + 5.5, p.deep, F, z - 1.8, z]], 'ftlr');
      block(p, x - 5.5, x + 5.5, z - 1.8, z, 2.4);
      for (const q of [-5.2, -1.8, 1.8, 5.2]) k.bar([x + q, F, z - 0.2], [x + q, H, z - 0.2], 0.12, c.post, 8);
      tiles(k, [x - 6.3, x + 6.3, z - 10.8, z + 0.6], H, 2.5);
      flight(p, f, 0, 2, 1.85);
      put(p, 'drip', x, H - 0.5, z - 1.68, 10, 0.8);
      put(p, 'damp', x + 5.57, 0.6, z - 6, 8, 1, { face: 'left' });
    });
    // A low hedge, a gate in it, flowers, and a car at every other house.
    const g = z + 6;
    for (const q of SIDES) { bed(p, x + Math.min(q * 1.6, q * 9), x + Math.max(q * 1.6, q * 9), g - 0.35, g + 0.35, 0.8, undefined, 0x4a8038); bed(p, x + q * 4.4 - 2, x + q * 4.4 + 2, z + 2.1, z + 2.9, 0.5, CLOTHES[(i * 2 + (q > 0 ? 1 : 0)) % 7], 0x5c8438); }
    lay(p, x - 0.9, x + 0.9, z + 1.6, g, SAND, 0.09);
    oldTree(p, x - 8.4, z - 1 - (i % 2) * 5, 6.6 + (i % 3) * 0.5, 2, 8);
    if (i % 2 === 0) officeCar(p, x + 8.3, z - 3, 0, { tint: [0xe8e4da, 0x3d6fa8, 0x8a2f33][i / 2] });
    else if (i < 5) round(p, x + 8.4, z - 3, 1.4, 0x87994f, 0.12);
  });
  signPost(p, 11, -0.9, 5, 'Doctors colony');
  y.ball([0.3, 0.3, 0.3], 0xd8433c, [3.4, 0.15, -4.4], undefined, 8);
  const stand = person(p);
  stand('kid', 3, -3.8, 2); stand('kid', 4.6, -4.8, -1.2); stand('grandmother', -18, -4.6, 0.3); stand('doctor', 20.6, -26.4, 0.4);
};
