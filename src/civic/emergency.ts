import type { Look as Person } from '../people/figure';
import { text } from '../police/kit';
import { block, post } from '../police/stations';
import { park } from './level';
import { lawn, put, SAND, signPost, TAR, weed, wire } from './campusParts';
import { ambulance, band, bay, bed, bench, many, parapet, solar, tanks, Wall, walls, type Box } from './hospitalParts';
import { oldTree, palm } from './officeParts';
import { board, cross, hull, SIDES, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';
import { lay } from './schoolParts';
import { dice } from './wear';

// The Emergency side of the hospital (Hospital Side, step 3): Emergency with its red roof and the
// ambulances in a row, Mother and child, and the three old wards with a covered way between them.
// Plots: x to the right from the campus road in front, z 0 at that road.

const CREAM = 0xf0e3bf, PALE = 0xf7efda, BAND = 0x8a2f33, BLUE = 0x1f3f9a, CAP = 0xcfc09a, RED = 0xc62f2c, TEAL = 0x3f7f78, CONCRETE = 0xb0a48f;
const F = 3.9;

const person = (p: CivicPlan) => (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
/** Rain along the top of a wall, damp at its foot and a few cracks. */
export function rain(p: CivicPlan, r: () => number, x0: number, x1: number, z: number, top: number): void {
  const n = Math.round((x1 - x0) / 7), w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + w * (i + 0.5);
    put(p, r() < 0.5 ? 'drip' : 'drip2', x, top - 0.9, z, w, 2, { flip: r() < 0.5 });
    put(p, 'damp', x, 0.7, z, w, 1.4, { flip: r() < 0.5 });
    if (r() < 0.35) put(p, r() < 0.5 ? 'crack' : 'crack2', x + 1.5, 3 + r() * (top - 6), z + 0.02, 1.6, 2.6);
  }
}

/** The row of ambulances beside Emergency: the middle of each bay. Bay 1 and 4 hold the ones you can take. */
export const AMBULANCES = { x: 46, turn: -Math.PI / 2, z: [-10, -16, -22, -28, -34, -40], take: [1, 4] } as const;

export const emergency: Builder = (p) => {
  const h = p.house, y = p.yard, r = dice(91), X0 = -51, X1 = 13, B = -48, Z = -18, M = -19, TOP = F * 3, w = walls(h, X0, X1, B, Z);
  p.dust = 0.12;
  hull(p, X0, X1, B, Z, 0, TOP, CREAM);
  band(h, X0, X1, B, Z, p.deep, 1, 0.08, PALE);
  for (const i of [1, 2]) band(h, X0, X1, B, Z, i * F - 0.16, i * F + 0.26, 0.1, RED);
  parapet(h, X0, X1, B, Z, TOP, 0.9, CREAM, RED);
  for (let i = 0; i < 3; i++) {
    const at = i * F + 1.2;
    w.front.row(X0 + 1, M - 15.6, 4, at, 2.4, 1.7, PALE, { split: 3 }).row(M + 15.6, X1 - 1, 4, at, 2.4, 1.7, PALE, { split: 3 });
    w.back.row(X0 + 1, X1 - 1, 12, at, 2.2, 1.6, PALE);
    for (const s of [w.left, w.right]) s.row(B + 1, Z - 1, 6, at, 2.2, 1.7, PALE);
  }
  // The middle, where everybody runs in: glass below, a tall red frame with the cross above.
  many(h, RED, [[M - 15, M - 14, 0, TOP + 2.6, Z, Z + 0.5], [M + 14, M + 15, 0, TOP + 2.6, Z, Z + 0.5], [M - 15, M + 15, TOP + 1.6, TOP + 2.8, Z - 0.4, Z + 0.5]], 'fklrt');
  w.front.glass(M - 13.4, M - 4, 0.5, 3.4, 6, 2, PALE).glass(M + 4, M + 13.4, 0.5, 3.4, 6, 2, PALE);
  w.front.door(M, 5.2, 3, PALE, 0.02);
  w.front.glass(M - 13.4, M - 5, 5.8, TOP - 0.7, 5, 4, PALE).glass(M + 5, M + 13.4, 5.8, TOP - 0.7, 5, 4, PALE);
  many(h, WHITE, [[M - 4, M + 4, 5.4, TOP + 1.6, Z, Z + 0.3]], 'flrt');
  cross(p, M, 8.9, Z + 0.34, 4.4, 'red');
  h.sign(27, 1.05, [M, TOP + 2.2, Z + 0.54], [0, 0, 0], RED, board('Kurnool Government Hospital', '#ffffff', '#c62f2c'));
  // The red roof: wide and high enough for two ambulances side by side.
  bay(p, M - 15, M + 15, Z, -5.6, 4.5, { roof: RED, legs: [M - 14, M - 5, M + 5, M + 14].map((x) => [x, -6.4] as const) });
  lay(p, M - 15, M + 15, Z, -5.6, CONCRETE, 0.08);
  for (const q of SIDES) lay(p, M + q * 11.5 - 4.5, M + q * 11.5 + 4.5, -5.6, 0, TAR, 0.09);
  // A ramp for stretchers, chairs with wheels beside the door.
  many(h, 0x9d9484, [[M - 3.6, M + 3.6, p.deep, 0.12, Z, Z + 1.6]], 'flrt');
  for (const x of [M + 5.2, M + 6.5, M + 7.8]) { y.box(0.5, 0.08, 0.5, 0x2c4f8c, [x, 0.6, Z + 1.3], undefined, 0).box(0.5, 0.55, 0.07, 0x2c4f8c, [x, 0.9, Z + 1.02], undefined, 0); for (const s of SIDES) y.wheel(x + s * 0.32, 0.38, Z + 1.2, 0.34, 0.05, { rim: 0xb9bfc4, spokes: 5, hub: 0x3a3f46 }); }
  // A stretcher somebody left.
  many(y, 0xe9efec, [[M - 7.4, M - 5.4, 0.86, 1, Z + 1.6, Z + 2.3]]);
  many(y, 0x8b929a, [[-7.3, 1.7], [-7.3, 2.2], [-5.5, 1.7], [-5.5, 2.2]].map(([a, b]): Box => [M + a - 0.03, M + a + 0.03, 0, 0.86, Z + b - 0.03, Z + b + 0.03]), 'fklr');
  tanks(h, [[X0 + 5, B + 5], [X0 + 7.4, B + 5], [X1 - 6, B + 5]], TOP);
  solar(h, X1 - 16, X1 - 4, -30, TOP, 3);
  many(h, CREAM, [[M - 4, M + 4, TOP, TOP + 3.4, -40, -32]], 'fklrt');
  many(h, RED, [[M - 4.4, M + 4.4, TOP + 3.4, TOP + 3.7, -40.4, -31.6]], 'fklrtb');
  w.front.ac([[X0 + 4.6, 4.3], [X1 - 8.2, 8.1]]);
  w.left.ac([[-24, 8.2], [-38, 4.4]]);
  rain(p, r, X0, M - 15, Z + 0.13, TOP);
  rain(p, r, M + 15, X1, Z + 0.13, TOP);
  put(p, 'drip', M, 5.2, -5.4, 29, 0.6);
  put(p, 'brick', X0 + 2.4, 9.9, Z + 0.15, 2.4, 1.4);
  for (const q of ['left', 'right'] as const) { const x = q === 'left' ? X1 + 0.13 : X0 - 0.13; put(p, 'drip', x, TOP - 0.9, (B + Z) / 2, 28, 2.4, { face: q }); put(p, 'damp', x, 0.7, (B + Z) / 2, 28, 1.4, { face: q }); }

  // Lawns on both sides, and the road between them and the ambulances.
  for (const [a, b] of [[X0 + 0.5, M - 17.4], [M + 17.4, X1 + 4]]) { lawn(p, a, b, -14, -2.4); palm(p, a + 3, -8, 8, 1); oldTree(p, b - 4.4, -8, 8.4, 3, 8); bed(p, a + 6, b - 7.5, -4.6, -3.2, 0.6, 0xd8433c, 0x5c8438); }
  lay(p, X0, 20, -50.5, -48.1, CONCRETE, 0.07);
  lay(p, 24, 50, -44, 0, TAR, 0.09);
  const A = AMBULANCES, lines: Box[] = [-7, -13, -19, -25, -31, -37, -43].map((z) => [A.x - 4, A.x + 3, 0, 0.14, z - 0.07, z + 0.07]);
  many(y, 0xf2b920, lines, 't');
  A.z.forEach((z, i) => {
    if (i === 3) park(p, 'ambulance', A.x, z, A.turn); // a third real one, at the end of the city's list
    else if (!(A.take as readonly number[]).includes(i)) ambulance(p, A.x, z, A.turn);
  });
  signPost(p, 52.4, -3.5, 4, 'Ambulances only');
  for (let i = 0; i < 16; i++) put(p, 'oil', 27 + r() * 20, 0.14, -41 + r() * 38, 1 + r() * 1.4, 0.8 + r(), { face: 'up', turn: r() * 6, yard: true });
  oldTree(p, 21.4, -24, 9, 3.6, 8);
  oldTree(p, 20.8, -42, 9.4, 3.8, 8);
  for (const z of [-32, -36]) bench(p, 18, z, 1);
  const stand = person(p);
  stand({ who: 'doctor' }, M + 1.6, Z + 3, 0.3);
  stand({ who: 'doctor' }, M - 4.2, Z + 2.4, -1.2);
  stand({ who: 'aunty' }, M + 9.6, Z + 2.2, 0.4);
  stand({ who: 'uncle' }, M + 10.6, Z + 2.4, -0.7);
  stand({ who: 'driver' }, 40, -13, 1.2);
  stand({ who: 'driver' }, 40.9, -12.2, -2.2);
  stand({ who: 'grandmother' }, 18.9, -32, 1.4);
};

// ---- Mother and child ----

export const motherChild: Builder = (p) => {
  const h = p.house, y = p.yard, r = dice(37), X0 = -36, X1 = 36, B = -32.5, Z = -11, TOP = F * 4, w = walls(h, X0, X1, B, Z), ROSE = 0xe7a9b4, SKY = 0x8fbfd8, SUN = 0xf2c230;
  p.dust = 0.1;
  hull(p, X0, X1, B, Z, 0, TOP, 0xf7ead2);
  band(h, X0, X1, B, Z, p.deep, 1, 0.08, ROSE);
  for (const i of [1, 2, 3]) band(h, X0, X1, B, Z, i * F - 0.15, i * F + 0.2, 0.1, i % 2 ? SKY : ROSE);
  parapet(h, X0, X1, B, Z, TOP, 0.9, 0xf7ead2, ROSE);
  for (let i = 0; i < 4; i++) {
    const at = i * F + 1.2;
    for (const s of SIDES) w.front.row(Math.min(s * 8.4, s * 35), Math.max(s * 8.4, s * 35), 7, at, 2, 1.7, PALE, { shade: i % 2 ? SKY : ROSE });
    w.back.row(X0 + 1, X1 - 1, 12, at, 2, 1.6, PALE);
    for (const s of [w.left, w.right]) s.row(B + 1, Z - 1, 4, at, 2, 1.7, PALE);
  }
  // A rose tower in the middle, with a big mother and child cut out of boards.
  const T = TOP + 3.4;
  many(h, ROSE, [[-7.4, 7.4, 4.9, T, Z - 5, Z + 1.2]], 'fklrtb');
  many(h, PALE, [[-7.8, 7.8, T, T + 0.3, Z - 5.4, Z + 1.6]], 'fklrtb');
  const zf = Z + 1.24, paint = (tint: number, x: number, at: number, a: number, b: number, d = 0.1): void => void h.drum(a, d, tint, [x, at, zf + d / 2], 'z', b, 20);
  many(h, WHITE, [[-5.6, 5.6, 6, 17, Z + 1.2, zf]], 'f');
  paint(0xe2558c, -0.9, 9.6, 2.9, 2.9);
  many(h, 0xe2558c, [[-3.8, 2, 6.2, 9.6, zf, zf + 0.1]], 'flrt');
  paint(0x8a5a3c, -0.6, 13.7, 1.35, 1.35, 0.14);
  paint(0x1f1a18, -0.9, 14.4, 1.45, 1.45, 0.08);
  paint(SUN, 1.7, 9.4, 1.8, 1.8, 0.2);
  paint(0x9a6a48, 2.1, 11.5, 1, 1, 0.24);
  paint(0x1f1a18, 2.3, 11.9, 1, 1, 0.16);
  h.sign(13, 1.7, [0, T - 1.5, zf + 0.06], [0, 0, 0], BLUE, board(['Thalli bidda', 'Mother and child'], '#ffffff', '#1f3f9a'));
  // The porch.
  w.front.door(0, 3.4, 2.8, PALE, 0.02).glass(-7, -2.6, 0.5, 3.1, 4, 2, PALE).glass(2.6, 7, 0.5, 3.1, 4, 2, PALE);
  many(h, SKY, [[-8.6, 8.6, 4, 4.5, Z, Z + 6.4]]);
  many(h, 0x9d9484, [[-8, 8, p.deep, 0.12, Z, Z + 2]], 'flrt');
  for (const x of [-7.6, 7.6]) for (const z of [Z + 5.6, Z + 2.4]) { h.drum(0.34, 4.6, x < 0 ? ROSE : SUN, [x, 1.7, z], 'y', undefined, 12); post(p, x, z, 0.7, 4); }
  solar(h, 12, 33, Z - 5, TOP, 4);
  tanks(h, [[-30, B + 5], [-27.6, B + 5], [-25.2, B + 5]], TOP);
  w.front.ac([[-22, 8.1], [18, 12]]);
  for (const s of SIDES) rain(p, r, Math.min(s * 7.6, s * X1), Math.max(s * 7.6, s * X1), Z + 0.13, TOP);
  // Outside: the way in, lawns, and things to play on.
  lay(p, -4.6, 4.6, Z, 0, TAR, 0.08);
  lawn(p, -35.4, -11, -9.2, -1);
  lay(p, 11, 35.4, -9.2, -1, SAND, 0.1);
  oldTree(p, -31, -5, 7.6, 2.8, 8);
  oldTree(p, -15, -5, 7.4, 2.7, 8);
  for (const x of [-25.6, -20.6]) bench(p, x, -5);
  // A slide and two swings, in the children's colours.
  many(y, SUN, [[13.6, 15, 1.9, 2.05, -6, -4.4]], 'fklrtb');
  for (const x of [13.7, 14.9]) for (const z of [-5.9, -4.5]) y.bar([x, -0.2, z], [x, 3, z], 0.06, 0xd8433c, 6);
  y.box(3.9, 0.08, 1, 0x3d8fd6, [16.7, 1.05, -5.2], [0, 0, -0.52], 0);
  for (let i = 0; i < 5; i++) y.bar([13.3 - i * 0.14, 1.7 - i * 0.38, -5.8], [13.3 - i * 0.14, 1.7 - i * 0.38, -4.6], 0.035, 0x6b7178, 5);
  block(p, 12.8, 18.4, -6, -4.4, 2);
  for (const x of [22.4, 28.4]) for (const z of [-6, -4.4]) y.bar([x, -0.2, z], [x, 2.7, -5.2], 0.055, 0x2f9e6b, 6);
  y.bar([22.4, 2.7, -5.2], [28.4, 2.7, -5.2], 0.055, 0x2f9e6b, 6);
  for (const x of [24, 26.8]) { for (const s of SIDES) y.bar([x + s * 0.28, 2.7, -5.2], [x + s * 0.28, 0.6, -5], 0.018, 0x3a3f46, 4); y.box(0.66, 0.06, 0.28, 0xd8433c, [x, 0.58, -5], undefined, 0); }
  for (const x of [22.4, 28.4]) post(p, x, -5.2, 0.5, 2.7);
  park(p, 'auto', -7.4, -2.6);
  const stand = person(p);
  stand({ who: 'aunty' }, 2.6, Z + 3, 0.2);
  stand({ who: 'doctor' }, 1.7, Z + 3.5, 2.2);
  stand({ who: 'grandmother' }, 20, -6.6, 0.8);
  stand({ who: 'uncle' }, 21, -3.2, -2.3);
};

// ---- Wards 1 to 3 ----

/** One old ward: three floors, one room deep, with an open corridor in front. `z`: the corridor's edge. */
function ward(p: CivicPlan, r: () => number, n: number, z: number): void {
  const h = p.house, X = 32, top = 3.5 * 3, zw = z - 3, back = z - 14, bays = 14, step = (X * 2) / bays, wall = new Wall(h, 'front', zw), rear = new Wall(h, 'back', back), PINK = 0xd8928c;
  hull(p, -X, X, back, zw, 0, top, CREAM);
  many(h, 0x9d9484, [[-X, X, p.deep, 0.1, zw, z]], 'ftlr');
  // In the shade of the corridor the wall is darker.
  many(h, 0xa8987a, [[-X, X, 0.1, top, zw - 0.02, zw + 0.03]], 'f');
  many(h, PALE, [1, 2, 3].map((i): Box => [-X, X, i * 3.5 - 0.3, i * 3.5, zw, z + 0.1]), 'ftblr');
  many(h, PALE, Array.from({ length: bays + 1 }, (_, i): Box => { const x = Math.min(X - 0.2, Math.max(-X + 0.2, -X + i * step)); return [x - 0.2, x + 0.2, p.deep, top, z - 0.4, z]; }), 'fklr');
  const low: Box[] = [], cap: Box[] = [];
  for (let i = 0; i < 3; i++) for (let b = 0; b < bays; b++) if (i || (b !== 6 && b !== 7)) { const x = -X + b * step; low.push([x + 0.2, x + step - 0.2, i * 3.5, i * 3.5 + 0.95, z - 0.28, z - 0.12]); cap.push([x + 0.2, x + step - 0.2, i * 3.5 + 0.95, i * 3.5 + 1.05, z - 0.34, z - 0.06]); }
  many(h, CREAM, low, 'fk');
  many(h, PINK, cap, 'ftk');
  block(p, -X, X, zw, z, top);
  const shut = (b: number): boolean => b % 4 === 1;
  for (let i = 0; i < 3; i++) {
    wall.row(-X, X, bays, i * 3.5 + 1.1, 2, 1.5, PALE, { shade: false, skip: shut });
    wall.put(TEAL, Array.from({ length: bays }, (_, b) => b).filter(shut).map((b) => { const a = -X + step * (b + 0.5); return [a - 0.7, a + 0.7, i * 3.5 + 0.05, i * 3.5 + 2.4, 0, 0.1] as const; }), 'flrt');
    rear.row(-X, X, 10, i * 3.5 + 1.1, 2, 1.5, PALE);
    for (const s of SIDES) new Wall(h, s > 0 ? 'left' : 'right', s * X).row(back + 1, zw - 1, 2, i * 3.5 + 1.1, 1.8, 1.5, PALE);
  }
  parapet(h, -X, X, back, z, top, 0.8, CREAM, CAP);
  tanks(h, [[-X + 4, back + 4], [-X + 6.4, back + 4]], top);
  many(h, BAND, [[-4, 4, 3.45, 4.75, z + 0.1, z + 0.3]], 'flrtb');
  h.sign(7.8, 1.16, [0, 4.1, z + 0.34], [0, 0, 0], BAND, text(`WARD ${n}`, '#ffffff', { back: '#8a2f33', round: 0, fill: 0.7 }));
  for (let b = 0; b < bays; b++) {
    const x = -X + step * (b + 0.5);
    put(p, b % 2 ? 'drip' : 'drip2', x, top + 0.3, z + 0.12, step, 1, { flip: r() < 0.5 });
    for (const i of [1, 2]) if (r() < 0.5) put(p, 'drip', x, i * 3.5 + 0.5, z - 0.07, step - 0.5, 0.9, { flip: r() < 0.5 });
    if (r() < 0.2) put(p, r() < 0.5 ? 'bare' : 'flakes', x, 3.5 + 0.5, z - 0.06, 1.4, 0.8);
    // Clothes put out to dry, as at the main block.
    if (r() < 0.26) { const i = 1 + Math.floor(r() * 2), c = [0xd8433c, 0x3d8fd6, 0xf2c230, 0xf4f1ea, 0x2f9e6b][Math.floor(r() * 5)]; many(h, c, [[x - 0.4, x + 0.4, i * 3.5 + 0.35, i * 3.5 + 1.08, z - 0.08, z + 0.01]], 'ftlr'); }
  }
  for (const s of SIDES) { const face = s > 0 ? 'left' as const : 'right' as const; put(p, 'drip', s * (X + 0.06), top - 0.8, (back + zw) / 2, 10.6, 2.2, { face }); put(p, 'damp', s * (X + 0.06), 0.7, (back + zw) / 2, 10.6, 1.4, { face }); }
  put(p, n === 2 ? 'crack' : 'brick', n === 1 ? -X - 0.07 : X + 0.07, 6, back + 5, 2.4, 2.6, { face: n === 1 ? 'right' : 'left' });
  wire(h, [-X + 3, top - 0.4, z + 0.2], [-8, top - 0.9, z + 0.2], 0.8);
  weed(h, 12 - n * 9, top + 0.9, z - 0.1, 1.1);
}

/** The corridor's edge of each ward. */
const WARDS = [-14, -43, -72] as const;
export const wards: Builder = (p) => {
  const h = p.house, r = dice(58);
  p.dust = 0.2;
  WARDS.forEach((z, i) => ward(p, r, i + 1, z));
  // The covered way: from the road to each ward, on posts, with an old tin roof.
  const ways = [[-14, 0], [-43, -28], [-72, -57]] as const, legs: Box[] = [], tin: Box[] = [], dark: Box[] = [];
  for (const [a, b] of ways) {
    lay(p, -1.9, 1.9, a, b, CONCRETE, 0.1);
    for (let z = b - 0.6; z > a + 1; z -= 4.2) for (const s of SIDES) { legs.push([s * 1.9 - 0.07, s * 1.9 + 0.07, p.deep, 2.75, z - 0.07, z + 0.07]); post(p, s * 1.9, z, 0.2, 2.7); }
    for (let z = b; z > a + 0.2; z -= 2) (Math.round((b - z) / 2) % 2 ? tin : dark).push([-2.5, 2.5, 2.75, 2.85, Math.max(a, z - 2), z]);
  }
  many(h, 0x6b5a48, legs, 'fklr');
  many(h, 0xa9683c, tin);
  many(h, 0x8f8a80, dark);
  for (const z of WARDS) lay(p, -33, 33, z, z + 2.2, CONCRETE, 0.08);
  for (const [a, b] of [[-38, -60], [-9, -31]] as const) {
    const z = a - 2 > -20 ? -5.6 : (a + b) / 2;
    for (const s of SIDES) { lawn(p, Math.min(s * 5, s * 31), Math.max(s * 5, s * 31), z - (z > -10 ? 4.4 : 4.6), z + (z > -10 ? 4.2 : 4.4)); oldTree(p, s * 12, z, 8.2, 3.2, 8); oldTree(p, s * 25, z + 0.5, 8.8, 3.4, 8); bench(p, s * 18.5, z); }
  }
  for (const s of SIDES) { lawn(p, Math.min(s * 5, s * 31), Math.max(s * 5, s * 31), -40, -30.4); oldTree(p, s * 21, -35, 8.6, 3.4, 8); bench(p, s * 12, -35); }
  for (const s of SIDES) oldTree(p, s * 20, -91, 8.4, 3.2, 8);
  const stand = person(p);
  stand({ who: 'grandmother' }, 18, -4.6, 0.4);
  stand({ who: 'aunty' }, 19.3, -4.7, -0.5);
  stand({ who: 'doctor' }, 0.5, -5, Math.PI);
  stand({ who: 'uncle' }, -12.6, -34, 0.3);
  stand({ who: 'student' }, -0.6, -36, 0);
};
