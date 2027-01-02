import * as THREE from 'three';
import { text } from '../police/kit';
import { block, post } from '../police/stations';
import { auto, lawn, put, SAND, signPost, stall, TAR, weed } from './campusParts';
import { gate } from './campusGround';
import { front, person } from './collegeBlocks';
import { rain } from './emergency';
import { bed, bench, fence, many, nameBoard as boardAt, solar, tanks, Wall, type Box } from './hospitalParts';
import { apart, moved, park } from './level';
import { officeCar, oldTree, palm, roundBed, van } from './officeParts';
import { board, hull, SIDES, slab, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';
import { bigDoor, F, flight, hall, lay, motorbikes, nameBoard, shed, ST, tiles, wing, type Look as Paint } from './schoolParts';
import { dice } from './wear';

// The rest of the hospital (Hospital Side, step 6): the children's block, mind care, isolation, the
// mortuary, the kitchen with the staff's parking, the family rest house, the medicine shops and
// gate E. Plots: x to the right from the road in front, z 0 at that road.

const BLUE = 0x1f3f9a, SIGN = '#1f3f9a', PALE = 0xf7efda, STEEL = 0xaeb4bc, CONCRETE = 0xb0a48f, TOYS = [0xe2558c, 0xf2b632, 0x3d8fd6, 0x2f9e6b, 0xd8433c, 0x8a4fb0];
/** The walls of the hospital, as at the main block. */
const H: Paint = { wall: 0xf0e3bf, trim: PALE, band: 0x8a2f33, post: PALE, rail: 0xd8928c, door: 0x3f7f78 };

const name = (p: CivicPlan, x: number, y: number, z: number, w: number, words: string | string[], h = 0.95): void => nameBoard(p.house, front(x, z), 0, y, 0, w, h, BLUE, board(words, '#ffffff', SIGN));

/** A giraffe of painted concrete, taller than the porch. */
function giraffe(p: CivicPlan, x: number, z: number): void {
  const y = p.yard, t = 0xf2b632, d = 0x8a4a22;
  for (const a of SIDES) for (const b of SIDES) y.bar([x + a * 0.32, 0, z + b * 0.9], [x + a * 0.32, 2.3, z + b * 0.75], 0.13, t, 8);
  y.ball([1.1, 1.1, 2.5], t, [x, 2.6, z], undefined, 14).bar([x, 2.8, z + 0.9], [x, 5.6, z + 1.9], 0.24, t, 9).ball([0.5, 0.55, 1.1], t, [x, 5.8, z + 2.2], undefined, 10);
  for (const a of SIDES) y.bar([x + a * 0.13, 6, z + 1.95], [x + a * 0.16, 6.45, z + 1.9], 0.04, d, 5).ball([0.14, 0.14, 0.14], d, [x + a * 0.16, 6.5, z + 1.9], undefined, 6).ball([0.1, 0.12, 0.1], 0x1f1a18, [x + a * 0.24, 5.92, z + 2.35], undefined, 6);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, q = -0.9 + (i % 6) * 0.36, c = Math.sqrt(1 - (q / 1.28) ** 2) * 0.53; y.ball([0.34, 0.34, 0.34], d, [x + Math.cos(a) * c, 2.6 + Math.sin(a) * c, z + q], undefined, 6); }
  for (let i = 0; i < 5; i++) y.ball([0.3, 0.26, 0.26], d, [x + (i % 2 ? 0.12 : -0.12), 3.3 + i * 0.5, z + 1.1 + i * 0.18], undefined, 6);
  block(p, x - 0.6, x + 0.6, z - 1.2, z + 1.2, 3);
}

export const childrensBlock: Builder = (p) => {
  const k = p.house, r = dice(101), T = F + 3 * ST, c = H;
  p.dust = 0.1;
  hall(p, { ...c, band: 0x3d8fd6 }, [-27, 27, -35, -14], 3, [0, 4, 10, 4]);
  const w = new Wall(k, 'front', -14);
  // Every window in its own toy colour.
  for (let f = 0; f < 3; f++) for (let i = 0; i < 10; i++) { const x = -24.3 + i * 5.4; if (f === 0 && Math.abs(x) < 5.5) continue; w.row(x - 2, x + 2, 1, F + f * ST + 1, 2.1, 1.6, TOYS[(i + f * 2) % 6]); }
  // A rainbow over the door.
  for (let i = 0; i < 5; i++) k.add(new THREE.TorusGeometry(5.6 - i * 0.5, 0.25, 6, 22, Math.PI), TOYS[[4, 1, 3, 2, 5][i]], [0, F, -13.3]);
  bigDoor(k, front(0, -14), 0, F, 2.8, 2.5, 0.1, c);
  flight(p, front(0, -14), 0, 5, 0.4);
  name(p, 0, T + 1, -13.9, 15, ['Pillala ward', 'Children’s block'], 1.9);
  solar(k, 8, 25, -22, T + 0.3, 4);
  tanks(k, [[-23, -31], [-20.6, -31]], T + 0.3);
  // Building blocks as big as a cow.
  [[-10.4, 'A', 0], [-8.5, 'B', 1], [-9.4, 'C', 2]].forEach(([x, l, i]) => { const up = i === 2 ? 2.7 : 0.9, n = i as number; p.yard.box(1.75, 1.75, 1.75, TOYS[n * 2], [x as number, up, -9], [0, 0, 0], 0.06).sign(1.3, 1.3, [x as number, up, -8.1], [0, 0, 0], TOYS[n * 2], text(l as string, '#ffffff', { back: `#${TOYS[n * 2].toString(16).padStart(6, '0')}`, fill: 0.9, round: 0 })); });
  block(p, -11.3, -7.6, -9.9, -8.1, 3.5);
  giraffe(p, 11, -9);
  rain(p, r, -27, -7, -13.87, T); rain(p, r, 7, 27, -13.87, T);
  lay(p, -3, 3, -11, 0, SAND, 0.09);
  for (const s of SIDES) { lawn(p, Math.min(s * 14, s * 30), Math.max(s * 14, s * 30), -10, -2); oldTree(p, s * 18, -6, 8.2, 3, 8); oldTree(p, s * 27, -6, 7.8, 2.8, 8); bench(p, s * 22.5, -6); }
  const stand = person(p);
  stand('kid', -6.4, -7, 2.6); stand('kid', 9.4, -5.6, 2.8); stand('kid', 12.4, -5.4, 3.4); stand('aunty', -3.6, -8, 0.5); stand('doctor', 2, -7.4, 0.2); stand('grandmother', 22, -5, 0.3); stand('uncle', 9, -6.4, 0.8);
};

export const mindCare: Builder = (p) => {
  const k = p.house, r = dice(102), c: Paint = { ...H, band: 0x6f8f86, door: 0x4f7a72 };
  p.dust = 0.12;
  const T = wing(p, c, front(-20, -16), 40, { floors: 1, deep: 8, wide: 3, rooms: 5, bays: 11, back: 2, rail: 'wall', arch: true, open: [[16.4, 23.6]], roof: false });
  tiles(k, [-21.2, 21.2, -25.2, -11.8], T, 3.4);
  name(p, 0, T - 0.1, -11.9, 8, 'Mind care ward');
  flight(p, front(0, -16), 0, 3.4, 3.1);
  rain(p, r, -20, 20, -12.94, T);
  for (const s of SIDES) { lawn(p, Math.min(s * 3, s * 22), Math.max(s * 3, s * 22), -9.4, -1.6); roundBed(p, s * 12, -5.5, 1.8); palm(p, s * 19, -5.4, 7.6, s); bench(p, s * 7, -5.5); oldTree(p, s * 16, -4, 6.8, 2.3, 8); }
  const stand = person(p);
  stand('uncle', 6.4, -4.6, 0.2); stand('doctor', 7.9, -4.3, -0.9); stand('grandmother', -12.4, -2.6, 2.9);
};

export const isolation: Builder = (p) => {
  const k = p.house, r = dice(103), c: Paint = { ...H, band: 0xb58a2a, rail: 0xd2b04c };
  p.dust = 0.2;
  const T = wing(p, c, front(-24, -13), 48, { floors: 2, deep: 9, rooms: 6, back: 2, rail: 'wall', open: [[22, 26]] });
  flight(p, front(0, -13), 0, 3.2, 2.4);
  nameBoard(k, front(0, -10.4), 0, T - 3.5, 0, 8, 0.95, BLUE, board('Isolation ward', '#ffffff', SIGN));
  tanks(k, [[-20, -19], [-17.6, -19]], T + 0.3);
  rain(p, r, -24, 24, -10.47, T);
  put(p, 'brick', 24.14, 4.6, -18, 2.6, 1.8, { face: 'left' });
  // A yellow line of boards: keep your distance.
  p.yard.sign(4.4, 1.1, [-7, 1.5, -4.9], [0, 0, 0], 0xf2c230, text(['MASK PETTUKONDI', 'WEAR A MASK'], '#1f1f23', { back: '#f2c230', fill: 0.8, round: 0 })).box(4.5, 1.2, 0.08, 0xf2c230, [-7, 1.5, -4.97], undefined, 0);
  for (const x of [-8.9, -5.1]) { p.yard.bar([x, -0.2, -5.1], [x, 2, -5.1], 0.05, 0x3a3f46, 5); post(p, x, -5.1, 0.2, 2); }
  for (const s of SIDES) { lawn(p, Math.min(s * 11, s * 26), Math.max(s * 11, s * 26), -7.6, -1.4); oldTree(p, s * 15, -4.5, 7.8, 2.8, 8); oldTree(p, s * 23, -4.5, 8, 2.9, 8); }
  lay(p, -2, 2, -9, 0, SAND, 0.09);
  const stand = person(p);
  stand('doctor', 2.8, -6, 0.3); stand('aunty', 4.2, -2.6, 3.4);
};

export const mortuary: Builder = (p) => {
  const k = p.house, r = dice(104), c: Paint = { ...H, wall: 0xd9d2bf, band: 0x5b5f66, door: 0x4a4f56 };
  p.dust = 0.24;
  const T = 4.2;
  hall(p, c, [-12, 9, -21, -10], 1, [0, 2, 3, 2], { h: T });
  new Wall(k, 'front', -10).row(-11, -4, 2, 2.3, 1.6, 0.9, c.trim).row(3, 8, 1, 2.3, 1.6, 0.9, c.trim);
  many(k, c.door, [[-2.2, 2.2, 0, 3, -10, -9.9]], 'flrt');
  many(k, 0x6b7178, [[-0.05, 0.05, 0, 3, -9.9, -9.86]], 'f');
  slab(p, -3, 3, -10, -6.4, 3.3, 0.24, c.band);
  for (const x of [-2.7, 2.7]) { k.bar([x, p.deep, -6.8], [x, 3.3, -6.8], 0.1, c.trim, 8); post(p, x, -6.8, 0.24, 3.3); }
  boardAt(p, 0, 3.9, -6.2, 5.6, 0.8, 'Mortuary', '#ffffff', 0x3a3f46);
  rain(p, r, -12, 9, -9.87, T);
  put(p, 'crack', 6, 2, -9.85, 1.4, 2.4);
  weed(k, -8, T + 0.9, -10, 1.2);
  van(p, 12.6, -8, 0, 0xe8e6df, 0x3a3f46);
  lay(p, -3.4, 3.4, -6.4, 0, TAR, 0.09);
  oldTree(p, -11, -4, 9.6, 3.8, 8);
  const stand = person(p);
  stand('uncle', -6.6, -3, 0.6); stand('grandmother', -5.4, -2.7, -0.8);
};

/** The staff's parking beside the kitchen: bays on both sides of a lane. */
const S0 = 14, SN = 12, SW = 3.4;
export const kitchen: Builder = (p, s) => {
  const k = p.house, y = p.yard, r = dice(105), c = H, T = 5;
  p.dust = 0.18;
  // The land falls here, so each house stands at its own height.
  apart(p, s, -54, -24, -28, -12, () => {
    hall(p, c, [-54, -24, -28, -12], 1, [0, 3, 5, 0], { h: T, roof: false });
    // A saw-tooth roof of tin, with two chimneys that were white once.
    const tooth = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(6, 0), new THREE.Vector2(0, 2.2)]);
    for (let i = 0; i < 5; i++) k.add(new THREE.ExtrudeGeometry(tooth, { depth: 16.8, bevelEnabled: false }), i % 2 ? 0x8f8a80 : 0xa9683c, [-54 + i * 6, T, -28.4]);
    for (const x of [-49, -43]) k.drum(0.5, 7, 0xd9d2bf, [x, T + 3, -24], 'y', 0.75, 12).drum(0.56, 0.9, 0x3a3430, [x, T + 6.2, -24], 'y', undefined, 12);
    const w = new Wall(k, 'front', -12);
    w.row(-53, -42.6, 2, 1.6, 2.6, 1.7, c.trim).row(-35.4, -25, 2, 1.6, 2.6, 1.7, c.trim);
    many(k, 0x3a4148, [[-41.4, -36.6, 0, 3.4, -12, -11.94]], 'f');
    name(p, -39, 3.7, -11.8, 6, 'Kitchen');
    rain(p, r, -54, -24, -11.87, T);
  });
  // Pots you could bathe in.
  for (const [i, x] of [-46.4, -44.6, -33.4].entries()) y.drum(0.8, 0.9, i === 1 ? 0xb5763a : 0xc8ccd2, [x, 0.5, -10.4], 'y', 0.66, 14).drum(0.86, 0.08, 0x8d949c, [x, 0.96, -10.4], 'y', undefined, 14);
  for (const [a, b] of [[-47.4, -43.8], [-34.2, -32.6]]) block(p, a, b, -11.2, -9.6, 1);
  // The laundry: sheets on lines.
  apart(p, s, -22, -10, -28, -18, () => {
    hull(p, -22, -10, -28, -18, 0, 4, c.wall);
    slab(p, -22.5, -9.5, -28.5, -17.5, 4, 0.24, c.band);
    new Wall(k, 'front', -18).row(-21.4, -17.6, 1, 1.3, 2, 1.5, c.trim).door(-13, 2, 2.4, c.trim, 0.1);
    name(p, -16, 4.3, -17.8, 5.4, 'Laundry', 0.8);
  });
  for (const z of [-14.6, -11.8, -9]) {
    for (const x of [-22, -10]) { y.bar([x, -0.2, z], [x, 2.2, z], 0.05, 0x6b5a48, 5); post(p, x, z, 0.16, 2.2); }
    y.bar([-22, 2.1, z], [-10, 2.1, z], 0.015, 0x1d1d20, 4);
    many(y, WHITE, Array.from({ length: 5 }, (_, i): Box => [-21.4 + i * 2.25, -19.6 + i * 2.25, 0.65 + r() * 0.2, 2.1, z - 0.015, z + 0.015]), 'fk');
  }
  // Oxygen in three tall tanks behind a cage.
  apart(p, s, -6, 6, -24, -20, () => {
    for (const [i, x] of [-4, 0, 4].entries()) {
      k.drum(1.45, 6.4, 0xf4f6f8, [x, 4, -22], 'y', undefined, 20).add(new THREE.SphereGeometry(1.45, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1), 0xf4f6f8, [x, 7.2, -22]).drum(1.49, 0.4, 0x3d8fd6, [x, 5.6, -22], 'y', undefined, 20);
      for (const q of SIDES) k.bar([x + q * 1, p.deep, -21.2], [x + q * 1, 1, -21.2], 0.12, STEEL, 6).bar([x + q * 1, p.deep, -22.8], [x + q * 1, 1, -22.8], 0.12, STEEL, 6);
      if (i) k.bar([x - 4, 1.2, -20.4], [x, 1.2, -20.4], 0.09, 0x3d8fd6, 6);
    }
    block(p, -6, 6, -24, -20, 8);
    boardAt(p, 0, 2.6, -19.9, 5, 0.8, 'Oxygen', '#ffffff', BLUE);
  });
  // Parking for the staff.
  lay(p, S0, S0 + SN * SW, -28, -2, TAR, 0.09);
  const lines: Box[] = [];
  for (let i = 0; i <= SN; i++) { const x = S0 + i * SW; for (const a of [-27.8, -25.2, -7.4, -4.8]) lines.push([x - 0.06, x + 0.06, 0, 0.14, a, a + 2.5]); }
  many(y, 0xd9d4c6, lines, 't');
  for (const [i, row, tint] of [[1, 1, 0xe8e4da], [0, -1, 0xc9563f], [9, -1, 0x8d949c]] as const) officeCar(p, S0 + (i + 0.5) * SW, row > 0 ? -4.8 : -25.2, row > 0 ? 2 : 0, { tint });
  park(p, 'car', S0 + 4.5 * SW, -4.8, Math.PI);
  park(p, 'suv', S0 + 5.5 * SW, -25.2);
  motorbikes(p, S0 + 7.3 * SW, S0 + 11.6 * SW, -4, 9);
  signPost(p, 10.6, -3, 4.2, 'Staff parking');
  for (let i = 0; i < 12; i++) put(p, 'oil', S0 + 2 + r() * (SN * SW - 4), 0.14, -26 + r() * 22, 1 + r(), 0.9, { face: 'up', turn: r() * 6, yard: true });
  for (const x of [-52, -29]) oldTree(p, x, -4.6, 8.4, 3.2, 8);
  const stand = person(p);
  stand('shopkeeper', -42, -9.4, 0.4); stand('aunty', -16.4, -8, 0.2); stand('driver', 36, -8, 0.6);
};

export const restHouse: Builder = (p) => {
  const k = p.house, r = dice(106), c: Paint = { ...H, band: 0x2f6b52, rail: 0x2f6b52, door: 0x6e452b };
  p.dust = 0.14;
  const T = wing(p, c, front(-28, -14), 38, { floors: 2, deep: 10, wide: 2.8, rooms: 5, back: 2, rail: 'bars', open: [[16.6, 21.4]], roof: false });
  tiles(k, [-29.2, 11.2, -25.2, -10], T, 3.8);
  flight(p, front(-9, -14), 0, 3.6, 2.9);
  nameBoard(k, front(-9, -11), 0, F + ST - 0.5, 0, 9, 0.95, BLUE, board('Family rest house', '#ffffff', SIGN));
  rain(p, r, -28, 10, -11.05, T - 0.3);
  // The canteen beside it.
  shed(p, 13, 29, -25, -11, 3.9, 0x2f6b52);
  lay(p, 13, 29, -25, -11, CONCRETE, 0.1);
  many(p.yard, 0x5c7f9a, [[14.5, 27.5, 0, 1.05, -23.8, -22.8]]);
  block(p, 14.5, 27.5, -23.8, -22.8, 1.1);
  for (let i = 0; i < 4; i++) { const x = 17 + (i % 2) * 7.6, z = -14 - Math.floor(i / 2) * 4.2; many(p.yard, 0xc9a06a, [[x - 1.2, x + 1.2, 0.7, 0.78, z - 0.4, z + 0.4], [x - 1.2, x + 1.2, 0.38, 0.44, z - 0.95, z - 0.65], [x - 1.2, x + 1.2, 0.38, 0.44, z + 0.65, z + 0.95]]); many(p.yard, 0x4a4f56, [[x - 1, x - 0.92, -0.1, 0.7, z - 0.8, z + 0.8], [x + 0.92, x + 1, -0.1, 0.7, z - 0.8, z + 0.8]], 'fklr'); }
  p.yard.sign(6, 1, [21, 3, -10.9], [0, 0, 0], 0xb3202a, board('Amma Bhojanam', '#ffe9a8', '#b3202a'));
  for (const s of SIDES) { lawn(p, -9 + Math.min(s * 3, s * 19), -9 + Math.max(s * 3, s * 19), -8, -1.6); oldTree(p, -9 + s * 14, -4.8, 8.6, 3.3, 8); bench(p, -9 + s * 7, -4.8); bed(p, -9 + Math.min(s * 4, s * 11), -9 + Math.max(s * 4, s * 11), -2.9, -2, 0.5, 0xf2b632, 0x5c8438); }
  const stand = person(p);
  stand('grandmother', -2, -3.8, 0.3); stand('uncle', -0.9, -3.9, -0.6); stand('shopkeeper', 21, -24.4, 0); stand('aunty', 20, -21.8, 3); stand('uncle', 16.6, -12.6, 3.1);
};

/** Half the length of the row, and the shops with their boards; the names are made up. */
export const SHOP_X = 27;
export const SHOPS: readonly [string, number][] = [['Bujji Medicals', 0x2f9e6b], ['Chukka Tiffins', 0xe08a2a], ['Gavva Medical Stores', 0x2f6fb0], ['Kobbari Juice', 0x6fae3a], ['Nidra Medicals', 0xc62f2c], ['Xerox Babai', 0x8a4fb0], ['Malle Flowers', 0xe2558c], ['Irani Chai', 0xb5582f]];
export const medicineShops: Builder = (p) => {
  const k = p.house, r = dice(107), X = SHOP_X, n = SHOPS.length, w = (X * 2) / n, Z = -7, T = 3.8;
  p.dust = 0.2;
  hull(p, -X, X, -19, Z, 0, T, 0xe9d9b6);
  many(k, 0xd9ccb0, [[-X, X, T, T + 0.3, -19, Z + 0.1]]);
  new Wall(k, 'back', -19).row(-X, X, n, 1.6, 1.2, 1.1, PALE);
  SHOPS.forEach(([words, tint], i) => {
    const a = -X + i * w, b = a + w, m = (a + b) / 2, open = i !== 5;
    many(k, PALE, [[a, a + 0.3, 0, T, Z, Z + 0.12], [b - 0.3, b, 0, T, Z, Z + 0.12]], 'flr');
    many(k, open ? 0x2a2420 : 0x8d949c, [[a + 0.3, b - 0.3, 0.05, 2.7, Z, Z + 0.04]], 'f');
    if (open) {
      // Shelves with boxes, a counter and a cloth against the sun.
      for (let s = 0; s < 3; s++) for (let q = 0; q < 7; q++) many(k, TOYS[(i + s * 2 + q) % 6], [[a + 0.5 + q * 0.82, a + 1.1 + q * 0.82, 1.25 + s * 0.45, 1.25 + s * 0.45 + 0.22 + r() * 0.12, Z + 0.04, Z + 0.14]], 'ft');
      many(k, 0xc9ced4, [[a + 0.6, b - 2, p.deep, 1, Z + 0.3, Z + 0.9]], 'flrt');
      k.box(w - 0.3, 0.05, 2.4, tint, [m, 2.72, Z + 1.25], [0.2, 0, 0], 0);
    } else for (let q = 0; q < 9; q++) many(k, 0x767d85, [[a + 0.3, b - 0.3, 0.3 + q * 0.28, 0.34 + q * 0.28, Z + 0.04, Z + 0.07]], 'f');
    many(k, tint, [[a + 0.15, b - 0.15, 2.95, 4.5, Z + 0.12, Z + 0.3]], 'flrtk');
    k.sign(w - 0.6, 1.3, [m, 3.72, Z + 0.34], [0, 0, 0], tint, board(words, '#ffffff', `#${tint.toString(16).padStart(6, '0')}`));
  });
  put(p, 'drip', -10, 3.4, Z + 0.15, 6, 0.6);
  for (const x of [-16, 9]) { bench(p, x, -3.4); oldTree(p, x + 5, -2.6, 7.4, 2.3, 8); }
  motorbikes(p, -8, 6, -2.6, 8);
  park(p, 'auto', 20, -2.8, Math.PI / 2);
  const stand = person(p);
  [0, 1, 2, 3, 4].forEach((i) => stand('shopkeeper', -X + (i + 0.72) * w, Z + 0.5, 0));
  stand('uncle', -24, -4.4, 3); stand('aunty', -10, -4.5, 3.3); stand('student', 24, -4.6, 3.1); stand('uncle', -15, -2.6, 0.2);
};

/** Gate E in the south, and what waits beside it. */
export const GATE_E = { id: 'E', x: 0, wide: 9, name: 'Gate E', way: 'In, out' } as const;
export const RANK_E = { x: 13.4, z: -3.2, turn: 0.3 } as const;
export const southWall: Builder = (p, s) => {
  const [w, d] = s.plot, y = p.yard, r = dice(108), WALL = -6.5;
  p.dust = 0.16;
  hull(p, 7, 10.4, -12, -8.6, 0, 2.8, H.wall);
  slab(p, 6.5, 10.9, -12.5, -8.1, 2.8, 0.22, H.band);
  new Wall(p.house, 'front', -8.6).row(7.4, 10, 1, 1.1, 1.7, 1.1, PALE, { shade: false });
  moved(p, 0, WALL, () => {
    fence(p, [w, d + WALL], [[GATE_E.x, GATE_E.wide]], { wall: 0xe4d2b0, trim: PALE, pier: BLUE, lamp: WHITE, rail: 0x3c4149, gap: 0.6 }, false);
    gate(p, GATE_E, w);
    for (let x = -w / 2 + 1; x < w / 2 - 2; x += 2.8) if (Math.abs(x + 1.4) > 6.4) { put(p, 'damp', x + 1.4, 0.34, -0.23, 2.8, 0.62, { flip: r() < 0.5, yard: true }); if (r() < 0.4) put(p, 'posters', x + 1.4, 0.41, -0.2, 2.2, 0.68, { yard: true }); }
    for (let i = 0; i < 10; i++) { const x = 8 + r() * 14; put(p, 'litter', x * (i % 2 ? 1 : -1), 0.08, 1 + r() * 4, 2, 1.4, { face: 'up', turn: r() * 6, yard: true }); }
    for (let i = 0; i < 10; i++) weed(y, (i % 2 ? 1 : -1) * (7 + r() * 15), 0, 0.15, 0.5 + r() * 0.5);
  });
  stall(p, -12, -2.9, 'South Gate Chai', 0x2f9e6b, [{ who: 'teaSeller' }, { who: 'uncle' }, { who: 'driver' }]);
  auto(p, 17.4, -3.2, 0);
  oldTree(p, -18, -10, 8.8, 3, 8); oldTree(p, 18, -10, 8.4, 2.8, 8);
  const stand = person(p);
  stand('driver', 15.6, -1.4, 0.4); stand('constable', 6.2, -5.4, 0.3);
};
