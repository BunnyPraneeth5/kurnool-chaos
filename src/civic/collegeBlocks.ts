import * as THREE from 'three';
import type { Look as Person } from '../people/figure';
import { text } from '../police/kit';
import { post } from '../police/stations';
import { park } from './level';
import { lawn, put, SAND, signPost, TAR, weed } from './campusParts';
import { rain } from './emergency';
import { bed, bench, many, solar, Wall, type Box } from './hospitalParts';
import { C } from './medicalCollege';
import { drumHouse, lampPost, officeCar, oldTree, roundWindows } from './officeParts';
import { board, hull, SIDES, slab, windows } from './parts';
import type { Builder, CivicPlan } from './plans';
import { bigDoor, F, flight, hall, lay, motorbikes, nameBoard, porch, round, shed, ST, stairs, tiles, wing, type Look as Paint, type Side } from './schoolParts';
import { dice } from './wear';

// The college behind its front (Hospital Side, step 5): lecture halls, anatomy, labs, the student
// centre, the reading room, the sports centre with its pool, the sports ground and the parking.
// Plots: x to the right from the road in front, z 0 at that road.

const RED = '#7d2f2c', BOARD = 0x7d2f2c, CONCRETE = 0xb0a48f, STEEL = 0xaeb4bc, WOOD = 0x8a5a36;
/** The older houses of the college: yellow walls, green doors. */
export const OLD: Paint = { wall: 0xe9d6a4, trim: 0xf5ecd2, band: 0x8a4a33, post: 0xf5ecd2, rail: 0x8a4a33, door: 0x3f6b5a };

export const person = (p: CivicPlan) => (who: Person['who'], x: number, z: number, turn: number): void => { p.people.push({ look: { who }, x, z, turn }); };
export const front = (x: number, z: number): Side => ({ x, z, t: 0 });
/** A table with a bench on both sides. */
function table(p: CivicPlan, x: number, z: number, tint: number): void {
  many(p.yard, tint, [[x - 0.9, x + 0.9, 0.7, 0.78, z - 0.4, z + 0.4]]);
  many(p.yard, WOOD, SIDES.map((s): Box => [x - 0.9, x + 0.9, 0.38, 0.44, z + s * 0.8 - 0.15, z + s * 0.8 + 0.15]));
  many(p.yard, 0x4a4f56, SIDES.flatMap((s): Box[] => [[x + s * 0.7 - 0.04, x + s * 0.7 + 0.04, -0.1, 0.7, z - 0.3, z + 0.3], [x + s * 0.7 - 0.04, x + s * 0.7 + 0.04, -0.1, 0.38, z - 0.85, z + 0.85]]), 'fklr');
}

export const lectureHalls: Builder = (p) => {
  const k = p.house, r = dice(61), R = 10, Z = -18, H = 7.6, c = { wall: C.wall, trim: C.trim, band: C.band };
  p.dust = 0.12;
  hall(p, C, [-23, 23, -42, -30], 2, [0, 3, 8, 3]);
  for (const s of SIDES) {
    const x = s * 13.4;
    drumHouse(p, x, Z, R, H, c);
    roundWindows(p, x, Z, R, -1.25, 1.25, 7, 1.4, 1.5, 2, c);
    // A stepped roof with a lantern of glass.
    k.drum(R - 1.6, 1.1, C.wall, [x, H + 0.7, Z], 'y', R - 0.4, 28).drum(R - 4.4, 1.1, C.trim, [x, H + 1.7, Z], 'y', R - 1.8, 24).drum(3.4, 1.5, 'pane', [x, H + 2.9, Z], 'y', undefined, 16).drum(1, 1, C.band, [x, H + 4.1, Z], 'y', 4, 16);
    many(k, C.band, [[x - 3, x + 3, 4.5, 5.9, Z + R - 0.5, Z + R + 0.5]]);
    k.sign(5.8, 1.2, [x, 5.2, Z + R + 0.54], [0, 0, 0], BOARD, board(`Hall ${s > 0 ? 2 : 1}`, '#ffffff', RED));
  }
  // The glass lobby between the two.
  hull(p, -4.6, 4.6, -30, -14, 0, 5, C.wall);
  new Wall(k, 'front', -14).glass(-4.3, 4.3, 0.4, 4.3, 6, 3, C.trim).door(0, 2.6, 2.6, C.trim, 0.02, 0.1);
  slab(p, -5, 5, -30, -11.6, 5, 0.35, C.band);
  for (const x of [-4.5, 4.5]) { k.bar([x, p.deep, -12], [x, 5, -12], 0.14, C.trim, 8); post(p, x, -12, 0.3, 5); }
  nameBoard(k, front(0, -11.6), 0, 5.35, 0, 9, 1.1, BOARD, board('Lecture halls', '#ffffff', RED));
  for (const s of SIDES) rain(p, r, Math.min(s * 5, s * 23), Math.max(s * 5, s * 23), -29.9, F + 2 * ST);
  lay(p, -3, 3, -14, 0, SAND, 0.09);
  for (const s of SIDES) { lawn(p, Math.min(s * 4.4, s * 25), Math.max(s * 4.4, s * 25), -6.4, -1.4); bench(p, s * 9, -4.6); oldTree(p, s * 20, -4, 7.4, 2.6, 8); }
  const stand = person(p);
  stand('student', -2.1, -9.4, 0.4); stand('student', -1.2, -9, -1.3); stand('doctor', 1.9, -12.9, 0.2); stand('student', 9.6, -3.4, 0.5);
};

/** A big white skull: the sign of the anatomy block. */
function skull(p: CivicPlan, x: number, y: number, z: number, s: number): void {
  const k = p.house, b = 0xece5cf, d = 0x24201c;
  k.ball([3 * s, 2.7 * s, 2 * s], b, [x, y + 0.5 * s, z], undefined, 20).box(1.7 * s, 1 * s, 1.1 * s, b, [x, y - 0.95 * s, z + 0.3 * s], undefined, 0.2);
  for (const q of SIDES) k.ball([0.8 * s, 0.85 * s, 0.5 * s], d, [x + q * 0.66 * s, y + 0.3 * s, z + 0.86 * s], undefined, 12);
  k.add(new THREE.ConeGeometry(0.24 * s, 0.5 * s, 3), d, [x, y - 0.3 * s, z + 0.95 * s]);
  many(k, d, [-0.5, -0.25, 0, 0.25, 0.5].map((q): Box => [x + (q - 0.03) * s, x + (q + 0.03) * s, y - 1.35 * s, y - 0.75 * s, z + 0.84 * s, z + 0.87 * s]), 'f');
}

export const anatomy: Builder = (p) => {
  const k = p.house, r = dice(72), c = OLD, H = F + 3 * ST;
  p.dust = 0.2;
  hall(p, c, [-12, 12, -19, -8], 3, [0, 2, 4, 2]);
  const w = new Wall(k, 'front', -8);
  for (let f = 0; f < 3; f++) for (const s of SIDES) w.row(Math.min(s * 4, s * 11.6), Math.max(s * 4, s * 11.6), 3, F + f * ST + 1, 1.5, 1.6, c.trim, { shade: c.band });
  many(k, c.band, [[-3.6, 3.6, 4.6, H + 0.2, -8, -7.7]], 'flrt');
  skull(p, 0, 8.4, -7.5, 1.15);
  nameBoard(k, front(0, -7.6), 0, 4.3, 0, 7, 0.95, BOARD, board('Anatomy block', '#ffffff', RED));
  bigDoor(k, front(0, -8), 0, F, 2.2, 2.6, 0.1, c);
  flight(p, front(0, -8), 0, 4, 0.1);
  wing(p, c, { x: 2.2, z: -19, t: 1 }, 27, { floors: 2, deep: 9, rooms: 3, back: 2, ends: [false, true], rail: 'wall' });
  // Specimens nobody has thrown away: jars in a row along the veranda.
  for (let i = 0; i < 5; i++) k.drum(0.28, 0.6, [0x9fc7a8, 0xd9c98a, 0x8fb7c9][i % 3], [6.2, 0.3, -23 - i * 1.1], 'y', undefined, 10).drum(0.3, 0.08, 0x3a3f46, [6.2, 0.64, -23 - i * 1.1], 'y', undefined, 10);
  rain(p, r, -12, 12, -7.87, H);
  put(p, 'brick', -9.6, 6.6, -7.85, 2.2, 1.6);
  weed(k, 8, H + 1, -8, 1.2);
  lay(p, -2, 2, -6, 0, SAND, 0.09);
  for (const s of SIDES) { lawn(p, Math.min(s * 3, s * 15), Math.max(s * 3, s * 15), -5, -1); oldTree(p, s * 11, -3, 7, 2.4, 8); }
  oldTree(p, 13, -36, 9, 3.4, 8);
  const stand = person(p);
  stand('student', 3.4, -2, 0.6); stand('doctor', -1.6, -3.4, 0.8); stand('student', 12.2, -27, -1.5);
};

export const labs: Builder = (p) => {
  const k = p.house, r = dice(83), H = F + 3 * ST, x0 = -58, Z = -16;
  p.dust = 0.15;
  wing(p, C, front(x0, Z), 30, { floors: 3, deep: 11, rooms: 3, back: 2, ends: [true, false], rail: 'bars' });
  wing(p, C, front(x0 + 38, Z), 30, { floors: 3, deep: 11, rooms: 3, back: 2, ends: [false, true], rail: 'bars' });
  stairs(p, C, [x0 + 30, x0 + 38, Z - 11, Z + 3], H, [0, 2]);
  bigDoor(k, front(x0 + 34, Z + 3), 0, F, 2.6, 2.1, 0.02, C);
  flight(p, front(x0 + 34, Z + 3), 0, 4.4, 0);
  nameBoard(k, front(x0 + 34, Z + 3.5), 0, H + 0.9, 0, 7.4, 1.2, BOARD, board('Labs', '#ffffff', RED));
  solar(k, x0 + 42, x0 + 66, Z - 3, H + 0.3, 3);
  // Chimneys of the fume cupboards.
  for (let i = 0; i < 6; i++) { const x = x0 + 4 + i * 4.2; k.drum(0.32, 2.8, STEEL, [x, H + 1.5, Z - 7], 'y', undefined, 10).drum(0.2, 0.3, 0x6b7178, [x, H + 3.1, Z - 7], 'y', 0.5, 10); }
  // The old lab beside it.
  const c = OLD, L = F + 2 * ST;
  hall(p, c, [26, 57, -37, -13], 2, [6, 5, 6, 5]);
  bigDoor(k, front(41.5, -13), 0, F, 2.4, 2.4, 0.05, c);
  flight(p, front(41.5, -13), 0, 4, 0.05);
  nameBoard(k, front(41.5, -12.8), 0, 3.5, 0, 6, 0.85, BOARD, board('Old lab', '#ffffff', RED));
  rain(p, r, 26, 57, -12.87, L);
  put(p, 'brick', 30.6, 6.9, -12.85, 2.6, 1.5);
  put(p, 'crack', 50.6, 4, -12.85, 1.6, 2.8);
  // Gas bottles in a cage and barrels in strange colours.
  const gas: [number, number][] = [[19.5, -20], [20.4, -20], [21.3, -20], [19.5, -21], [20.4, -21], [21.3, -21]];
  for (const [i, [x, z]] of gas.entries()) p.yard.drum(0.26, 1.5, [0x2f6fb0, 0x1f1f23, 0xc62f2c][i % 3], [x, 0.75, z], 'y', undefined, 10);
  p.yard.bar([18.9, 0, -19.4], [18.9, 2, -19.4], 0.05, 0x6b7178, 5).bar([22, 0, -19.4], [22, 2, -19.4], 0.05, 0x6b7178, 5).bar([18.9, 1, -19.4], [22, 1, -19.4], 0.03, 0x6b7178, 5).bar([18.9, 2, -19.4], [22, 2, -19.4], 0.03, 0x6b7178, 5);
  for (let i = 0; i < 4; i++) p.yard.drum(0.42, 1.1, [0x58b04a, 0xe58a2b, 0x8a4fb0, 0x58b04a][i], [18.6 + i * 1.05, 0.55, -27], 'y', undefined, 12);
  p.solids.push({ pts: [[18.2, -27.4], [22.2, -27.4], [22.2, -19.4], [18.2, -19.4], [18.2, -27.4]], h: 1.6 });
  for (const [a, b] of [[-57, -28], [-20, 9], [27, 38], [45, 57]]) { lawn(p, a, b, -8.6, -2); oldTree(p, a + 5, -5.2, 7.8, 2.8, 8); if (b - a > 20) { oldTree(p, b - 5, -5.2, 8.2, 3, 8); bench(p, (a + b) / 2, -5); } }
  lay(p, -27, -21, -12, 0, SAND, 0.09); lay(p, 39.6, 43.4, -11, 0, SAND, 0.09);
  const stand = person(p);
  stand('student', -22.4, -7, 0.4); stand('student', -23.4, -7.3, 1.2); stand('doctor', 44, -6, 0.2);
};

export const studentCentre: Builder = (p) => {
  const k = p.house, r = dice(94), c = C, H = 4.6;
  p.dust = 0.12;
  hall(p, c, [-25, 5, -29, -13], 1, [0, 3, 6, 3], { roof: false, h: H });
  tiles(k, [-26, 6, -30, -12], H, 4);
  const w = new Wall(k, 'front', -13);
  w.row(-24, -14.6, 3, 1.4, 2, 1.7, c.trim, { shade: false }).row(-5.4, 4, 3, 1.4, 2, 1.7, c.trim, { shade: false });
  const at = porch(p, c, front(-10, -13), 0, 8, 0, 3.6, { top: 3.7, cols: 4, thick: 0.34 });
  bigDoor(k, front(-10, -13), 0, F, 2.6, 2.5, 0.05, c);
  nameBoard(k, front(-10, -13), 0, at.top, at.front, 7.6, 0.95, BOARD, board('Student centre', '#ffffff', RED));
  // The canteen: an open shed full of tables, and the board with the food.
  shed(p, 8, 25.5, -28, -12, 4, 0xb5492c);
  lay(p, 8, 25.5, -28, -12, CONCRETE, 0.1);
  for (let i = 0; i < 6; i++) table(p, 11.2 + (i % 3) * 5.4, -15 - Math.floor(i / 3) * 4.6, [0x2f8f83, 0xe0a030, 0xc9503c][i % 3]);
  many(p.yard, 0x5c7f9a, [[10, 23, 0, 1.05, -26.6, -25.6]]);
  p.solids.push({ pts: [[10, -26.6], [23, -26.6], [23, -25.6], [10, -25.6], [10, -26.6]], h: 1.1 });
  for (const [i, x] of [12, 14, 16].entries()) p.yard.drum(0.45, 0.6, [0xc8ccd2, 0x8d949c, 0xc8ccd2][i], [x, 1.35, -26.1], 'y', undefined, 14);
  p.yard.sign(6, 1.1, [16.7, 3.1, -11.9], [0, 0, 0], 0x1f6b4a, board('Canteen', '#ffe9a8', '#1f6b4a'));
  p.yard.sign(2.6, 2, [20.6, 2.2, -25.4], [0, 0, 0], 0x2b3a33, text(['IDLI 10', 'DOSA 20', 'BIRYANI 60'], '#f4efe2', { back: '#2b3a33', fill: 0.8, round: 0 }));
  rain(p, r, -25, -14.4, -12.87, H); rain(p, r, -5.6, 5, -12.87, H);
  put(p, 'posters', -19, 1, -12.85, 2.4, 0.9);
  lawn(p, -25, -14.6, -7.6, -1.4); lawn(p, -5.4, 5, -7.6, -1.4);
  lay(p, -12.4, -7.6, -9, 0, SAND, 0.09);
  oldTree(p, -20, -4.5, 8.6, 3.2, 8); oldTree(p, 0, -4.5, 8.2, 3, 8);
  motorbikes(p, 9, 21, -4, 9);
  const stand = person(p);
  stand('student', 11.2, -12.9, 3.1); stand('student', 15.8, -16.9, 0.2); stand('shopkeeper', 15, -27.2, 0); stand('student', 17, -24.6, 3.1); stand('student', -17, -5.6, 0.8); stand('student', -16.1, -5.2, -1);
};

export const readingRoom: Builder = (p) => {
  const k = p.house, r = dice(95), c = OLD, H = F + 2 * ST;
  p.dust = 0.2;
  hall(p, c, [-19, 19, -24, -10], 2, [0, 3, 8, 3]);
  const w = new Wall(k, 'front', -10);
  for (let f = 0; f < 2; f++) for (const s of SIDES) w.row(Math.min(s * 4, s * 18.6), Math.max(s * 4, s * 18.6), 4, F + f * ST + 0.9, 2, 1.8, c.trim, { shade: c.band });
  const at = porch(p, c, front(0, -10), 0, 7, 0, 3, { cols: 2 });
  bigDoor(k, front(0, -10), 0, F, 2.4, 2.5, 0.05, c);
  nameBoard(k, front(0, -10), 0, at.top, at.front, 6.6, 0.95, BOARD, board('Reading room', '#ffffff', RED));
  rain(p, r, -19, -3.6, -9.87, H); rain(p, r, 3.6, 19, -9.87, H);
  put(p, 'posters', 9, 0.9, -9.85, 2.4, 0.9);
  for (const s of SIDES) { bed(p, Math.min(s * 5, s * 18), Math.max(s * 5, s * 18), -5.6, -4.4, 0.6, 0xe2558c, 0x5c8438); oldTree(p, s * 15, -2.6, 7.2, 2.5, 8); bench(p, s * 8, -2.6); }
  const stand = person(p);
  stand('student', 8.4, -1.8, 0.3); stand('student', -2.6, -2, 0.9);
};

export const sportsCentre: Builder = (p) => {
  const k = p.house, r = dice(96), B = 0x2f6fb0, c: Paint = { wall: 0xe9eef0, trim: 0xffffff, band: B, post: 0xffffff, rail: B, door: 0x23467f };
  p.dust = 0.1;
  hall(p, c, [-20, 20, -50, -34], 2, [0, 3, 6, 3], { h: 8 });
  new Wall(k, 'front', -34).glass(-18, -4, 1, 6.8, 8, 4, c.trim).glass(4, 18, 1, 6.8, 8, 4, c.trim).door(0, 3, 2.6, c.trim, 0.3);
  nameBoard(k, front(0, -34), 0, 8.4, 0.4, 15, 1.5, B, board('Sports centre', '#ffffff', '#2f6fb0'));
  // The pool in its own tank, as the ground slopes.
  hull(p, -17, 17, -31.5, -8.5, 0, 0.5, 0xd9ccb0);
  many(k, 0x49b6dc, [[-14, 14, 0.4, 0.56, -29, -11]], 't');
  many(k, 0xffffff, [[-14.3, 14.3, 0.5, 0.68, -29.3, -29], [-14.3, 14.3, 0.5, 0.68, -11, -10.7], [-14.3, -14, 0.5, 0.68, -29, -11], [14, 14.3, 0.5, 0.68, -29, -11]]);
  for (let i = 1; i < 6; i++) many(k, i % 2 ? 0xd8433c : 0xf2c230, Array.from({ length: 14 }, (_, j): Box => [-13.8 + j * 2, -12.9 + j * 2, 0.56, 0.66, -29 + i * 3 - 0.07, -29 + i * 3 + 0.07]), 'ftlr');
  for (let i = 0; i < 6; i++) k.box(0.7, 0.6, 0.6, B, [-15.4, 0.8, -27.5 + i * 3]);
  // A diving board on its frame.
  many(k, c.trim, [[15, 15.3, 0.5, 3.2, -24.4, -24.1], [15, 15.3, 0.5, 3.2, -22.9, -22.6], [16.4, 16.7, 0.5, 3.2, -24.4, -24.1], [16.4, 16.7, 0.5, 3.2, -22.9, -22.6]], 'fklr');
  many(k, 0xf2c230, [[11.6, 16.8, 3.2, 3.36, -24.4, -22.6]]);
  for (let i = 0; i < 7; i++) k.bar([16.9, 0.8 + i * 0.36, -24.2], [16.9, 0.8 + i * 0.36, -22.8], 0.035, STEEL, 5);
  for (const [x, t] of [[-9, 0xd8433c], [0, 0x2f9e6b], [9, 0xf2b632]]) { p.yard.bar([x, 0, -5.6], [x, 2.5, -5.6], 0.05, 0xf4f1ea, 6).add(new THREE.ConeGeometry(1.7, 0.6, 8), t, [x, 2.6, -5.6]); post(p, x, -5.6, 0.2, 2.5); for (const s of SIDES) many(p.yard, 0xf4f1ea, [[x + s * 1.3 - 0.35, x + s * 1.3 + 0.35, 0.3, 0.42, -6.4, -4.6]]); }
  rain(p, r, -20, 20, -33.87, 8);
  lay(p, -18, 18, -8, -1.4, SAND, 0.09);
  oldTree(p, -17.5, -3.4, 7.2, 2.4, 8); oldTree(p, 17.5, -3.4, 7.2, 2.4, 8);
  const stand = person(p);
  stand('student', 4.4, -7.3, 2.8); stand('student', 5.4, -7.2, 3.4);
};

export const sportsGround: Builder = (p) => {
  const k = p.house, y = p.yard, c = OLD, M = -62, R = 43, W = 0xf4f1ea;
  p.dust = 0.1;
  // The pavilion at the far end, looking over the field.
  hall(p, c, [-15, 15, -139, -129], 1, [0, 1, 4, 1], { h: 4.6, roof: false });
  tiles(k, [-16.4, 16.4, -140.2, -126.4], 4.6, 3);
  new Wall(k, 'front', -129).row(-14, -3, 3, 1.4, 2.4, 1.8, c.trim, { shade: false }).row(3, 14, 3, 1.4, 2.4, 1.8, c.trim, { shade: false }).door(0, 2.4, 2.5, c.trim, 0.3);
  for (const x of [-15, -5, 5, 15]) { k.bar([x, p.deep, -127], [x, 4.6, -127], 0.13, c.trim, 8); post(p, x, -127, 0.3, 4.6); }
  nameBoard(k, front(0, -126.2), 0, 4.5, 0, 9, 1, 0x1f6b4a, board('Pavilion', '#ffffff', '#1f6b4a'));
  for (let i = 0; i < 4; i++) for (const s of SIDES) { const a = s * 17.6, b = s * 41; many(y, i % 2 ? 0xd8b24a : 0x3d7f78, [[Math.min(a, b), Math.max(a, b), -0.5, 0.45 + i * 0.45, -128 - i * 1.3 - 1.3, -128 - i * 1.3]], 'fktlr'); }
  for (const s of SIDES) { const [a, b] = s > 0 ? [17.6, 41] : [-41, -17.6]; p.solids.push({ pts: [[a, -133.2], [b, -133.2], [b, -128], [a, -128], [a, -133.2]], h: 1.8 }); }
  // Grass, the boundary rope, the pitch and the stumps.
  lay(p, -46, 46, -124, -2, 0x86a24e, 0.07);
  round(p, 0, M, R, 0x93b057, 0.11);
  round(p, 0, M, R, W, 0.16, R - 0.3);
  round(p, 0, M, 22.2, W, 0.16, 22);
  lay(p, -1.6, 1.6, M - 11, M + 11, 0xd2b47c, 0.16);
  for (const s of SIDES) {
    const z = M + s * 10;
    lay(p, -1.3, 1.3, z - s * 1.2 - 0.05, z - s * 1.2 + 0.05, W, 0.19);
    for (const x of [-0.11, 0, 0.11]) y.bar([x, 0, z], [x, 0.75, z], 0.025, 0xe8d3a0, 5);
    many(y, 0xffffff, [[-4, 4, 1, 4, M + s * (R + 2.5) - 0.06, M + s * (R + 2.5) + 0.06]]);
    for (const x of [-3, 3]) { y.bar([x, 0, M + s * (R + 2.5)], [x, 1, M + s * (R + 2.5)], 0.08, 0x6b7178, 6); post(p, x, M + s * (R + 2.5), 0.3, 4); }
  }
  // Football posts for the other half of the year, outside the rope.
  for (const s of SIDES) lampPost(p, s * 44.5, -20, 12, s > 0 ? -1 : 1);
  for (const s of SIDES) lampPost(p, s * 44.5, -104, 12, s > 0 ? -1 : 1);
  many(y, 0x23262b, [[28, 38, 1.6, 5.2, -121.2, -120.8]]);
  y.sign(9.6, 3.4, [33, 3.4, -120.74], [0, 0, 0], 0x1c2a22, text(['KMC 84 - 3', 'OVERS 11'], '#ffe08a', { back: '#1c2a22', fill: 0.8, round: 0 }));
  for (const x of [29, 37]) { y.bar([x, -0.2, -121], [x, 1.7, -121], 0.1, 0x6b7178, 6); post(p, x, -121, 0.3, 5); }
  // A roller nobody can move.
  y.drum(0.55, 1.5, 0x8b8f94, [-36, 0.55, -116], 'x', undefined, 16).bar([-36, 0.55, -116], [-36, 1.2, -114], 0.05, 0x5c4436, 5);
  p.solids.push({ pts: [[-36.8, -116.6], [-35.2, -116.6], [-35.2, -115.4], [-36.8, -115.4], [-36.8, -116.6]], h: 1.1 });
  const stand = person(p);
  stand('student', 0.8, M + 9, Math.PI); stand('student', -0.8, M - 9, 0); stand('student', 0.5, M - 13, 0); stand('student', -12, M + 4, 1.4); stand('student', 15, M - 6, -1.2); stand('student', 9, M + 20, 3.5); stand('student', 0.3, M + 14, Math.PI); stand('uncle', 1.8, M - 11.6, 0);
};

/** The college's parking: bays on both sides of a lane. */
const P0 = -34, PN = 20, PW = 3.4;
export const COLLEGE_BIKE = { x: P0 + 1.5 * PW, z: -5.6, turn: 0 } as const;
export const collegeParking: Builder = (p) => {
  const y = p.yard, r = dice(97), cx = -29.5;
  p.dust = 0.12;
  hull(p, cx - 1.4, cx + 1.4, -33.4, -30.8, 0, 2.5, C.wall);
  slab(p, cx - 1.8, cx + 1.8, -33.8, -30.2, 2.5, 0.2, C.band);
  windows(p, cx - 1.1, cx + 1.1, 1, -30.8, 1, 1.5, 1, C.trim, { shade: false });
  lay(p, P0, P0 + PN * PW, -28.6, -1, TAR, 0.09);
  const lines: Box[] = [];
  for (let i = 0; i <= PN; i++) { const x = P0 + i * PW; for (const a of [-28.4, -25.8, -6.4, -3.8]) lines.push([x - 0.06, x + 0.06, 0, 0.14, a, a + 2.5]); }
  many(y, 0xd9d4c6, lines, 't');
  for (const [i, row, tint] of [[4, 1, 0xe8e4da], [11, 1, 0x8d949c], [7, -1, 0xe8e4da], [14, -1, 0xd9b13c]] as const) officeCar(p, P0 + (i + 0.5) * PW, row > 0 ? -3.8 : -25.8, row > 0 ? 2 : 0, { tint });
  park(p, 'car', P0 + 6.5 * PW, -3.8, Math.PI);
  park(p, 'suv', P0 + 2.5 * PW, -25.8);
  park(p, 'car', P0 + 8.5 * PW, -25.8);
  motorbikes(p, P0 + 15 * PW, P0 + 19.4 * PW, -3, 13);
  signPost(p, 30, -30.6, 5, 'College parking');
  for (let i = 0; i < 16; i++) put(p, 'oil', P0 + 2 + r() * (PN * PW - 4), 0.14, -26 + r() * 23, 1 + r(), 0.8 + r() * 0.8, { face: 'up', turn: r() * 6, yard: true });
  for (const x of [-20, -6, 8, 22]) oldTree(p, x, -31.4, 8.4, 2.6, 8);
  const stand = person(p);
  stand('uncle', cx + 2.4, -31, 0.8); stand('student', 22, -7.6, 0.3); stand('student', 23, -7.4, -0.9);
};
