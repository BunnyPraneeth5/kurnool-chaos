import type { Look as Person } from '../people/figure';
import { post } from '../police/stations';
import { text } from '../police/kit';
import { lawn, put, TAR, wire } from './campusParts';
import { band, bed, bench, many, parapet, prism, rail, solar, tanks, walls, type Box } from './hospitalParts';
import { oldTree, palm } from './officeParts';
import { block } from '../police/stations';
import { board, cross, hull, SIDES, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';
import { lay } from './schoolParts';
import { dice } from './wear';

// The operation theatres (Hospital Side, step 2, number 2 on the drawing): the newest block of the
// hospital, closed walls where the theatres are, steel air pipes, and a helipad over the roof. Plot:
// x to the right from the campus road in front, z 0 at that road.

const CREAM = 0xf0e3bf, PALE = 0xf7efda, PINK = 0xd8928c, BAND = 0x8a2f33, BLUE = 0x1f3f9a, TEAL = 0x3f7f78, CAP = 0xcfc09a, STEEL = 0xb4bac0, DECK = 0x5b6068, YELLOW = 0xe8b923;
const F = 3.9, LOW = F * 2, TOP = F * 5;
/** The broad lower part, and the high part on it. */
const X0 = -34.6, X1 = 25.4, BACK = -66, FRONT = -25, A0 = -27, A1 = 17.8, AB = -62, AF = -30;
const MID = (A0 + A1) / 2, PADZ = (AB + AF) / 2 + 1, PAD = TOP + 3, R = 12.6;

function building(p: CivicPlan): void {
  const h = p.house, r = dice(64), low = walls(h, X0, X1, BACK, FRONT), up = walls(h, A0, A1, AB, AF);
  hull(p, X0, X1, BACK, FRONT, 0, LOW, CREAM);
  band(h, X0, X1, BACK, FRONT, p.deep, 0.9, 0.08, PALE);
  band(h, X0, X1, BACK, FRONT, F - 0.15, F + 0.25, 0.1, BAND);
  parapet(h, X0, X1, BACK, FRONT, LOW, 0.9, CREAM, CAP);
  many(h, CREAM, [[A0, A1, LOW, TOP, AB, AF]], 'fklr');
  parapet(h, A0, A1, AB, AF, TOP, 0.8, CREAM, CAP);
  // Below: wards and offices.
  for (const y of [1.2, F + 1.2]) {
    low.front.row(X0 + 1, MID - 9.5, 4, y, 2.4, 1.7, PALE, { split: 3 }).row(MID + 9.5, X1 - 1, 4, y, 2.4, 1.7, PALE, { split: 3 });
    low.back.row(X0 + 1, X1 - 1, 9, y, 2, 1.6, PALE);
    for (const s of [low.left, low.right]) s.row(BACK + 1, FRONT - 1, 6, y, 2.2, 1.7, PALE);
  }
  // Above: three floors of theatres. A closed wall with pink frames; only the corridor in the middle has glass.
  for (const s of [-1, 1]) {
    const at = (a: number, b: number): [number, number] => [Math.min(MID + s * a, MID + s * b), Math.max(MID + s * a, MID + s * b)], [a0, a1] = at(7, 21.4);
    for (let i = 2; i < 5; i++) {
      const y = i * F;
      up.front.put(PINK, [[a0, a1, y + 0.55, y + 0.85, 0, 0.3], [a0, a1, y + 3.1, y + 3.4, 0, 0.3]], 'ftb');
      // A small high window for each theatre.
      up.front.row(a0 + 0.6, a1 - 0.6, 4, y + 2, 1.5, 0.7, PALE, { split: 2, shade: false });
      up.back.row(a0 + 0.6, a1 - 0.6, 4, y + 1.6, 1.6, 1.2, PALE, { shade: false });
    }
    up.front.put(PINK, [a0, (a0 + a1) / 2, a1].map((a) => [a - 0.22, a + 0.22, LOW + 0.9, TOP, 0, 0.42] as const), 'flr');
  }
  up.front.glass(MID - 5.6, MID + 5.6, LOW + 1.2, TOP - 0.5, 7, 8, PALE, 0.24);
  for (let i = 3; i < 5; i++) up.front.put(BAND, [[MID - 5.8, MID + 5.8, i * F - 0.2, i * F + 0.2, 0, 0.42]], 'ftb');
  for (const s of [up.left, up.right]) for (let i = 2; i < 5; i++) s.row(AB + 1, AF - 1, 5, i * F + 1.9, 1.5, 0.8, PALE, { shade: false });
  cross(p, MID - 14.2, TOP - 5.6, AF + 0.1, 2.3, 'red', WHITE);
  // The way in: a wide porch for stretchers.
  low.front.door(MID, 4.2, 2.8, PALE, 0.02);
  for (const s of SIDES) low.front.glass(Math.min(MID + s * 3, MID + s * 8), Math.max(MID + s * 3, MID + s * 8), 0.5, 3, 4, 2, PALE);
  const z1 = FRONT + 7.5;
  many(h, 0xb9ae9c, [[MID - 8.6, MID + 8.6, p.deep, 0.12, FRONT, FRONT + 2.2]], 'flrt');
  many(h, PALE, [[MID - 9, MID + 9, 4, 4.5, FRONT, z1]]);
  many(h, BLUE, [[MID - 9, MID + 9, 4.5, 5.9, z1 - 0.35, z1 - 0.05], [MID - 9, MID - 8.7, 4.5, 5.9, FRONT, z1 - 0.35], [MID + 8.7, MID + 9, 4.5, 5.9, FRONT, z1 - 0.35]]);
  h.sign(17.6, 1.3, [MID, 5.2, z1], [0, 0, 0], BLUE, board('Operation theatres', '#ffffff', '#1f3f9a'));
  for (const x of [MID - 8, MID + 8]) for (const z of [z1 - 0.9, z1 - 5.4]) { h.drum(0.36, 4.6, TEAL, [x, 1.7, z], 'y', undefined, 12); post(p, x, z, 0.7, 4); }
  // The red lamp that burns while they work.
  h.box(4.6, 0.62, 0.16, 0x2a2b2f, [MID, 3.42, FRONT + 0.16], undefined, 0).sign(4.5, 0.54, [MID, 3.42, FRONT + 0.26], [0, 0, 0], 0xb3202a, text('OPERATION JARUGUTONDI', '#fff1d0', { back: '#b3202a', round: 0, fill: 0.74 }));
  // Steel air pipes: along the roof below, and up the walls.
  const pipes: Box[] = [[A1 + 1.6, A1 + 2.8, LOW + 0.5, LOW + 1.5, AB + 2, AF - 3], [A0 - 2.8, A0 - 1.6, LOW + 0.5, LOW + 1.5, AB + 2, AF - 3]];
  for (const z of [AB + 4, AB + 12, AF - 8]) for (const q of SIDES) { const x = q > 0 ? A1 : A0, a = x + q * 0.1, b = x + q * 1; pipes.push([Math.min(a, b), Math.max(a, b), LOW + 0.5, TOP - 1.4, z - 0.5, z + 0.5], [Math.min(x, x + q * 2), Math.max(x, x + q * 2), LOW + 0.6, LOW + 1.4, z - 0.4, z + 0.4]); }
  many(h, STEEL, pipes, 'fklrt');
  many(h, 0x8b929a, pipes.slice(0, 2).flatMap(([a, b, y0, y1, z0, zb]) => Array.from({ length: 7 }, (_, i): Box => { const z = z0 + ((i + 0.5) * (zb - z0)) / 7; return [a - 0.06, b + 0.06, y0 - 0.06, y1 + 0.06, z - 0.06, z + 0.06]; })), 'fklrt');
  for (const [x, z] of [[-31.4, -60], [-31.4, -54], [22, -60], [22, -52]]) many(h, 0xd9d9d2, [[x - 1.3, x + 1.3, LOW + 0.1, LOW + 1.7, z - 1, z + 1]], 'fklrt'), h.drum(0.8, 0.12, 0x3a3f46, [x, LOW + 1.76, z], 'y', undefined, 14);
  solar(h, X0 + 3, A0 - 4, -32, LOW, 2);
  tanks(h, [[21.4, -30], [23.2, -30]], LOW);
  // The stairs and the lift up to the helipad.
  many(h, CREAM, [[A0 + 1, A0 + 7, TOP, PAD + 2.8, AB + 1, AB + 7]], 'fklrt');
  many(h, BAND, [[A0 + 0.7, A0 + 7.3, PAD + 2.8, PAD + 3.05, AB + 0.7, AB + 7.3]], 'fklrtb');
  cross(p, A0 + 4, PAD + 1.3, AB + 7, 1.5, 'red', WHITE);
  helipad(p);
  // Years: younger than the rest, so mostly rain.
  const z = FRONT + 0.14;
  for (let x = X0; x < X1 - 1; x += 6) { const w = Math.min(6, X1 - x); put(p, r() < 0.5 ? 'drip' : 'drip2', x + w / 2, LOW + 0.1, FRONT + 0.06, w, 1.5, { flip: r() < 0.5 }); put(p, 'damp', x + w / 2, 0.6, z - 0.02, w, 1.2, { flip: r() < 0.5 }); if (r() < 0.4) put(p, 'flakes', x + 2, 0.5, z, 1.5, 0.8); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(p, i % 2 ? 'drip' : 'drip2', MID + s * (9.4 + i * 4.8), TOP - 0.6 - (i % 2) * F, AF + 0.06, 4.4, 2.2, { flip: i % 2 === 0 });
  put(p, 'drip', MID, 4.3, z1 + 0.02, 17.6, 0.6);
  put(p, 'crack', MID + 17, LOW + 3.4, AF + 0.07, 2.2, 3);
  put(p, 'brick', X0 + 3, 7.2, FRONT + 0.07, 2.2, 1.2);
  put(p, 'mould', X1 - 2, 6.6, FRONT + 0.07, 3, 2);
  for (const q of ['left', 'right'] as const) { const x = q === 'left' ? X1 + 0.12 : X0 - 0.12; put(p, 'drip', x, LOW - 0.6, (BACK + FRONT) / 2, 40, 2.6, { face: q }); put(p, 'damp', x, 0.7, (BACK + FRONT) / 2, 40, 1.4, { face: q }); }
  wire(h, [X0 + 1, 6.9, FRONT + 0.3], [MID - 9, 6.4, FRONT + 0.3], 0.7);
}

/** A round deck on steel legs, with its H, its ring, lamps and a wind bag. */
function helipad(p: CivicPlan): void {
  const h = p.house, ring = (r: number, n: number): [number, number][] => Array.from({ length: n }, (_, i): [number, number] => [MID + Math.sin((i / n) * Math.PI * 2) * r, PADZ + Math.cos((i / n) * Math.PI * 2) * r]), n = h.fine ? 28 : 16;
  const legs: Box[] = [];
  for (const x of [-8, 0, 8]) for (const z of [-8, 0, 8]) if (x || z) legs.push([MID + x - 0.2, MID + x + 0.2, TOP, PAD - 0.5, PADZ + z - 0.2, PADZ + z + 0.2]);
  many(h, 0x7b828a, legs, 'fklr');
  prism(h, DECK, ring(R, n), PAD - 0.5, PAD);
  prism(h, YELLOW, ring(R - 1.1, n), PAD, PAD + 0.03);
  prism(h, DECK, ring(R - 1.9, n), PAD + 0.03, PAD + 0.06);
  many(h, 0xf4f1ea, [[MID - 3.4, MID - 2, PAD, PAD + 0.1, PADZ - 4.4, PADZ + 4.4], [MID + 2, MID + 3.4, PAD, PAD + 0.1, PADZ - 4.4, PADZ + 4.4], [MID - 2, MID + 2, PAD, PAD + 0.1, PADZ - 0.7, PADZ + 0.7]], 't');
  // The net round the edge, and lamps on it.
  const edge = ring(R + 0.9, n / 2), lamps: Box[] = [];
  edge.forEach(([x, z], i) => {
    const [bx, bz] = edge[(i + 1) % edge.length];
    h.bar([x, PAD + 0.1, z], [bx, PAD + 0.1, bz], 0.06, STEEL, 4);
    h.bar([x, PAD + 0.1, z], [MID + (x - MID) * 0.92, PAD - 0.4, PADZ + (z - PADZ) * 0.92], 0.05, STEEL, 4);
    lamps.push([x - 0.14, x + 0.14, PAD + 0.1, PAD + 0.36, z - 0.14, z + 0.14]);
  });
  many(h, 'red', lamps, 'fklrt');
  // The way across from the stair house.
  many(h, 0x8b929a, [[A0 + 5, MID - R + 3.4, PAD - 0.3, PAD - 0.02, AB + 7, AB + 9]], 'fklrt');
  rail(h, [A0 + 5, AB + 9], [MID - R + 2.6, AB + 9], PAD, 0.9, STEEL, 0.9);
  const x = A1 - 1.6, z = AF - 1.8;
  h.bar([x, TOP, z], [x, PAD + 3.6, z], 0.06, 0xe5e6e8, 6);
  for (let i = 0; i < 4; i++) h.drum(0.36 - i * 0.06, 0.55, i % 2 ? 0xf4f1ea : 0xd8622c, [x + 0.4 + i * 0.55, PAD + 3.4 - i * 0.12, z], 'x', 0.42 - i * 0.06, 9);
}

function yard(p: CivicPlan): void {
  const y = p.yard;
  // In at one end, past the porch, out at the other.
  for (const x of [MID - 18, MID + 18]) lay(p, x - 3, x + 3, -13, 0, TAR, 0.09);
  lay(p, MID - 21, MID + 21, -19.5, -13, TAR, 0.09);
  lay(p, MID - 9, MID + 9, FRONT, -13, 0xb0a48f, 0.07);
  lawn(p, MID - 13.4, MID + 13.4, -11.4, -1.2);
  bed(p, MID - 7, MID + 7, -3.9, -2.4, 0.7, 0xf2b632, 0x5c8438);
  palm(p, MID - 10.6, -6.5, 8, 1);
  palm(p, MID + 10.6, -6.5, 8.4, 2);
  y.box(7.4, 1.1, 0.24, 0x1f3f9a, [MID, 0.95, -6.4], undefined, 0).sign(7.2, 1, [MID, 0.95, -6.26], [0, 0, 0], 0x1f3f9a, board(['Mellaga matladandi', 'Silence please'], '#ffffff', '#1f3f9a'));
  block(p, MID - 3.7, MID + 3.7, -6.6, -6.2, 1.5);
  for (const q of SIDES) y.box(0.3, 0.9, 0.3, 0xd9ccb0, [MID + q * 3, 0.2, -6.45], undefined, 0);
  for (const x of [X0 + 2, X0 + 6, X1 + 4, X1 + 9]) bench(p, x, -20.8);
  // Oxygen for the theatres, in its cage on the right side.
  const ox = 31.5, oz = -44;
  lay(p, ox - 4, ox + 4, oz - 5.5, oz + 5.5, 0xb0a48f, 0.07);
  for (const z of [-2.2, 2.2]) y.drum(1.25, 5.4, 0xeef0f0, [ox, 3.1, oz + z], 'y', undefined, 16).ball([1.25, 0.6, 1.25], 0xeef0f0, [ox, 5.8, oz + z], undefined, 12).box(2.6, 0.5, 2.6, 0x8d857a, [ox, 0.15, oz + z], undefined, 0);
  y.sign(3.4, 0.6, [ox, 1.9, oz + 5.06], [0, 0, 0], 0x1f3f9a, board('Oxygen', '#ffffff', '#1f3f9a')).bar([ox - 3.8, 4.6, oz], [X1 - 0.1, 4.6, oz], 0.1, STEEL, 6).bar([ox - 1, 4.6, oz - 1.6], [ox - 3.8, 4.6, oz], 0.1, STEEL, 6);
  for (const [a, b] of [[[ox - 3.8, oz + 5], [ox + 3.8, oz + 5]], [[ox - 3.8, oz - 5], [ox + 3.8, oz - 5]], [[ox - 3.8, oz - 5], [ox - 3.8, oz + 5]], [[ox + 3.8, oz - 5], [ox + 3.8, oz + 5]]] as const) rail(y, a, b, 0, 2.2, STEEL, 0.5);
  block(p, ox - 3.8, ox + 3.8, oz - 5, oz + 5, 2.3);
  for (const [x, z, h, r] of [[-33.6, -9, 9, 3], [32.4, -8, 9.4, 3.2], [32.4, -24, 8, 3], [-28, -76, 9.6, 3.8], [-9, -77, 10, 4], [11, -75, 9, 3.6], [30, -72, 9.6, 3.9]]) oldTree(p, x, z, h, r, 8);
  const r = dice(12);
  for (let i = 0; i < 10; i++) put(p, 'oil', MID + (r() - 0.5) * 36, 0.1, -19 + r() * 5, 1 + r() * 1.6, 0.8 + r(), { face: 'up', turn: r() * 6, yard: true });
  const stand = (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
  stand({ who: 'doctor' }, MID + 5.4, -16.4, -0.7);
  stand({ who: 'doctor' }, MID + 6.4, -15.6, -2.8);
  stand({ who: 'aunty' }, X0 + 3, -19.6, 0.3);
  stand({ who: 'grandmother' }, X0 + 5.2, -19.7, -0.4);
}

export const theatres: Builder = (p) => {
  p.dust = 0.1;
  building(p);
  yard(p);
};
