import type { Look as Person } from '../people/figure';
import { block, post } from '../police/stations';
import { auto, garden, lawn, put, TAR, weed, wire } from './campusParts';
import { band, bed, bench, many, parapet, solar, tanks, Wall, walls, type Box } from './hospitalParts';
import { moved } from './level';
import { oldTree, palm } from './officeParts';
import { board, cross, hull, SIDES, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';
import { lay } from './schoolParts';
import { dice, type Face, type Mark } from './wear';

// The main block of the Government Hospital, turned to the main road (Hospital Side, step 2). The
// look was agreed from pictures (docs/design/places/hospital-side/front.ts): old government
// concrete, open corridors with clothes out to dry, rain stains and a few patches of bare brick.
// Plot: x to the right from the street, z 0 at the front road inside the wall (campusGround.ts).

const CREAM = 0xf0e3bf, PALE = 0xf7efda, SHADE = 0xc3b48f, PINK = 0xd8928c, ROSE = 0xe7b0a8, HOLE = 0x7c4446, BAND = 0x8a2f33, BLUE = 0x1f3f9a, SALMON = 0xcd8a6e, TEAL = 0x3f7f78, CAP = 0xcfc09a;
const WASH = [0xd8433c, 0x3d8fd6, 0xf2c230, 0xf4f1ea, 0x2f9e6b, 0xb0569a];
/** Height of a floor, and how many. */
const F = 3.9, N = 4, TOP = F * N;
/** The middle part's half width; where a wing ends; where its stair tower ends. */
const MX = 15, WING = 35.2, END = 43.8;
/** The middle's front wall and the height of its roof. */
const Z1 = -24.4, BACK = -58.4, M_TOP = TOP + 1.6;
/** The porch: its front edge, where vehicles stop. */
export const PORCH = { x: 9.6, z: -11.9 } as const;

/** Two windows with a pierced panel between them, in one pink frame. */
function pair(w: Wall, a: number, y0: number, hi: number, half: number): void {
  const m = half * 0.24, glass: [number, number][] = SIDES.map((s) => [Math.min(a + s * (m + 0.12), a + s * (half - 0.18)), Math.max(a + s * (m + 0.12), a + s * (half - 0.18))]);
  w.put(PINK, [[a - half, a + half, y0 - 0.2, y0 + hi + 0.2, 0, 0.16]]);
  w.put('pane', glass.map(([a0, a1]) => [a0, a1, y0, y0 + hi, 0, 0.22] as const), 'f');
  w.put(PALE, glass.flatMap(([a0, a1]) => [[(a0 + a1) / 2 - 0.04, (a0 + a1) / 2 + 0.04, y0, y0 + hi, 0, 0.27] as const, [a0, a1, y0 + hi * 0.66, y0 + hi * 0.66 + 0.07, 0, 0.27] as const]), 'flrt');
  w.screen(a - m, a + m, y0, y0 + hi, ROSE, HOLE, 0.24, 0.46);
}

/** Stains under each window and along the top of a plain wall, and damp at its foot. */
function aged(p: CivicPlan, r: () => number, x0: number, x1: number, z: number, top: number, sills: readonly (readonly [number, number, number])[]): void {
  const w = x1 - x0;
  put(p, 'drip', x0 + w / 2, top - 1.3, z, w, 2.6);
  put(p, 'damp', x0 + w / 2, 0.9, z, w, 1.8, { flip: true });
  for (const [x, at, wide] of sills) if (r() < 0.9) put(p, r() < 0.6 ? 'drip' : 'drip2', x, at - 0.8, z, wide * 0.95, 1.5, { flip: r() < 0.5 });
}

/** Four floors of open corridors before the wards. */
function corridors(p: CivicPlan, r: () => number, x0: number, x1: number, zWall: number, zEdge: number, bays: number): void {
  const h = p.house, step = (x1 - x0) / bays, wall = new Wall(h, 'front', zWall), pillars: Box[] = [], low: Box[] = [], caps: Box[] = [], edge: Box[] = [], holes: Box[] = [];
  const doors = Array.from({ length: bays }, (_, b) => b).filter((b) => b % 3 === 1), between = (a: number, b: number): number => a + (b - a) * r();
  many(h, SHADE, [[x0, x1, p.deep, TOP, zWall - 0.02, zWall + 0.03]], 'f');
  many(h, 0x9d9484, [[x0, x1, p.deep, 0.05, zWall, zEdge - 0.05]], 'ftlr');
  block(p, x0, x1, zWall, zEdge, TOP);
  for (let i = 0; i < N; i++) {
    const a0 = i * F;
    edge.push([x0, x1, a0 + F - 0.34, a0 + F, zWall, zEdge + 0.12]);
    for (let b = 0; b < bays; b++) {
      const a = x0 + step * b;
      if (i || b % 3 !== 1) { low.push([a + 0.2, a + step - 0.2, a0, a0 + 1, zEdge - 0.3, zEdge - 0.12]); caps.push([a + 0.2, a + step - 0.2, a0 + 1, a0 + 1.1, zEdge - 0.36, zEdge - 0.06]); }
      if (i) for (let q = 0; q < 5; q++) { const m = a + 0.7 + ((step - 1.4) * q) / 4; holes.push([m - 0.13, m + 0.13, a0 + 0.36, a0 + 0.68, zEdge - 0.3, zEdge - 0.07]); }
    }
    wall.row(x0, x1, bays, a0 + 1.1, step * 0.5, 1.7, PALE, { split: 3, shade: false, skip: (b) => b % 3 === 1 });
    wall.put(TEAL, doors.map((b) => { const a = x0 + step * (b + 0.5); return [a - 0.75, a + 0.75, a0 + 0.05, a0 + 2.5, 0, 0.1] as const; }), 'flrt');
  }
  for (let b = 0; b <= bays; b++) { const x = x0 + step * b; pillars.push([x - 0.22, x + 0.22, p.deep, TOP, zEdge - 0.42, zEdge]); }
  many(h, CREAM, pillars, 'fklr');
  many(h, CREAM, low, 'fkt');
  many(h, PINK, caps, 'ftb');
  many(h, PALE, edge, 'ftblr');
  many(h, HOLE, holes, 'f');
  for (let i = 0; i < N; i++) for (let b = 0; b < bays; b++) {
    const m = x0 + step * (b + 0.5), a0 = i * F;
    if (i && r() < 0.42) put(p, r() < 0.5 ? 'drip' : 'drip2', m, a0 + 0.5, zEdge - 0.05, step - 0.5, 1, { flip: r() < 0.5 });
    if (r() < 0.1) put(p, r() < 0.5 ? 'bare' : 'flakes', m + between(-0.5, 0.5), a0 + 0.52, zEdge - 0.045, between(0.8, 1.6), 0.9);
    if (r() < 0.34) put(p, 'drip', m, a0 + F - 0.17, zEdge + 0.13, step, 0.34, { flip: r() < 0.5 });
    if (r() < 0.34) put(p, 'drip2', x0 + step * b, a0 + F - 1.4, zEdge + 0.02, 0.44, 2.1);
  }
  for (let b = 0; b < bays; b++) if (r() < 0.8) put(p, b % 2 ? 'drip' : 'drip2', x0 + step * (b + 0.5), TOP + 0.24, zEdge + 0.14, step, 1.15, { flip: r() < 0.5 });
  // Clothes put out to dry on the low walls by the patients' families.
  const wash = dice(x0 > 0 ? 31 : 17);
  for (let i = 1; i < N; i++) for (let b = 0; b < bays; b++) {
    const c = WASH[Math.floor(wash() * 6)], at = x0 + step * (b + 0.3 + wash() * 0.35);
    if (wash() < 0.34) many(h, c, [[at - 0.37, at + 0.37, i * F + 0.43, i * F + 1.15, zEdge - 0.05, zEdge + 0.01], [at - 0.37, at + 0.37, i * F + 1.11, i * F + 1.16, zEdge - 0.38, zEdge]], 'ftlr');
  }
  // Boards where the glass is gone.
  for (const [b, i] of [[3, 2], [5, 1], [0, 3]]) h.box(1.9, 1.2, 0.05, 0x9a7447, [x0 + step * (b + 0.5), i * F + 1.95, zWall + 0.24], [0, 0, 0.07], 0).box(1.9, 0.22, 0.05, 0x7d5c37, [x0 + step * (b + 0.5), i * F + 1.7, zWall + 0.28], [0, 0, -0.2], 0);
}

function middle(p: CivicPlan, r: () => number): void {
  const h = p.house, w = walls(h, -MX, MX, BACK, Z1), f = w.front, a = 5.2;
  hull(p, -MX, MX, BACK, Z1, 0, M_TOP, CREAM);
  band(h, -MX, MX, BACK, Z1, p.deep, 3.7, 0.06, PALE);
  band(h, -MX, MX, BACK, Z1, 3.7, 4.35, 0.12, BAND);
  parapet(h, -MX, MX, BACK, Z1, M_TOP, 0.9, CREAM, CAP);
  f.put(PINK, [[-a - 0.35, a + 0.35, 4.35, 16.1, 0, 0.3], [-a - 0.6, -a - 0.1, 4.35, 16.4, 0, 0.55], [a + 0.1, a + 0.6, 4.35, 16.4, 0, 0.55], [-a - 0.6, a + 0.6, 16, 16.45, 0, 0.6]]);
  for (const y0 of [4.8, 8.6, 12.4]) {
    f.screen(-a + 0.3, a - 0.3, y0 + 2.4, y0 + 3.2, ROSE, HOLE, 0.36, 0.66);
    for (const s of SIDES) f.screen(Math.min(s * (a - 0.3), s * (a - 1.4)), Math.max(s * (a - 0.3), s * (a - 1.4)), y0, y0 + 2.2, ROSE, HOLE, 0.36, 0.55);
    f.glass(-a + 1.7, a - 1.7, y0, y0 + 2.1, 8, 3, PALE, 0.38);
    f.put(PALE, [[-a + 1.5, a - 1.5, y0 + 2.1, y0 + 2.24, 0, 0.75]]);
    for (const x of [-10.4, 10.4]) pair(f, x, y0 + 0.1, 2.1, 2.3);
  }
  f.ac([[-7, 7.6], [13.6, 11.3], [-13.6, 11.3]]);
  // The back looks at the inner garden.
  for (let i = 0; i < N; i++) w.back.row(-MX, MX, 7, i * F + 1.2, 1.9, 1.7, PALE, { skip: (b) => !i && b === 3 });
  w.back.door(0, 2.6, 2.6, PALE, 0.02).ac([[-8.6, 7.8], [4.4, 11.6]]);
  for (const s of [w.left, w.right]) s.row(-41, Z1 - 4, 3, TOP - 2.6, 1.6, 1.7, PALE);
  // The way in under a wide porch, where the drop-off road ends.
  const z1 = PORCH.z, x1 = PORCH.x;
  f.door(0, 3.4, 2.7, PALE, 0.02);
  for (const s of SIDES) f.glass(Math.min(s * 2.4, s * 7.6), Math.max(s * 2.4, s * 7.6), 0.5, 2.9, 4, 2, PALE);
  many(h, 0xb9ae9c, [[-8.4, 8.4, p.deep, 0.14, Z1, Z1 + 2.4]], 'flrt');
  many(h, SALMON, [[-x1, x1, 4, 4.7, Z1, z1]]);
  many(h, BLUE, [[-x1, x1, 4.7, 6.3, z1 - 0.35, z1 - 0.05], [-x1, -x1 + 0.3, 4.7, 6.3, z1 - 3.4, z1 - 0.35], [x1 - 0.3, x1, 4.7, 6.3, z1 - 3.4, z1 - 0.35]]);
  h.sign(19.1, 1.5, [0, 5.5, z1], [0, 0, 0], BLUE, board('Administrative & out patient block', '#ffffff', '#1f3f9a'));
  for (const x of [-8.4, -4.9, 4.9, 8.4]) for (const z of [z1 - 1, z1 - 7]) { h.drum(0.42, 4.6, TEAL, [x, 1.7, z], 'y', undefined, 14).box(1.1, 0.3, 1.1, SALMON, [x, 3.84, z], undefined, 0); post(p, x, z, 0.8, 4); }
  // On the roof: the cross.
  many(h, CREAM, [[-4.4, 4.4, M_TOP, M_TOP + 4.4, Z1 - 10, Z1 - 3]]);
  many(h, BAND, [[-4.8, 4.8, M_TOP + 4.4, M_TOP + 4.7, Z1 - 10.4, Z1 - 2.6]]);
  cross(p, 0, M_TOP + 2.7, Z1 - 3, 2.4, 'red', WHITE);
  tanks(h, [[-10, BACK + 5], [-8, BACK + 5], [10, BACK + 5]], M_TOP);
  const z = Z1 + 0.05;
  for (const s of SIDES) aged(p, r, Math.min(s * 6, s * MX), Math.max(s * 6, s * MX), z + 0.08, M_TOP + 0.8, [4.9, 8.7, 12.5].map((q) => [s * 10.4, q - 0.25, 4.4] as const));
  for (const y0 of [8.6, 12.4]) put(p, 'drip', 0, y0 - 0.3, Z1 + 0.68, 9, 0.5);
  put(p, 'drip', 0, 15.4, Z1 + 0.33, 10.4, 1.1);
  put(p, 'drip', 0, 4.35, z1 + 0.02, 19, 0.7);
  put(p, 'drip2', 0, 5.75, z1 + 0.03, 19, 0.9);
  put(p, 'crack', -12.4, 6.6, z + 0.02, 2.6, 3.4);
  put(p, 'patch', 13, 7.1, z + 0.01, 1.5, 1.2);
  put(p, 'brick', -14, 15.4, z + 0.02, 1.9, 2.2);
}

/** The stair towers at both ends: plain walls, where age shows most. */
function endTower(p: CivicPlan, r: () => number, q: 1 | -1): void {
  const h = p.house, x0 = Math.min(q * WING, q * END), x1 = Math.max(q * WING, q * END), z0 = -44.4, z1 = -23, hi = TOP + 1.2, w = walls(h, x0, x1, z0, z1), m = (x0 + x1) / 2;
  hull(p, x0, x1, z0, z1, 0, hi, CREAM);
  band(h, x0, x1, z0, z1, p.deep, 1, 0.08, PALE);
  band(h, x0, x1, z0, z1, F - 0.2, F + 0.25, 0.07, BAND);
  parapet(h, x0, x1, z0, z1, hi, 0.9, CREAM, CAP);
  for (let i = 0; i < N; i++) {
    for (const s of SIDES) pair(w.front, m + s * 2.05, i * F + 1.2, 1.8, 1.7);
    w[q > 0 ? 'left' : 'right'].row(z0 + 2, z1 - 1, 5, i * F + 1.2, 1.5, 1.6, PALE);
    w.back.row(x0, x1, 2, i * F + 1.2, 1.5, 1.6, PALE);
  }
  if (q > 0) w.front.ac([[m, 8.1]]);
  else {
    // The old cooler hangs from one screw, a pane is gone.
    h.box(0.9, 0.6, 0.42, 0xcfc8b8, [m, 8.35, z1 + 0.34], [0, 0, 0.42], 0).box(0.46, 0.42, 0.03, 0x4a4f56, [m - 0.1, 8.32, z1 + 0.57], [0, 0, 0.42], 0);
    h.box(1.15, 1.75, 0.05, 0x9a7447, [m + 2.95, F * 2 + 2.1, z1 + 0.3], [0, 0, 0.04], 0).box(1.2, 0.2, 0.05, 0x7d5c37, [m + 2.95, F * 2 + 2.1, z1 + 0.34], [0, 0, 0.5], 0);
  }
  tanks(h, [[m - 1.5, z1 - 4.4], [m + 1.2, z1 - 4.4]], hi);
  h.bar([x0 + 0.35, p.deep, z1 + 0.14], [x0 + 0.35, hi, z1 + 0.14], 0.07, 0xb9a98a, 6);
  const z = z1 + 0.1, face: Face = q > 0 ? 'left' : 'right', x = q > 0 ? x1 + 0.1 : x0 - 0.1;
  aged(p, r, x0, x1, z, hi + 0.8, Array.from({ length: N }, (_, i) => SIDES.map((s) => [m + s * 2.05, i * F + 0.95, 3.2] as const)).flat());
  put(p, 'drip', x, hi - 0.9, (z0 + z1) / 2, 20, 3, { face });
  put(p, 'damp', x, 0.9, (z0 + z1) / 2, 20, 1.8, { face });
  const more: [Mark, number, number, number, number][] = [['rust', x0 + 0.5, 6, 0.7, 2], ['patch', m + 2.7 * q, 8, 1.5, 1], ['crack2', m - q * 0.1, 11.6, 1.8, 3.2], ['mould', x1 - 1.6, hi - 0.4, 3, 1.8], q > 0 ? ['brick', x1 - 1.6, 4.55, 3, 1.4] : ['brick', x0 + 1.8, 15.6, 3, 1.7]];
  for (const [kind, mx, y, w1, h1] of more) put(p, kind, mx, y, z + 0.02, w1, h1, { flip: q > 0 });
}

/** The yard before it: drop-off, lawns, trees, and an auto that brought somebody. */
function yard(p: CivicPlan): void {
  const r = dice(77), between = (a: number, b: number): number => a + (b - a) * r();
  lay(p, -44.6, 44.6, -24.4, -20.6, 0xbcb09a, 0.07);
  lay(p, -4.4, 4.4, -24, 0, TAR, 0.09);
  lay(p, -PORCH.x, PORCH.x, -22, PORCH.z, 0xb0a48f, 0.08);
  for (const q of SIDES) {
    lawn(p, Math.min(q * 7, q * 41), Math.max(q * 7, q * 41), -19.4, -1.6);
    bed(p, Math.min(q * 9, q * 20), Math.max(q * 9, q * 20), -4.6, -3, 0.7, q > 0 ? 0xe2558c : 0xf2b632, 0x5c8438);
    for (const x of [24, 31]) bench(p, q * x, -3.9);
    oldTree(p, q * 29, -11.6, 8.6, 3.2);
    oldTree(p, q * 39, -6, 7.6, 2.8, 8);
    palm(p, q * 12, -8.6, 8.4, q);
  }
  for (let i = 0; i < 12; i++) put(p, 'oil', between(-4, 4), 0.1, between(-22, -1), between(1, 2.4), between(0.8, 1.6), { face: 'up', turn: r() * 6, yard: true });
  for (let i = 0; i < 12; i++) put(p, 'litter', between(-44, 44), 0.09, between(-23.6, -20.8), between(1.6, 3), between(1, 2), { face: 'up', turn: r() * 6, yard: true });
  auto(p, -2.6, -6.5, 0);
}

/** The Government Hospital: the busiest and biggest, and the best known. */
export const general: Builder = (p) => {
  const h = p.house, r = dice(42);
  p.dust = 0.16;
  middle(p, r);
  for (const q of SIDES) {
    const x0 = Math.min(q * MX, q * WING), x1 = Math.max(q * MX, q * WING), back = new Wall(h, 'back', -42.4);
    hull(p, x0, x1, -42.4, -27.4, 0, TOP, CREAM);
    corridors(p, r, x0, x1, -27.4, -24.6, 7);
    for (let i = 0; i < N; i++) back.row(x0, x1, 6, i * F + 1.2, 1.9, 1.6, PALE);
    parapet(h, x0, x1, -42.4, -24.6, TOP, 0.8, CREAM, CAP);
    solar(h, Math.min(q * 19, q * 30), Math.max(q * 19, q * 30), -33, TOP, 2);
    tanks(h, [[q * 32.6, -30.4]], TOP);
    endTower(p, r, q);
    wire(h, [q * 15.2, 11.4, -24.2], [q * 25, 11.6, -24.2], 0.8);
    wire(h, [q * 25, 11.6, -24.2], [q * 35.6, 11.1, -22.8], 1.1);
    wire(h, [q * 35.5, 16, -22.75], [q * 35.5, 2.6, -22.75], 0, 1);
    wire(h, [q * 35.5, 7.4, -22.7], [q * 43.4, 7.5, -22.7], 0.35);
  }
  for (const [x, at, z] of [[-28, TOP + 0.9, -24.7], [21, TOP + 0.9, -24.7], [-41.5, TOP + 2.2, -23.1]]) weed(h, x, at, z, 1.1);
  yard(p);
  // Behind it, between the theatres and the main block: the garden where families wait.
  garden(p, -20, 20, -100.6, -64);
  lay(p, -1.3, 1.3, -64, BACK, 0xc4b48f, 0.08);
  for (const q of SIDES) { oldTree(p, q * 33, -58, 9.4, 3.7, 8); oldTree(p, q * 31, -88, 9, 3.6, 8); }
  const stand = (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
  moved(p, 0, 15.6, () => {
    stand({ who: 'doctor' }, 5.6, -15.8, -2.4);
    stand({ who: 'aunty' }, -2.9, -29.8, Math.PI);
    stand({ who: 'uncle' }, 6.6, -31.4, 0.2);
    stand({ who: 'grandmother' }, -6.6, -33.5, 0.9);
    stand({ who: 'student' }, -7.4, -32.6, 2.6);
  });
  stand({ who: 'aunty' }, 6.5, -82, 2.2);
  stand({ who: 'uncle' }, 7.5, -81.2, -1);
};
