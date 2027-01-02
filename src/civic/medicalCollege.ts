import * as THREE from 'three';
import type { Look as Person } from '../people/figure';
import { text } from '../police/kit';
import { post } from '../police/stations';
import { auto, lawn, put, SAND, signPost, stall, TAR, weed, wire } from './campusParts';
import { bed, bench, fence, many } from './hospitalParts';
import { moved } from './level';
import { mass, nameSign, oldTree, REDS, tiles, windows as officeWindows } from './officeParts';
import { board, cityFlag, cross, hull, SIDES, slab, steps, windows } from './parts';
import type { Builder, CivicPlan } from './plans';
import { bigDoor, F, hall, lamp, lay, motorbikes, porch, put as plate, round, sign, ST, win, wing, type Look as Paint, type Side } from './schoolParts';
import { doctor, pulse } from './schools';
import { GATE_D_X } from './sites';
import { dice } from './wear';

// The Medical College at the main road (Hospital Side, step 4), as agreed from pictures
// (docs/design/places/hospital-side/college.ts): the wall with gate D, Doctor Chai and the skeleton
// the students took out for tea, the college round its square with the stone doctor in front, and
// the college office. Plots: x to the right (north) from the main road.

export const C: Paint = { wall: 0xf4efe2, trim: 0xffffff, band: 0x9c3f3a, post: 0xffffff, rail: 0x9c3f3a, door: 0x6d2b2a };
const PALE = 0xf7efda, BOARD = 0x7d2f2c, RED = '#7d2f2c';

const person = (p: CivicPlan) => (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };

// ---- The wall along the main road and gate D ----

/** Gate D: the college road goes through it. */
export const GATE_D = { x: GATE_D_X, wide: 9.4 } as const;
const WALL = -6.5;
/** Where the auto and the bike you can take wait, and the college bus and a car inside. */
export const COLLEGE_RANK = { z: -3.2, turn: 0.3, spots: [[-11, 'auto'], [-1.5, 'bike']] } as const;
export const COLLEGE_BUS = { x: -47, z: -10.2, turn: Math.PI / 2 } as const;
export const COLLEGE_CAR = { x: 17, z: -13.8, turn: -Math.PI / 2 } as const;

/** Old bones on a bench, with a glass of tea and a student card: borrowed from the anatomy block. */
function bones(p: CivicPlan, x: number, z: number): void {
  const y = p.yard, b = 0xece5cf, d = 0x24201c, s0 = 0.5;
  y.ball([0.23, 0.25, 0.26], b, [x, s0 + 0.93, z + 0.03], undefined, 12).box(0.14, 0.08, 0.13, b, [x, s0 + 0.79, z + 0.08]);
  for (const s of SIDES) y.ball([0.07, 0.075, 0.05], d, [x + s * 0.052, s0 + 0.93, z + 0.145], undefined, 7);
  y.box(0.1, 0.014, 0.012, d, [x, s0 + 0.8, z + 0.147], undefined, 0);
  y.bar([x, s0 + 0.05, z - 0.03], [x, s0 + 0.8, z], 0.026, b, 6).bar([x - 0.19, s0 + 0.67, z], [x + 0.19, s0 + 0.67, z], 0.02, b, 5).ball([0.3, 0.13, 0.16], b, [x, s0 + 0.08, z], undefined, 8);
  for (let i = 0; i < 4; i++) y.add(new THREE.TorusGeometry(0.135 - Math.abs(i - 1.4) * 0.012, 0.013, 4, 12).scale(1, 0.72, 1).rotateX(Math.PI / 2 + 0.16), b, [x, s0 + 0.35 + i * 0.08, z + 0.02]);
  for (const s of SIDES) y.bar([x + s * 0.1, s0 + 0.06, z + 0.03], [x + s * 0.13, s0 + 0.05, z + 0.45], 0.024, b, 5).bar([x + s * 0.13, s0 + 0.03, z + 0.46], [x + s * 0.13, 0.06, z + 0.42], 0.02, b, 5).box(0.07, 0.04, 0.22, b, [x + s * 0.13, 0.03, z + 0.5]);
  y.bar([x + 0.19, s0 + 0.66, z], [x + 0.27, s0 + 0.36, z + 0.05], 0.018, b, 5).bar([x + 0.27, s0 + 0.36, z + 0.05], [x + 0.17, s0 + 0.52, z + 0.28], 0.016, b, 5).drum(0.035, 0.1, 0xb5652a, [x + 0.16, s0 + 0.57, z + 0.3], 'y', 0.042, 8);
  y.bar([x - 0.19, s0 + 0.66, z], [x - 0.27, s0 + 0.36, z + 0.04], 0.018, b, 5).bar([x - 0.27, s0 + 0.36, z + 0.04], [x - 0.14, s0 + 0.12, z + 0.3], 0.016, b, 5);
  y.box(0.1, 0.13, 0.01, 0xffffff, [x, s0 + 0.38, z + 0.175], undefined, 0);
}

export const collegeWall: Builder = (p, s) => {
  const [w, d] = s.plot, y = p.yard, r = dice(44), between = (a: number, b: number): number => a + (b - a) * r(), G = GATE_D;
  p.dust = 0.16;
  // The watchman's room behind the wall, beside the gate.
  const x0 = -24.6, x1 = -21;
  hull(p, x0, x1, -11.8, -8.4, 0, 2.8, C.wall);
  slab(p, x0 - 0.5, x1 + 0.5, -12.3, -7.9, 2.8, 0.22, C.band);
  windows(p, -11.4, -8.8, 1, x0, 1.1, 1.5, 1.1, PALE, { turn: -1, shade: false });
  windows(p, x0 + 0.3, x1 - 0.3, 1, -8.4, 1.1, 1.7, 1.1, PALE, { shade: false });
  put(p, 'drip', (x0 + x1) / 2, 2.3, -8.37, 3.6, 0.9);
  moved(p, 0, WALL, () => {
    fence(p, [w, d + WALL], [[G.x, G.wide]], { wall: C.wall, trim: C.trim, pier: C.band, lamp: 0xffffff, gap: 0.6 }, false);
    for (const q of SIDES) {
      const x = G.x + q * G.wide / 2;
      y.box(1, 6.4, 1, C.wall, [x, 2.6, -0.35], undefined, 0).box(1.08, 1.3, 1.08, C.band, [x, 0.1, -0.35], undefined, 0).box(1.3, 0.2, 1.3, C.trim, [x, 5.9, -0.35], undefined, 0).ball([0.68, 0.68, 0.68], C.trim, [x, 6.32, -0.35], undefined, 12);
      post(p, x, -0.35, 1, 5.9);
      put(p, 'damp', x, 0.9, 0.2, 1, 0.9, { yard: true });
      put(p, 'drip', x, 4.9, 0.17, 0.96, 1.5, { yard: true });
      put(p, q > 0 ? 'flakes' : 'bare', x, 2.6, 0.175, 0.7, 1.1, { yard: true });
      // The iron leaves, folded back.
      const g = x - q * 0.7;
      for (const b of [0.2, 1.3, 2.5]) y.bar([g, b, -0.9], [g, b, -4.6], 0.04, 0x3c4149, 4);
      for (let i = 0; i <= 8; i++) y.bar([g, 0.15, -0.9 - i * 0.46], [g, 2.7, -0.9 - i * 0.46], 0.025, 0x3c4149, 4);
    }
    const wide = G.wide - 0.8;
    y.box(wide, 1.3, 0.44, C.band, [G.x, 5.05, -0.35], undefined, 0).box(wide + 0.2, 0.14, 0.64, C.trim, [G.x, 5.77, -0.35], undefined, 0).sign(wide - 0.3, 1.05, [G.x, 5.05, -0.1], [0, 0, 0], BOARD, board('Kurnool Medical College', '#ffffff', RED));
    put(p, 'drip2', G.x, 5.45, -0.09, wide, 0.5, { yard: true });
    put(p, 'rust', G.x + 3.5, 4.85, -0.085, 0.9, 0.8, { yard: true });
    const open = (x: number): boolean => Math.abs(x - G.x) > G.wide / 2 + 1.6;
    for (let x = -w / 2 + 1; x < w / 2 - 1.6; x += 3.2) {
      if (!open(x + 1.6)) continue;
      put(p, 'damp', x + 1.6, 0.34, -0.23, 3.2, 0.62, { flip: r() < 0.5, yard: true });
      if (r() < 0.3) put(p, r() < 0.5 ? 'bare' : 'flakes', x + 1.6, 0.42, -0.225, between(0.7, 1.5), 0.62, { yard: true });
    }
    for (const [kind, x] of [['posters', -4], ['posters', 12], ['notice', -54], ['posters', 34], ['posters', 62]] as const) put(p, kind, x, 0.41, -0.2, kind === 'notice' ? 1.5 : 2.4, 0.7, { yard: true });
    for (let i = 0; i < 26; i++) { const x = between(-w / 2 + 2, w / 2 - 2); if (open(x)) put(p, 'litter', x, 0.08, between(0.6, 5), between(1.6, 3.2), between(1, 2), { face: 'up', turn: r() * 6, yard: true }); }
    for (let i = 0; i < (y.fine ? 36 : 14); i++) { const x = between(-w / 2 + 1, w / 2 - 1); if (open(x)) weed(y, x, 0, r() < 0.6 ? between(0, 0.25) : between(-1.3, -0.7), between(0.4, 1)); }
  });
  stall(p, -19.6, -2.9, 'Doctor Chai', 0xb3202a, [{ who: 'teaSeller' }, { who: 'student' }, { who: 'doctor' }]);
  bench(p, -15.2, -2.6, 0, 0x8a5a36, 2.1);
  bones(p, -15.7, -2.6);
  y.box(1.5, 0.74, 0.06, 0x8a5a36, [-14.7, 0.4, -2.16], [-0.18, 0, 0], 0).sign(1.42, 0.66, [-14.7, 0.4, -2.12], [-0.18, 0, 0], 0x2b3a33, text('BEST STUDENT 1987', '#f4efe2', { back: '#2b3a33', fill: 0.6, round: 0 }));
  // A fruit cart on the other side of the gate.
  const cx = -41.5, cz = -2.7;
  many(y, 0x3d8fa8, [[cx - 1.15, cx + 1.15, 0.79, 0.91, cz - 0.6, cz + 0.6]]);
  for (const a of SIDES) for (const b of SIDES) y.wheel(cx + a * 0.8, 0.32, cz + b * 0.52, 0.32, 0.06, { rim: 0xb9bfc4, spokes: 6, hub: 0x6b5a48 });
  for (let i = 0; i < 27; i++) y.ball([0.17, 0.17, 0.17], [0xf08a24, 0xd1342f, 0xf2c230][Math.floor(i / 9)], [cx - 0.9 + (i % 9) * 0.06 + Math.floor(i / 9) * 0.66, 0.98 + (i % 3) * 0.06, cz - 0.35 + Math.floor((i % 9) / 3) * 0.3], undefined, 6);
  for (const a of SIDES) y.bar([cx + a * 1.05, 0.9, cz - 0.5], [cx + a * 1.05, 2.3, cz - 0.5], 0.025, 0x5c4436, 4);
  y.box(2.7, 0.04, 1.7, 0xf2b632, [cx, 2.3, cz - 0.1], [0.1, 0, 0], 0);
  p.solids.push({ pts: [[cx - 1.2, cz - 0.6], [cx + 1.2, cz - 0.6], [cx + 1.2, cz + 0.6], [cx - 1.2, cz + 0.6], [cx - 1.2, cz - 0.6]], h: 1.1 });
  auto(p, -8, -3.2, 0, 0x2f9e5b);
  lay(p, -54, -37, -12.6, -7.8, TAR, 0.08);
  signPost(p, -62, -8.2, 4.4, 'College bus stop', 2.5, 0.8);
  for (const [x, h, a] of [[-71, 9.4, 2.7], [-58, 9, 2.6], [-12, 8.6, 2.5], [14, 9.2, 2.6], [30, 8.8, 2.6], [44, 9.4, 2.7], [62, 9, 2.6], [77, 8.6, 2.6]]) oldTree(p, x, -10, h, a, 8);
  const stand = person(p);
  stand({ who: 'constable' }, -26.9, -5.2, 0.3);
  stand({ who: 'student' }, -13.4, -1.7, -1.5);
  stand({ who: 'doctor' }, -17.2, -1.6, 1.1);
  stand({ who: 'shopkeeper' }, cx, cz - 1.1, 0);
  stand({ who: 'aunty' }, cx + 0.4, cz + 1.3, 3.1);
  stand({ who: 'driver' }, -9.5, -1, 1);
};

// ---- The college round its square ----

export const medicalCollege: Builder = (p, s) => {
  const k = p.house, c = C, r = dice(33), M = 8, L = 24, FZ = -21.5, WZ = -27.1, V = 2.4, SIDE = 28, BACK = WZ - 7 - SIDE;
  p.dust = 0.16;
  const top = hall(p, c, [-M, M, WZ - 7, FZ], 4, [0, 1, 4, 1], { size: [2.2, 1.5] });
  const H = wing(p, c, { x: -L, z: WZ, t: 0 }, L - M, { floors: 3, deep: 7, wide: V, rooms: 2, back: 0, ends: [true, false], rail: 'bars' });
  wing(p, c, { x: M, z: WZ, t: 0 }, L - M, { floors: 3, deep: 7, wide: V, rooms: 2, back: 0, ends: [false, true], rail: 'bars' });
  // Two more wings and a hall close the square; their verandas look into it.
  wing(p, c, { x: -17.6, z: WZ - 7, t: 1 }, SIDE, { floors: 3, deep: 6.4, wide: V, rooms: 3, back: 2, ends: [false, false], rail: 'wall' });
  wing(p, c, { x: 17.6, z: BACK, t: 3 }, SIDE, { floors: 3, deep: 6.4, wide: V, rooms: 3, back: 2, ends: [false, false], rail: 'wall' });
  hall(p, c, [-L, L, BACK - 8.4, BACK], 3, [6, 1, 8, 1]);
  const face: Side = { x: 0, z: FZ, t: 0 };
  for (const u of [-7.6, -4.55, -1.52, 1.52, 4.55, 7.6]) plate(k, face, u - 0.3, u + 0.3, F, top, 0, 0.32, c.trim);
  for (const u of [-6.08, -3.04, 0, 3.04, 6.08]) for (const f of [1, 2, 3]) {
    const y = F + f * ST;
    plate(k, face, u - 1.22, u + 1.22, y + 0.8, y + 2.9, 0, 0.09, 'pane');
    plate(k, face, u - 0.04, u + 0.04, y + 0.8, y + 2.9, 0, 0.14, c.trim);
    plate(k, face, u - 1.22, u + 1.22, y - 0.1, y + 0.8, 0, 0.12, c.band);
    put(p, r() < 0.5 ? 'drip' : 'drip2', u, y + 0.45, FZ + 0.13, 2.3, 0.6, { flip: r() < 0.5 });
  }
  plate(k, face, -3.4, 3.4, top + 1, top + 3.3, -0.75, -0.25, c.wall);
  plate(k, face, -3.6, 3.6, top + 3.3, top + 3.48, -0.85, -0.15, c.trim);
  cross(p, 0, top + 2.15, FZ - 0.25, 1.6, 'red');
  for (const q of SIDES) pulse(k, face, q > 0 ? 1.1 : -3.1, q > 0 ? 3.1 : -1.1, top + 2, -0.2, 0.7, 'red');
  const at = porch(p, c, face, 0, 15.2, 0, 5.2, { cols: 6, round: 0.36, top: F + 2 * ST - 0.6, steps: 11 });
  bigDoor(k, face, 0, F, 3.4, 2.9, 0, c);
  for (const u of [-5.2, 5.2]) win(k, face, u, F + 1, 2.2, 1.7, c, false);
  plate(k, face, -7.7, 7.7, at.top, at.top + 1.7, 4.8, 5.26, c.band);
  plate(k, face, -7.8, 7.8, at.top + 1.7, at.top + 1.86, 4.7, 5.36, c.trim);
  sign(k, face, 0, at.top + 0.88, 5.26, 13.4, 1.3, BOARD, board(s.name, '#ffffff', RED));
  // A cloth banner that the students hung on the veranda.
  const sw = WZ + V;
  k.sign(11, 1.25, [16, F + ST + 0.55, sw + 0.16], [0, 0, 0.012], 0xf2c230, text('FRESHERS DAY - ANDARU RANDI!', '#8c1c2c', { back: '#f2c230', fill: 0.62, round: 0 }));
  // Age, as at the hospital.
  for (const q of SIDES) {
    const a = q > 0 ? M : -L, side = { face: q > 0 ? 'left' as const : 'right' as const }, sx = q * (L + 0.14);
    for (let i = 0; i < 4; i++) {
      const m = a + 2 + i * 4, flip = r() < 0.5;
      put(p, flip ? 'drip' : 'drip2', m, H + 0.5, sw + 0.22, 4, 0.75, { flip });
      for (const f of [1, 2]) put(p, 'drip', m, F + f * ST - 0.24, sw + 0.105, 4, 0.4, { flip: !flip });
      for (const f of [0, 1, 2]) put(p, 'drip2', m, F + (f + 1) * ST - 0.9, WZ + 0.03, 4, 0.7, { flip });
    }
    for (let z = WZ - 4; z > BACK - 7; z -= 8) {
      put(p, r() < 0.5 ? 'drip' : 'drip2', sx, H - 0.75, z, 8, 1.6, side);
      put(p, 'damp', sx, 0.5, z, 8, 1, side);
      if (r() < 0.5) put(p, r() < 0.5 ? 'crack' : 'flakes', sx + q * 0.01, 3 + r() * 5, z + 1, 1.2, 2.2, side);
    }
    put(p, 'drip', q * 6.1, top + 0.5, FZ + 0.22, 3.6, 0.7);
  }
  put(p, 'brick', -L - 0.15, 7.4, -38, 2.4, 1.6, { face: 'right' });
  put(p, 'brick', 21.4, H + 0.42, sw + 0.24, 1.9, 0.6);
  put(p, 'drip', 0, top + 2.6, FZ - 0.24, 6.4, 1.1);
  put(p, 'drip2', -5, at.top + 1.3, FZ + 5.28, 5, 0.6);
  // One pane is a board now.
  k.box(1.16, 2, 0.05, 0x9a7447, [-3.66, F + 2 * ST + 1.85, FZ + 0.17], [0, 0, 0.03], 0).box(1.2, 0.2, 0.05, 0x7d5c37, [-3.66, F + 2 * ST + 1.85, FZ + 0.21], [0, 0, 0.6], 0);
  for (const [a, b] of [[-32, -46], [-46, -60]]) wire(k, [-L - 0.2, 9.8, a], [-L - 0.2, 9.8, b], 0.6);
  for (const [x, h, z] of [[-20, H + 0.95, sw], [13, H + 0.95, sw], [6.8, top + 0.95, FZ]]) weed(k, x, h, z, 1);

  // The drive from gate D's road, the lawns and the stone doctor.
  lay(p, -28, 24, -15.9, -11.3, TAR, 0.09);
  lawn(p, -24.5, -7.6, -10.4, -1.2);
  lawn(p, 7.6, 24.5, -10.4, -1.2);
  round(p, 0, -6, 4.7, SAND, 0.1);
  round(p, 0, -6, 3.9, 0x87994f, 0.15);
  round(p, 0, -6, 2.2, SAND, 0.2);
  doctor(p, 0, -6);
  for (let i = 0; i < 14; i++) p.yard.ball([0.8, 0.6, 0.8], i % 3 ? 0x4a8038 : 0xe0607a, [Math.sin((i / 14) * 6.283) * 3.3, 0.3, -6 + Math.cos((i / 14) * 6.283) * 3.3], undefined, 7);
  bed(p, -22, -11, -3, -1.8, 0.6, 0xe4573d, 0x5c8438);
  oldTree(p, -20.4, -6.4, 7.6, 2.8, 8);
  oldTree(p, 21, -5.4, 7.6, 2.8, 8);
  for (const x of [-7, 7]) lamp(p, x, -10.8);
  cityFlag(p, 11, -5, 9);
  motorbikes(p, 13, 19, -8.6, 6);
  for (const x of [-15.4, -11.6]) bench(p, x, -6.6);
  for (let i = 0; i < 8; i++) put(p, 'oil', -24 + r() * 46, 0.14, -15 + r() * 3, 1.3, 1, { face: 'up', turn: r() * 6, yard: true });
  // The notice board where everybody looks for the marks.
  const nz = -18.4, nx = -18, y = p.yard;
  many(y, 0x6d4a2c, [[nx - 1.5, nx + 1.5, 1, 2.5, nz - 0.06, nz + 0.06]]);
  many(y, C.band, [[nx - 1.55, nx + 1.55, 2.5, 3, nz - 0.07, nz + 0.05]]);
  y.sign(3, 0.42, [nx, 2.75, nz + 0.09], [0, 0, 0], C.band, board('Exam results', '#ffffff', '#9c3f3a'));
  many(y, 0xf7f5ec, Array.from({ length: 8 }, (_, i) => { const x = nx - 1.05 + (i % 4) * 0.7, b = 2.08 - Math.floor(i / 4) * 0.66; return [x - 0.25, x + 0.25, b - 0.28, b + 0.28, nz + 0.06, nz + 0.08] as const; }), 'f');
  for (const x of [nx - 1.4, nx + 1.4]) { y.bar([x, -0.2, nz - 0.1], [x, 2.9, nz - 0.1], 0.05, 0x6b5a48, 5); post(p, x, nz - 0.1, 0.2, 2.6); }
  // The old tree in the square.
  oldTree(p, 0, -48, 11, 4.2, 8);
  const stand = person(p);
  stand({ who: 'student' }, nx - 1, nz + 1.3, 3.1);
  stand({ who: 'doctor' }, nx, nz + 1.2, 3.3);
  stand({ who: 'student' }, nx + 1, nz + 1.4, 2.9);
  stand({ who: 'student' }, 9.6, -17.4, 0.6);
  stand({ who: 'student' }, 10.5, -16.9, -1.8);
  stand({ who: 'doctor' }, -9.8, -17.2, 1.2);
};

// ---- The college office ----

/** One tiled house, its narrow end to the road. */
export const collegeOffice: Builder = (p) => {
  const k = p.house, c = REDS, X = 11, Z = -7, B = -53;
  p.dust = 0.16;
  mass(p, -X, X, B, Z, 7.6, c, { edge: 0 });
  tiles(k, -X - 1, X + 1, B - 1, Z + 1, 7.75, 3.6, 10);
  for (const f of [1.3, 4.9]) {
    for (const q of SIDES) officeWindows(p, Math.min(q * 3.6, q * 10.4), Math.max(q * 3.6, q * 10.4), 2, Z, f, 1.7, 1.9, c.trim);
    for (const q of SIDES) officeWindows(p, B + 1, Z - 1, 8, q * X, f, 1.7, 1.9, c.trim, { turn: q });
  }
  k.box(2.4, 2.9, 0.14, c.trim, [0, 1.45, Z + 0.06], undefined, 0).box(2, 2.7, 0.14, 0x6e452b, [0, 1.35, Z + 0.1], undefined, 0);
  steps(p, 0, Z, 4);
  slab(p, -2.4, 2.4, Z, Z + 2.2, 3.1, 0.22, c.band);
  nameSign(k, 'College office', 7.5, 0.85, [0, 4.15, Z + 0.2], c);
  put(p, 'drip', 0, 6.8, Z + 0.05, 21, 1.3);
  put(p, 'damp', 0, 0.5, Z + 0.09, 21, 1);
  put(p, 'crack2', -5, 4.6, Z + 0.06, 1.4, 2.6);
  for (const q of SIDES) { const o = { face: q > 0 ? 'left' as const : 'right' as const }; put(p, 'drip', q * (X + 0.05), 6.7, (B + Z) / 2, 44, 1.5, o); put(p, 'damp', q * (X + 0.09), 0.5, (B + Z) / 2, 44, 1.1, o); }
  for (const q of SIDES) bed(p, Math.min(q * 4, q * 10), Math.max(q * 4, q * 10), -3.6, -2.4, 0.6, 0xf2b632, 0x5c8438);
  lay(p, -2, 2, Z, 0, SAND, 0.08);
  const stand = person(p);
  stand({ who: 'uncle' }, 3, -2.8 + 1.4, 0.4);
  stand({ who: 'student' }, 2.1, -1.2, 1.6);
};
