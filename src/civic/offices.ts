import * as THREE from 'three';
import { block, pot, post, tank } from '../police/stations';
import { text, type Draw, type Kit } from '../police/kit';
import type { Builder, CivicPlan } from './plans';
import { CREAM, IRON, RED, SIDES, STONE, WHITE, cityFlag, hull, slab, steps } from './parts';
import * as o from './officeParts';
import { BLUES, GOLD, REDS, TILE, WATER, WOOD, windowAt, windows, type Look } from './officeParts';

// The eight government buildings (Bunny, 2027-01-01). All of them have cream walls, a deep red or
// blue band, a big gate with the name, the city's flag and a tidy yard; the shape of each comes from
// its work. Seen from the road, +x is on the right.

const BLOOM = [0xe24a5a, 0xf0a52e, 0xf4f1ea, 0xd35ba0] as const;

/** The head of the district: the longest and highest, with a clock tower over a deep porch, a drive round a fountain, and a hall for people's petitions. */
const collectorate: Builder = (p, s) => {
  const c = REDS, k = p.house, y = p.yard, gate = [0, 8] as const, F = 4.2, H = F * 2, T = F * 3, wz = -48, cz = -44.5;
  // Wings, a higher middle, and a corner house at each end.
  o.mass(p, -44, 44, -63, wz, H, c, { floors: 2 });
  o.mass(p, -13, 13, -66, cz, T, c, { floors: 3 });
  for (const q of SIDES) {
    const x0 = q > 0 ? 43 : -54, x1 = x0 + 11;
    o.mass(p, x0, x1, -65, -45.5, H + 1, c, { floors: 2, edge: 0 });
    o.tiles(k, x0 - 0.9, x1 + 0.9, -65.9, -44.6, H + 1.2, 3, 9);
    for (const f of [1.2, F + 1.6]) {
      windows(p, x0 + 1, x1 - 1, 3, -45.5, f, 1.7, 2, c.trim);
      windows(p, -63, -47.5, 3, q * 54, f, 1.8, 2, c.trim, { turn: q });
      o.backWindows(p, x0 + 1, x1 - 1, 2, -65, f, 2.4, 1.8, c);
    }
    // Two floors of windows between flat strips, under long sunshades.
    const a = q > 0 ? 14 : -42, b = a + 28;
    for (const f of [1.2, F + 1]) {
      windows(p, a, b, 7, wz, f, 2.3, 2, c.trim, { shade: false });
      slab(p, a, b, wz, wz + 0.9, f + 2.3, 0.14, c.band);
      o.backWindows(p, a, b, 5, -63, f, 2.6, 1.8, c);
    }
    o.strips(p, a, b, 7, wz, 0.85, H - 0.4, c.trim);
    for (const x of [19.6, 30.8]) o.ac(k, q * x, F + 1.2, -63, 'z', -1);
    o.solar(k, q > 0 ? 18 : -38, q > 0 ? 38 : -18, H + 0.2, -56, 8);
    tank(k, q * 41, H + 0.2, -60.5);
    tank(k, q * 41, H + 0.2, -58.8);
    // The middle's own windows, left and right of the porch, and on its sides over the wings.
    for (const f of [1.2, F + 1, F * 2 + 1]) windows(p, q > 0 ? 9.9 : -12.7, q > 0 ? 12.7 : -9.9, 1, cz, f, 1.7, 2.1, c.trim);
    windows(p, -64, -47, 3, q * 13, F * 2 + 1.4, 1.8, 1.6, c.trim, { turn: q });
  }
  windows(p, -8.4, 8.4, 5, cz, F * 2 + 1, 2, 2.2, c.trim);
  for (const f of [1.2, F + 1, F * 2 + 1]) o.backWindows(p, -11, 11, 4, -66, f, 2.4, 1.9, c);
  // The porch, two floors high: cars drive through under it.
  const pz = -35.4, P = 7.6;
  for (const x of [-9, -5.6, 5.6, 9]) for (const z of [pz + 0.8, cz + 1]) if (z < -40 ? Math.abs(x) > 6 : true) o.column(p, x, z, 0, P, 0.62, c, { ring: c.band, seg: 14 });
  k.box(21, 0.5, pz - cz + 0.4, c.trim, [0, P + 0.25, (pz + cz) / 2 + 0.2], undefined, 0).box(20.6, 1.5, pz - cz - 0.1, c.wall, [0, P + 1.2, (pz + cz) / 2], undefined, 0).box(21.2, 0.24, pz - cz + 0.5, c.trim, [0, P + 2.05, (pz + cz) / 2 + 0.2], undefined, 0);
  o.rim(k, -10.4, 10.4, cz, pz + 0.3, P + 2.17, 0.6, c.wall, c.band);
  k.box(15.2, 1.24, 0.2, c.band, [0, P + 1.22, pz + 0.02], undefined, 0);
  o.nameSign(k, s.name, 14.8, 1.06, [0, P + 1.22, pz + 0.14], c);
  for (const x of [-3.2, 3.2]) k.box(0.9, 0.12, 0.9, 'head', [x, P - 0.05, -40], undefined, 0);
  o.openDoor(p, 0, cz, 3.6, 3.6, c);
  for (const q of SIDES) windowAt(k, q * 4.6, 2.3, cz, 2.2, 2.6, c.trim, { shade: false });
  windows(p, -7, 7, 4, cz, F + 0.9, 2, 2, c.trim, { shade: false });
  steps(p, 0, cz, 8, 0xd8ccb2);
  // The clock tower and its dome.
  const tz = -52, t = 3.7;
  o.mass(p, -t - 1, t + 1, tz - t - 1, tz + t + 1, T + 1.6, c, { y: T, edge: 0 });
  k.box(t * 2, 6.6, t * 2, c.wall, [0, T + 4.8, tz], undefined, 0);
  for (const a of SIDES) for (const b of SIDES) o.part(k, 0.9, 6.6, 0.9, c.trim, [a * (t - 0.25), T + 4.8, tz + b * (t - 0.25)], 'xXzZ');
  k.box(t * 2 + 0.9, 0.4, t * 2 + 0.9, c.band, [0, T + 7.9, tz], undefined, 0).box(t * 2 + 1.5, 0.3, t * 2 + 1.5, c.trim, [0, T + 8.25, tz], undefined, 0);
  for (const [x, z, q] of [[0, tz + t, 0], [t, tz, 1], [-t, tz, -1], [0, tz - t, 2]] as const) o.clock(k, x, T + 5.4, z, 1.75, q, c.band);
  k.drum(2.9, 0.5, c.trim, [0, T + 8.6, tz], 'y', undefined, 24).drum(2.1, 2.4, 'pane', [0, T + 10, tz], 'y', undefined, 20);
  for (let i = 0; i < 8; i++) o.onRound(k, 0, 0 + tz, 2.45, (i / 8) * Math.PI * 2 + 0.39, 0.42, 2.5, 0.42, T + 10, c.trim, 'xXzZ');
  k.drum(3.1, 0.4, c.trim, [0, T + 11.4, tz], 'y', undefined, 24);
  o.dome(k, 0, T + 11.6, tz, 2.8, 2.3, c.band);
  k.drum(0.5, 0.5, c.trim, [0, T + 14, tz], 'y', 0.7, 12).bar([0, T + 14, tz], [0, T + 17.4, tz], 0.07, GOLD).ball([0.6, 0.6, 0.6], GOLD, [0, T + 15.2, tz], undefined, 10);
  // The petition hall, with a shaded queue along its side.
  const hx = 41, hz = -25;
  o.mass(p, hx, hx + 12, hz - 9, hz + 9, 4.4, c, { edge: 0 });
  o.tiles(k, hx - 0.8, hx + 12.8, hz - 9.8, hz + 9.8, 4.55, 2.6, 8);
  windows(p, hx + 1, hx + 11, 3, hz + 9, 1.3, 1.9, 1.7, c.trim);
  windows(p, hz - 8, hz + 8, 4, hx + 12, 1.3, 1.9, 1.7, c.trim, { turn: 1 });
  o.backWindows(p, hx + 1, hx + 11, 2, hz - 9, 1.3, 2.2, 1.6, c);
  k.box(4.6, 0.16, 18.4, TILE, [hx - 2.1, 3.75, hz], [0, 0, 0.12], 0);
  for (let i = 0; i < 5; i++) {
    const z = hz - 8 + i * 4;
    k.box(0.24, 3.4 - p.deep, 0.24, c.trim, [hx - 3.9, (3.4 + p.deep) / 2, z], undefined, 0);
    post(p, hx - 3.9, z, 0.3, 3.5);
    if (i > 3) continue;
    // Counters where the papers are taken.
    k.box(0.1, 1.4, 1.9, c.trim, [hx - 0.03, 1.9, z + 2], undefined, 0).box(0.1, 1.2, 1.6, 'pane', [hx - 0.08, 1.9, z + 2], undefined, 0).box(0.5, 0.1, 2, WOOD, [hx - 0.25, 1.12, z + 2], undefined, 0);
    y.box(0.07, 0.07, 3.8, IRON, [hx - 1.7, 1, z + 2], undefined, 0).box(0.07, 1.2, 0.07, IRON, [hx - 1.7, 0.45, z + 0.2], undefined, 0);
  }
  p.solids.push({ pts: [[hx - 1.7, hz - 7.8], [hx - 1.7, hz + 7.9]], h: 1.1 });
  k.box(6, 0.95, 0.16, c.band, [hx + 6, 3.75, hz + 9.45], undefined, 0);
  o.nameSign(k, 'Petition Hall', 5.8, 0.85, [hx + 6, 3.75, hz + 9.56], c);
  // The drive goes round a fountain; lawns, palms and the flag beside it.
  o.roundBed(p, 0, -20, 7.6);
  y.drum(3.4, 1.1, c.trim, [0, 0.15, -20], 'y', undefined, 26).drum(3.1, 0.1, WATER, [0, 0.68, -20], 'y', undefined, 24).drum(0.4, 2.4, c.trim, [0, 1.2, -20], 'y', 0.6, 12).drum(1.6, 0.35, c.trim, [0, 1.9, -20], 'y', 0.6, 18).drum(1.4, 0.06, WATER, [0, 2.09, -20], 'y', undefined, 16).drum(0.75, 0.25, c.trim, [0, 3, -20], 'y', 0.3, 14).drum(0.05, 0.9, 'ice', [0, 3.5, -20], 'y', 0.16, 8);
  p.solids.push({ pts: Array.from({ length: 9 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / 4) * 3.5, -20 + Math.cos((i * Math.PI) / 4) * 3.5]), h: 1 });
  for (let i = 0; i < (y.fine ? 10 : 8); i++) {
    const a = (i / (y.fine ? 10 : 8)) * Math.PI * 2;
    y.ball([0.8, 0.6, 0.8], BLOOM[i % 4], [Math.sin(a) * 5.6, 0.4, -20 + Math.cos(a) * 5.6], undefined, 7);
  }
  o.lawn(p, 14, 34, -31, -7);
  o.lawn(p, -34, -14, -31, -7);
  o.hedge(p, 15, 33, -8.6, -7.8);
  o.hedge(p, -33, -15, -8.6, -7.8);
  for (const q of SIDES) for (const z of [-11, -19, -27]) o.palm(p, q * 15.6, z, 7.4, z);
  cityFlag(p, -24.5, -19, 13);
  o.oldTree(p, 25.5, -19, 7.5, 3.4);
  o.oldTree(p, -50, -34, 7.4, 3.3);
  for (const q of SIDES) o.lampPost(p, q * 9.6, -7, 5.4);
  o.officeCar(p, 1.5, -39.2, 1, { beacon: true });
  o.officeCar(p, -42, -20, 1);
  o.officeCar(p, -42, -16.4, 1, { tint: 0x8d969e });
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 9.6 });
  p.foot = [0, -40];
};

/** Water, streets, lamps and waste: offices with counters, a round council hall, a water tower and a yard with its lorries. */
const municipal: Builder = (p, s) => {
  const c = BLUES, k = p.house, y = p.yard, gate = [-4, 8] as const, F = 3.7, H = F * 3, z = -31;
  o.mass(p, -26, 14, -46, z, H, c, { floors: 3 });
  // A glass front over the entrance, all floors high, between two blue walls.
  const m = -4;
  k.box(9, H + 1.6 - p.deep, 1.6, c.band, [m, (H + 1.6 + p.deep) / 2, z + 0.5], undefined, 0).box(9.4, 0.24, 2, c.trim, [m, H + 1.7, z + 0.5], undefined, 0).box(6.8, H - 4.4, 0.1, 'pane', [m, H / 2 + 2.3, z + 1.33], undefined, 0);
  for (let i = 0; i <= 4; i++) k.box(0.1, H - 4.4, 0.1, c.trim, [m - 3.4 + i * 1.7, H / 2 + 2.3, z + 1.4], undefined, 0);
  for (let i = 0; i <= 3; i++) k.box(6.9, 0.12, 0.12, c.trim, [m, 4.5 + i * 2.2, z + 1.4], undefined, 0);
  block(p, m - 4.5, m + 4.5, z, z + 1.3, H + p.rise);
  o.openDoor(p, m, z + 1.3, 3.2, 2.9, c);
  steps(p, m, z + 1.3, 6, 0xd8ccb2);
  k.box(13, 0.4, 5.4, c.trim, [m, 4, z + 3.6], undefined, 0).box(13.3, 1.3, 0.3, c.band, [m, 4.2, z + 6.3], undefined, 0);
  o.nameSign(k, s.name, 13, 1.1, [m, 4.2, z + 6.47], c);
  for (const q of SIDES) o.column(p, m + q * 5.6, z + 5.6, 0, 3.8, 0.34, c, { seg: 12, ring: c.band });
  // Offices: long windows with sunshades, upstairs in front and all round behind.
  for (const [a, b, n] of [[-25.5, -9.2, 5], [1.2, 13.5, 4]] as const) {
    for (const f of [F + 0.9, F * 2 + 0.9]) {
      windows(p, a, b, n, z, f, 2.3, 1.7, c.trim, { shade: false });
      slab(p, a, b, z, z + 0.85, f + 2, 0.12, c.band);
    }
    o.strips(p, a, b, n, z, F + 0.2, H - 0.4, c.trim);
  }
  for (const f of [1.1, F + 0.9, F * 2 + 0.9]) {
    o.backWindows(p, -25, 13, 8, -46, f, 2.4, 1.6, c);
    windows(p, -45.5, -31.5, 4, -26, f, 1.9, 1.6, c.trim, { turn: -1 });
  }
  for (const x of [-20.5, -11, 3.5]) o.ac(k, x, F + 1.2, -46, 'z', -1);
  // Help desks: one window for each thing people come for.
  const desk = ['Water', 'House Tax', 'Street Lights', 'Certificates'], shade = [0x2f8fd0, 0xe0a030, 0xf0d040, 0x3f9455];
  desk.forEach((name, i) => {
    const x = -23.6 + i * 4;
    k.box(2.6, 1.5, 0.12, c.trim, [x, 1.95, z + 0.02], undefined, 0).box(2.3, 1.25, 0.06, 'pane', [x, 1.95, z + 0.1], undefined, 0).box(2.8, 0.12, 0.6, WOOD, [x, 1.15, z + 0.3], undefined, 0).box(3.1, 0.1, 1.5, shade[i], [x, 2.98, z + 0.72], [0.22, 0, 0], 0);
    k.sign(2.8, 0.5, [x, 3.42, z + 0.02], [0, 0, 0], c.band, text(name.toUpperCase(), '#ffffff', { back: '#23467f', fill: 0.66 }));
  });
  windows(p, 1.4, 11, 3, z, 1.1, 2, 1.6, c.trim);
  // The council hall: round, with tall windows between fins and a shallow dome with a glass top.
  const hx = 24, hz = -34, R = 11, C = 8.2;
  o.drumHouse(p, hx, hz, R, C, c, 40);
  o.roundWindows(p, hx, hz, R - 0.12, -1.15, 4.25, 18, 1.5, 1.7, 4.9, c, false);
  for (let i = 0; i <= 18; i++) o.onRound(k, hx, hz, R + 0.3, -1.15 + i * 0.3, 0.34, C - 0.3, 1, C / 2 + 0.2, c.trim, 'xXYz');
  k.drum(R + 1.2, 0.35, c.trim, [hx, C + 0.3, hz], 'y', undefined, 40).drum(R + 1.24, 0.12, 'cyan', [hx, C + 0.3, hz], 'y', undefined, 40);
  o.dome(k, hx, C + 0.45, hz, R - 0.4, 3.6, 0xe9e4d6, 40);
  for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(R - 0.36, 0.12, 4, k.fine ? 18 : 12, Math.PI).scale(1, 3.62 / (R - 0.36), 1).rotateY((i * Math.PI) / 4), c.band, [hx, C + 0.45, hz]);
  k.drum(2.2, 1.1, 'pane', [hx, C + 4.3, hz], 'y', undefined, 18).drum(2.6, 0.26, c.band, [hx, C + 4.95, hz], 'y', 2.4, 18).bar([hx, C + 5, hz], [hx, C + 7.4, hz], 0.06, GOLD);
  k.box(6.8, 1, 0.9, c.band, [hx, 7.2, hz + R + 0.6], undefined, 0);
  o.nameSign(k, 'Council Hall', 6.4, 0.84, [hx, 7.2, hz + R + 1.08], c);
  // The roof, and the water tower on its legs.
  o.solar(k, -24, -10, H + 0.2, -37, 6);
  for (const x of [4, 5.8, 7.6]) tank(k, x, H + 0.2, -42);
  const wx = -32.4, wz = -38, W = 12.5;
  for (const a of SIDES) for (const b of SIDES) y.bar([wx + a * 2.5, -0.8, wz + b * 2.5], [wx + a * 1.9, W, wz + b * 1.9], 0.24, c.trim, 8);
  for (const h of [3.6, 7.2, 10.6]) for (const a of SIDES) { const e = 2.5 - (h / W) * 0.6; y.box(e * 2, 0.26, 0.26, c.band, [wx, h, wz + a * e], undefined, 0).box(0.26, 0.26, e * 2, c.band, [wx + a * e, h, wz], undefined, 0); }
  y.drum(0.3, W, 0x2f7fc4, [wx, W / 2, wz], 'y', undefined, 10).drum(3.6, 1.2, c.trim, [wx, W + 0.5, wz], 'y', 2.2, 24).drum(3.6, 3.2, 0x5aa9dc, [wx, W + 2.7, wz], 'y', undefined, 24).drum(3.68, 0.7, c.trim, [wx, W + 2.9, wz], 'y', undefined, 24).drum(0.4, 1.3, c.band, [wx, W + 4.95, wz], 'y', 3.9, 24);
  y.sign(3.2, 0.7, [wx, W + 3.95, wz + 3.62], [0, 0, 0], 0x23467f, text('WATER', '#ffffff', { back: '#23467f', fill: 0.8 }));
  block(p, wx - 2.8, wx + 2.8, wz - 2.8, wz + 2.8, 14);
  // The works yard, on the left behind the gate.
  o.wasteLorry(p, -33.5, -20, 0);
  o.tanker(p, -28.2, -20, 0);
  o.tractor(p, -22.6, -17.6, 0, 0xd0402c, [0x6b8f3a, 0x4a4d52, 0x9a6a3c, 0x3d5fa0, 0x4a4d52, 0x6b8f3a]);
  [0x3f9455, 0x2f7fc4, 0xc8382c].forEach((t, i) => {
    const x = -34 + i * 1.7;
    y.box(1.2, 1.3, 1, t, [x, 0.75, -6], undefined, 0.05).box(1.3, 0.14, 1.1, 0x2c3036, [x, 1.46, -6], undefined, 0);
    block(p, x - 0.6, x + 0.6, -6.5, -5.5, 1.5);
  });
  // A garden, and one of each street lamp along its edge.
  o.lawn(p, 9, 35, -18, -6);
  [4.4, 5.6, 6.8, 8].forEach((h, i) => o.lampPost(p, 11.5 + i * 7, -7.4, h, i % 2 ? 2 : i ? -1 : 1));
  o.noticeBoard(p, 22, -4.4, 6.4, ['Water . Streets', 'Lights . Waste'], c, 1.2);
  o.oldTree(p, 15, -13, 6.4, 2.6);
  o.oldTree(p, 30, -13, 6.8, 2.8);
  o.flowers(y, 18, -13, 27, -13, 9, BLOOM);
  o.bench(p, 22.5, -20, 2.4);
  cityFlag(p, 6.4, -14, 11);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 9.6 });
  p.foot = [m, -22];
};

/** The scales of justice, in gold: a post, a beam and two bowls. */
function scales(k: Kit, x: number, y: number, z: number, h: number): void {
  const w = h * 0.52;
  k.box(h * 0.42, h * 0.08, 0.16, GOLD, [x, y + h * 0.04, z], undefined, 0).box(h * 0.07, h, 0.14, GOLD, [x, y + h / 2, z], undefined, 0).box(w * 2, h * 0.06, 0.16, GOLD, [x, y + h * 0.88, z], undefined, 0).drum(h * 0.08, 0.2, GOLD, [x, y + h, z], 'z', undefined, 10);
  for (const s of SIDES) {
    for (const t of SIDES) k.bar([x + s * w, y + h * 0.88, z], [x + s * w + t * h * 0.17, y + h * 0.4, z], 0.03, GOLD, 4);
    k.add(new THREE.CylinderGeometry(h * 0.21, h * 0.21, 0.2, k.fine ? 12 : 8, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), GOLD, [x + s * w, y + h * 0.4, z]);
  }
}

/** Justice: high steps, six tall pillars and a gable with the scales; the lawyers sit outside under a tin roof. */
const court: Builder = (p, s) => {
  const c = REDS, k = p.house, y = p.yard, gate = [0, 6] as const, B = 1.6, H = B + 9, z = -24, e = -18.6;
  hull(p, -11, 11, -45, z, 0, H, c.wall);
  // The wings stand a little back, on the same high foot.
  for (const q of SIDES) {
    const x0 = q > 0 ? 10.5 : -26, x1 = x0 + 15.5, a = x0 + (q > 0 ? 1 : 0.6), b = x1 - (q > 0 ? 0.6 : 1), W = B + 7;
    o.mass(p, x0, x1, -43, -28, W, c);
    k.box(x1 - x0 + 0.3, B - p.deep, 15.3, 0xd8ccb2, [(x0 + x1) / 2, (B + p.deep) / 2, -35.5], undefined, 0).box(x1 - x0 + 0.4, 0.3, 15.4, c.band, [(x0 + x1) / 2, B - 0.1, -35.5], undefined, 0);
    slab(p, x0 - 0.14, x1 + 0.14, -43.14, -27.86, B + 3.4, 0.24, c.trim);
    for (const f of [B + 0.7, B + 4.3]) {
      windows(p, a, b, 4, -28, f, 1.7, 2, c.trim);
      windows(p, -42.5, -28.5, 4, q > 0 ? x1 : x0, f, 1.6, 2, c.trim, { turn: q });
      o.backWindows(p, a, b, 3, -43, f, 2.2, 1.9, c);
    }
    o.strips(p, a, b, 4, -28, B, W - 0.4, c.trim);
    o.ac(k, q * 14.5, B + 3, -43, 'z', -1);
    o.solar(k, q > 0 ? 13 : -24, q > 0 ? 24 : -13, W + 0.2, -36, 5);
    tank(k, q * 23, W + 0.2, -41);
  }
  // The middle: a hall under a long roof with a gable to the front.
  k.box(22.3, B - p.deep, 21.3, 0xd8ccb2, [0, (B + p.deep) / 2, -34.5], undefined, 0).box(22.44, 0.3, 21.44, c.band, [0, B - 0.1, -34.5], undefined, 0);
  for (const q of SIDES) for (const f of [B + 1, B + 4.8]) windows(p, -27.6, -24.4, 1, q * 11, f, 1.6, 2.2, c.trim, { turn: q, shade: false });
  k.box(23.4, 0.5, 45 - 18.2 + 0.8, c.trim, [0, H - 0.1, (-45 + e) / 2 + 0.2], undefined, 0).box(22.6, 1.3, 45 - 18.6, c.wall, [0, H + 0.8, (-45 + e) / 2], undefined, 0).box(22.7, 0.24, 45 - 18.5, c.band, [0, H + 0.36, (-45 + e) / 2], undefined, 0).box(23.8, 0.3, 45 - 17.8, c.trim, [0, H + 1.6, (-45 + e) / 2 + 0.2], undefined, 0);
  const G = H + 1.75;
  o.gable(k, 0, 23, -45, e - 0.4, G, 4.4, c.wall);
  const lean = Math.atan2(4.4, 11.5), long = Math.hypot(4.4, 11.5) + 0.7;
  for (const q of SIDES) k.box(long, 0.34, 45 - 17.6, TILE, [q * 5.85, G + 2.42, (-45 + e) / 2 + 0.2], [0, 0, -q * lean], 0).box(long, 0.5, 0.4, c.trim, [q * 5.85, G + 2.46, e + 0.55], [0, 0, -q * lean], 0);
  scales(k, 0, G + 0.3, e - 0.24, 2.9);
  k.box(13.4, 1.14, 0.12, c.band, [0, H + 0.88, e + 0.03], undefined, 0);
  o.nameSign(k, s.name, 13.2, 1.0, [0, H + 0.88, e + 0.11], c);
  // Pillars and the steps up to them.
  k.box(23, B - p.deep, e - z + 0.4, 0xd8ccb2, [0, (B + p.deep) / 2, (z + e) / 2 + 0.2], undefined, 0).box(23.1, 0.26, e - z + 0.36, c.band, [0, B - 0.18, (z + e) / 2 + 0.2], undefined, 0);
  block(p, -11.5, 11.5, z, e + 0.4, B + p.rise);
  for (let i = 0; i < 6; i++) o.column(p, -9.6 + i * 3.84, e - 0.8, B, H - 0.3, 0.62, c, { ring: c.band, seg: 18 });
  const out = o.stair(p, 0, e + 0.4, 17, B);
  for (const q of SIDES) {
    k.box(2.2, B - p.deep, out + 0.4, c.wall, [q * 9.6, (B + p.deep) / 2, e + 0.4 + out / 2 + 0.1], undefined, 0).box(2.4, 0.2, out + 0.6, c.band, [q * 9.6, B + 0.02, e + 0.5 + out / 2 + 0.1], undefined, 0);
    block(p, q * 9.6 - 1.1, q * 9.6 + 1.1, e + 0.4, e + 0.8 + out, B + p.rise);
    k.drum(0.12, 1.8, IRON, [q * 9.6, B + 1, e + out - 0.2], 'y', 0.2, 8).ball([0.66, 0.66, 0.66], 'head', [q * 9.6, B + 2.1, e + out - 0.2], undefined, 12);
    windowAt(k, q * 5.4, B + 2.5, z, 2, 3.2, c.trim, { shade: false });
    windowAt(k, q * 5.4, B + 6.6, z, 2, 2, c.trim, { shade: false });
    windowAt(k, q * 9.2, B + 2.5, z, 1.7, 3.2, c.trim, { shade: false });
  }
  o.openDoor(p, 0, z, 3.4, 4.4, c, B);
  windowAt(k, 0, B + 6.6, z, 3, 2, c.trim, { shade: false });
  for (const f of [B + 0.9, B + 4.8]) o.backWindows(p, -10, 10, 4, -45, f, 2.2, 2.3, c);
  // The lawyers' tables under a tin roof.
  const x0 = 15.5, x1 = 28;
  for (const x of [x0, (x0 + x1) / 2, x1]) for (const q of [-13.6, -7.4]) { y.box(0.16, 3.4, 0.16, IRON, [x, 1.1, q], undefined, 0); post(p, x, q, 0.25, 2.8); }
  y.box(x1 - x0 + 1, 0.12, 4, 0x8fa0a8, [(x0 + x1) / 2, 3, -8.6], [0.16, 0, 0], 0).box(x1 - x0 + 1, 0.12, 4, 0x7d8f98, [(x0 + x1) / 2, 3, -12.4], [-0.16, 0, 0], 0);
  y.box(5, 0.76, 0.1, c.band, [(x0 + x1) / 2, 2.95, -6.5], undefined, 0);
  o.nameSign(y, 'Advocates', 4.8, 0.62, [(x0 + x1) / 2, 2.95, -6.41], c);
  for (let i = 0; i < 4; i++) {
    const x = x0 + 1.7 + i * 3.05, q = i % 2 ? -11.8 : -9.2;
    y.box(1.6, 0.08, 0.8, WOOD, [x, 0.78, q], undefined, 0).box(1.5, 0.7, 0.06, WOOD, [x, 0.4, q + 0.3], undefined, 0).box(0.36, 0.2, 0.3, 0x3c4149, [x - 0.4, 0.92, q], undefined, 0).box(0.34, 0.16, 0.26, WHITE, [x + 0.35, 0.9, q], undefined, 0).box(0.36, 0.1, 0.28, RED, [x + 0.35, 1.03, q], undefined, 0);
    y.box(0.5, 0.06, 0.5, 0x2f7fc4, [x, 0.46, q - 0.8], undefined, 0).box(0.5, 0.55, 0.06, 0x2f7fc4, [x, 0.75, q - 1.05], undefined, 0).box(0.4, 0.5, 0.4, IRON, [x, 0.2, q - 0.8], undefined, 0);
    block(p, x - 0.8, x + 0.8, q - 1, q + 0.4, 0.9);
  }
  // The old tree with a stone seat round it, and lawns along the path.
  o.oldTree(p, -20.5, -12.5, 9, 4.6);
  y.drum(2.3, 0.9, STONE, [-20.5, 0.05, -12.5], 'y', undefined, 20).drum(2.4, 0.14, c.trim, [-20.5, 0.55, -12.5], 'y', undefined, 20);
  block(p, -22.3, -18.7, -14.3, -10.7, 0.6);
  o.lawn(p, 4.6, 13, -11, -3.4);
  o.lawn(p, -13, -4.6, -11, -3.4);
  for (const q of SIDES) {
    o.hedge(p, q > 0 ? 5.2 : -5.8, q > 0 ? 5.8 : -5.2, -10.4, -4, 0.7);
    o.flowers(y, q * 7.6, -9.8, q * 7.6, -4.8, 5, BLOOM);
  }
  cityFlag(p, 10.4, -6.6, 10);
  o.palm(p, -10.4, -6.6, 6.6);
  o.officeCar(p, -26.5, -21, 0);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 7.8 });
  p.foot = [0, -11];
};

/** Red and cream with round arches, a clock over the door, a giant letter box at the gate, and a ramp for the parcels. */
const postOffice: Builder = (p, s) => {
  const c = REDS, red = 0xb5302a, k = p.house, y = p.yard, gate = [1, 5.6] as const, H = 8.4, z = -17, a = z + 3;
  const x0 = -15.5, x1 = 6.5, m = (x0 + x1) / 2;
  o.mass(p, x0, x1, -29.5, z, H, c, { floors: 2 });
  // Red stripes round the walls, like old brickwork.
  for (const h of [1.5, 2.3, 3.1]) k.box(x1 - x0 + 0.08, 0.36, 12.58, red, [m, h, (-29.5 + z) / 2], undefined, 0);
  // Five arches in front, with a balcony over them.
  o.arcade(k, x0, x1, a, p.deep, 4.5, 5, 0.6, red, { pier: 1, over: 0.55 });
  for (let i = 0; i <= 5; i++) {
    const x = x0 + (i * (x1 - x0)) / 5, w = i % 5 ? 1 : 0.5, mid = i === 0 ? x + 0.25 : i === 5 ? x - 0.25 : x;
    k.box(w + 0.14, 0.9 - p.deep, 0.76, c.wall, [mid, (0.9 + p.deep) / 2, a], undefined, 0).box(w + 0.16, 0.22, 0.8, c.trim, [mid, 2.1, a], undefined, 0);
    block(p, mid - w / 2, mid + w / 2, a - 0.4, a + 0.4, 4.4 + p.rise);
    if (i < 5) k.box(0.5, 0.66, 0.74, c.trim, [x + 2.2, 4.14, a], undefined, 0);
  }
  slab(p, x0 - 0.3, x1 + 0.3, z, a + 0.6, 4.5, 0.3, c.trim);
  k.box(x1 - x0, 0.75, 0.2, c.wall, [m, 5.17, a + 0.15], undefined, 0).box(x1 - x0 + 0.2, 0.12, 0.34, red, [m, 5.6, a + 0.15], undefined, 0);
  for (const x of [x0 + 0.1, x1 - 0.1]) k.box(0.2, 0.75, 3, c.wall, [x, 5.17, z + 1.6], undefined, 0).box(0.34, 0.12, 3, red, [x, 5.6, z + 1.6], undefined, 0);
  k.box(11.4, 0.98, 0.14, red, [m, 5.12, a + 0.32], undefined, 0);
  o.nameSign(k, s.name, 11.2, 0.86, [m, 5.12, a + 0.41], { ...c, band: red });
  for (let i = 0; i < 5; i++) {
    const x = x0 + 2.2 + i * 4.4;
    if (i !== 2) o.archWindow(k, x, 5.1, z, 1.7, 2.4, c.trim);
    if (i !== 2) windowAt(k, x, 2, z, 1.9, 1.7, c.trim, { shade: false });
  }
  o.openDoor(p, m, z, 2.4, 3, c);
  // The clock in its own gable over the door.
  k.box(5, 5.4, 0.9, red, [m, H + 0.1, z + 0.3], undefined, 0).box(5.4, 0.26, 1.2, c.trim, [m, H + 2.9, z + 0.3], undefined, 0).box(3.6, 1, 0.9, red, [m, H + 3.5, z + 0.3], undefined, 0).box(4, 0.22, 1.2, c.trim, [m, H + 4.1, z + 0.3], undefined, 0);
  o.dome(k, m, H + 4.2, z + 0.3, 0.9, 0.8, c.band, 14);
  o.clock(k, m, H + 0.75, z + 0.78, 1.55, 0, GOLD);
  for (const q of SIDES) k.box(0.4, 5.2, 1.1, c.trim, [m + q * 2.4, H, z + 0.3], undefined, 0);
  for (const f of [1.1, 5.4]) {
    o.backWindows(p, x0 + 0.6, x1 - 0.6, 5, -29.5, f, 1.8, 1.8, c);
    windows(p, -29, -17.6, 3, x0, f, 1.6, 1.8, c.trim, { turn: -1 });
  }
  windows(p, -29, -17.6, 3, x1, 5.4, 1.6, 1.8, c.trim, { turn: 1 });
  tank(k, x0 + 2.2, H + 0.2, -27.4);
  o.solar(k, -3.5, 5, H + 0.2, -25, 4);
  o.ac(k, m, 4, -29.5, 'z', -1);
  // Parcels: a lower hall with a wide door, a floor as high as the van, and a ramp.
  const q0 = 6.4, q1 = 17, qz = -20.5, D = 1.05;
  o.mass(p, q0, q1, -29.5, qz, 5.2, c);
  k.box(q1 - q0, D - p.deep, 3.4, STONE, [(q0 + q1) / 2, (D + p.deep) / 2, qz + 1.7], undefined, 0).box(q1 - q0, 0.2, 0.12, 0xf2b920, [(q0 + q1) / 2, D - 0.12, qz + 3.42], undefined, 0);
  block(p, q0, q1, qz, qz + 3.4, D + p.rise);
  k.box(5, 3, 0.12, c.trim, [13.4, D + 1.5, qz + 0.02], undefined, 0).box(4.6, 2.75, 0.08, 'pane', [13.4, D + 1.38, qz + 0.08], undefined, 0).box(4.7, 0.7, 0.16, IRON, [13.4, D + 2.5, qz + 0.1], undefined, 0);
  k.box(q1 - q0 + 0.2, 0.14, 3.6, red, [(q0 + q1) / 2, 4.62, qz + 1.7], [0.05, 0, 0], 0);
  k.sign(4.2, 0.56, [13.4, 5.7, qz + 0.08], [0, 0, 0], red, text('PARCELS', '#fff6dc', { back: '#b5302a', fill: 0.8 }));
  windows(p, -28.5, -21.5, 2, q1, 1.6, 1.8, 1.5, c.trim, { turn: 1 });
  o.backWindows(p, q0 + 0.6, q1 - 0.6, 2, -29.5, 1.3, 2.2, 1.6, c);
  const box = (x: number, h: number, q: number, w: number, t: number): void => { k.box(w, w * 0.8, w, t, [x, D + h + w * 0.4, q], undefined, 0).box(w + 0.02, 0.02, w * 0.18, 0xe8d9b0, [x, D + h + w * 0.8 + 0.01, q], undefined, 0); };
  for (const [x, h, q, w, t] of [[8, 0, -19, 1, 0xb88a54], [9.1, 0, -19.3, 0.8, 0xa67844], [8, 0.8, -19, 0.7, 0xc79a62], [9.9, 0, -18.7, 0.6, 0xb88a54], [16.2, 0, -19.6, 0.9, 0xa67844]] as const) box(x, h, q, w, t);
  const fall = D + p.rise, ramp = Math.max(3, fall * 2.6), r = new THREE.Shape([new THREE.Vector2(0, D), new THREE.Vector2(0, p.deep), new THREE.Vector2(-ramp, p.deep), new THREE.Vector2(-ramp, -p.rise + 0.02)]);
  k.add(new THREE.ExtrudeGeometry(r, { depth: 2.2, bevelEnabled: false }).rotateY(Math.PI / 2), 0x9c9487, [q0 + 0.2, 0, qz + 3.4]);
  block(p, q0 + 0.2, q0 + 2.4, qz + 3.4, qz + 3.4 + ramp, 0.6);
  o.van(p, 13.4, -14.1, 0, red, CREAM);
  // The letter box: as high as a floor, so that you see it from far down the road.
  const bx = -8.6, bz = -5, R = 1.5;
  y.drum(R + 0.25, 1.3, 0x23262c, [bx, 0.2, bz], 'y', undefined, 26).drum(R, 4.4, red, [bx, 2.9, bz], 'y', undefined, 26).drum(R + 0.3, 0.4, red, [bx, 5.2, bz], 'y', R + 0.16, 26).drum(R + 0.05, 0.16, GOLD, [bx, 4.85, bz], 'y', undefined, 26).drum(R + 0.05, 0.12, GOLD, [bx, 1.3, bz], 'y', undefined, 26);
  o.dome(y, bx, 5.4, bz, R + 0.2, 0.85, red);
  y.box(1.9, 0.62, 0.5, red, [bx, 4.2, bz + R - 0.12], undefined, 0).box(1.6, 0.24, 0.06, 0x16181c, [bx, 4.16, bz + R + 0.15], undefined, 0).box(2.1, 0.12, 0.7, red, [bx, 4.56, bz + R - 0.05], undefined, 0);
  y.box(1.5, 1.8, 0.4, red, [bx, 2.6, bz + R - 0.12], undefined, 0).sign(1.3, 0.5, [bx, 3.1, bz + R + 0.1], [0, 0, 0], 0xf7f0dc, text('LETTERS', '#8e211c', { back: '#f7f0dc', fill: 0.8 })).box(0.12, 0.2, 0.06, GOLD, [bx + 0.55, 2.4, bz + R + 0.1], undefined, 0);
  y.box(1, 0.7, 0.04, WHITE, [bx + 0.3, 4.3, bz + R + 0.36], [0.5, 0, 0.18], 0);
  p.solids.push({ pts: Array.from({ length: 9 }, (_, i): [number, number] => [bx + Math.sin((i * Math.PI) / 4) * 1.7, bz + Math.cos((i * Math.PI) / 4) * 1.7]), h: 5.5 });
  // The postmen's bicycles, and a small garden.
  for (let i = 0; i < (y.fine ? 4 : 2); i++) o.bicycle(p, -15.6 + (i % 2) * 2, -10.4 + (i > 1 ? 1.5 : 0), 0xb5302a, i % 2 ? 0x7a5a36 : 0xb5302a);
  block(p, -16.7, -12.6, -10.8, -8.6, 1);
  o.lawn(p, 6, 17.4, -9.6, -2.4);
  o.flowers(y, 7.4, -3.6, 16, -3.6, 8, [0xe24a5a, 0xf4f1ea]);
  cityFlag(p, 9.4, -6.2, 9);
  o.oldTree(p, -15.2, -4.8, 5.8, 2.1);
  for (const x of [-7.4, -1.6]) pot(y, x, a + 1.6, 0xf0a52e);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 7.4, high: 4.4 });
  p.foot = [m, a + 1.5];
};

/** The villages' council: broad and low under red tiles, a round meeting hall in the middle, and a stone seat round a big tree in front, as in a village. */
const parishad: Builder = (p, s) => {
  const c = REDS, k = p.house, y = p.yard, gate = [0, 6.4] as const, H = 4.4, z = -24;
  o.mass(p, -22.5, 22.5, -34.5, z, H, c, { edge: 0 });
  // The round hall under a cone of tiles.
  const hz = -25.5, R = 7, C = 6.6;
  o.drumHouse(p, 0, hz, R, C, c, 34);
  o.roundWindows(p, 0, hz, R - 0.1, 0.42, 1.55, 3, 1.6, 1.5, 2.9, c, false);
  o.roundWindows(p, 0, hz, R - 0.1, -1.55, -0.42, 3, 1.6, 1.5, 2.9, c, false);
  const rows = k.fine ? 6 : 4, low = R + 1.5;
  for (let i = 0; i < rows; i++) {
    const r0 = low - (i * (low - 1.7)) / rows, r1 = low - ((i + 1) * (low - 1.7)) / rows, h = 3.4 / rows;
    k.drum(r1 + 0.12, h, i % 2 ? TILE : 0x9c3f26, [0, C + 0.2 + h * (i + 0.5), hz], 'y', r0, 34);
  }
  k.drum(1.5, 1.2, 'pane', [0, C + 4.1, hz], 'y', undefined, 16).drum(0.15, 1.3, TILE, [0, C + 5.3, hz], 'y', 2.2, 18).ball([0.5, 0.5, 0.5], GOLD, [0, C + 6.1, hz], undefined, 10);
  // Two long houses with their own roofs and a veranda on pillars.
  for (const q of SIDES) {
    const x0 = q > 0 ? 6 : -22.5, x1 = x0 + 16.5, m = (x0 + x1) / 2, v = z + 2.8;
    o.tiles(k, x0 - (q > 0 ? 0 : 1), x1 + (q > 0 ? 1 : 0), -35.5, z + 0.4, H + 0.15, 3, 9.5);
    k.box(16.9, 0.16, 3.6, TILE, [m + q * 0.2, 3.72, z + 1.6], [0.2, 0, 0], 0).box(16.9, 0.12, 0.2, c.band, [m + q * 0.2, 3.32, z + 3.36], undefined, 0);
    for (let i = 0; i < 5; i++) if (q > 0 ? i > 0 : i < 4) o.column(p, x0 + 0.5 + i * 3.9, v, 0, 3.4, 0.22, c, { seg: 12, ring: c.band });
    k.box(16.4, 0.16, 0.2, WOOD, [m, 3.3, v], undefined, 0);
    windows(p, x0 + (q > 0 ? 1.6 : 0.4), x1 - (q > 0 ? 0.4 : 1.6), 4, z, 1.1, 1.7, 1.6, c.trim, { shade: false });
    windows(p, -34, -24.5, 3, q * 22.5, 1.1, 1.7, 1.6, c.trim, { turn: q });
    o.backWindows(p, x0 + 0.6, x1 - 0.6, 4, -34.5, 1.1, 2, 1.6, c);
    o.ac(k, q * 13, 2.4, -34.5, 'z', -1);
  }
  o.backWindows(p, -5, 5, 2, -34.5, 1.1, 2, 1.6, c);
  tank(k, -4, H + 0.2, -33.2);
  // The entrance: a small tiled gable on four pillars.
  const e = -15.6;
  for (const x of [-2.9, 2.9]) for (const q of [e + 0.5, hz + R + 0.9]) o.column(p, x, q, 0, 4.1, 0.3, c, { seg: 14, ring: c.band });
  k.box(7.4, 1.2, 3.6, c.wall, [0, 4.7, e - 1.2], undefined, 0).box(7.8, 0.2, 4, c.trim, [0, 5.35, e - 1.2], undefined, 0);
  o.gable(k, 0, 7.4, e - 3, e + 0.4, 5.45, 1.9, c.wall);
  const lean = Math.atan2(1.9, 3.7), long = Math.hypot(1.9, 3.7) + 0.6;
  for (const q of SIDES) k.box(long, 0.22, 4.4, TILE, [q * 1.98, 6.42, e - 1.2], [0, 0, -q * lean], 0);
  k.drum(0.62, 0.12, GOLD, [0, 6.15, e + 0.44], 'z', undefined, 18).drum(0.46, 0.06, 0x3f9455, [0, 6.15, e + 0.52], 'z', undefined, 16);
  k.box(7.4, 1, 0.12, c.band, [0, 4.7, e + 0.64], undefined, 0);
  o.nameSign(k, s.name, 7.2, 0.88, [0, 4.7, e + 0.72], c);
  o.openDoor(p, 0, hz + R, 2.4, 2.9, c);
  steps(p, 0, hz + R + 0.2, 4, 0xd8ccb2);
  // The village platform: people sit round the big tree and talk.
  const tx = -14.5, tz = -10;
  y.drum(3.7, 1.1, 0xa79a86, [tx, 0.1, tz], 'y', 3.8, 24).drum(3.9, 0.18, c.trim, [tx, 0.72, tz], 'y', undefined, 24).drum(4.6, 0.5, 0xa79a86, [tx, 0.02, tz], 'y', undefined, 24).drum(1.3, 0.3, 0x6b4a32, [tx, 0.82, tz], 'y', undefined, 14);
  p.solids.push({ pts: Array.from({ length: 9 }, (_, i): [number, number] => [tx + Math.sin((i * Math.PI) / 4) * 3.9, tz + Math.cos((i * Math.PI) / 4) * 3.9]), h: 0.85 });
  o.oldTree(p, tx, tz, 9.4, 4.8);
  // A tractor, the hand pump, a board and a garden.
  o.tractor(p, 20.6, -8, 0, 0x2f7fc4, [0xcbb27a, 0xd9c48e, 0xcbb27a, 0xd9c48e, 0xcbb27a, 0xd9c48e]);
  o.lawn(p, 6, 16, -12.6, -3.2);
  o.flowers(y, 7.2, -4.4, 14.8, -4.4, 7, BLOOM);
  cityFlag(p, 11, -9, 9);
  const hx = -22.4, pz = -4.4;
  y.drum(1.1, 0.5, 0xb9b0a0, [hx, 0, pz], 'y', undefined, 16).drum(0.12, 1.4, 0x2f7f5c, [hx, 0.9, pz], 'y', undefined, 9).box(0.3, 0.34, 0.3, 0x2f7f5c, [hx, 1.6, pz], undefined, 0).bar([hx, 1.7, pz], [hx - 0.9, 1.25, pz], 0.04, IRON).bar([hx + 0.1, 1.3, pz], [hx + 0.55, 1.1, pz], 0.06, 0x2f7f5c).drum(0.22, 0.36, 0xd0702c, [hx + 0.62, 0.42, pz], 'y', 0.16, 10);
  post(p, hx, pz, 1.2, 1.6);
  o.noticeBoard(p, 8.4, -14, 3.2, ['Village', 'Meeting Hall'], c, 1);
  o.lampPost(p, -5.6, -5, 5, 1);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 8.2, high: 4.5 });
  p.foot = [0, e + 1.5];
};

const SAND = 0xd3bc90, SAND2 = 0xbda478, ROCK = 0x9a8f80;

/** A carved pillar: square foot, eight-sided shaft with rings, and arms under the beam. */
function carved(p: CivicPlan, k: Kit, x: number, z: number, h: number, high = h, y0 = p.deep): void {
  k.box(1.1, 1 - y0, 1.1, SAND2, [x, (1 + y0) / 2, z], undefined, 0).box(1.24, 0.14, 1.24, SAND, [x, 1.04, z], undefined, 0);
  const shaft = (a: number, b: number, r: number, t: number): void => { if (a < high) k.add(new THREE.CylinderGeometry(r, r, Math.min(b, high) - a, 8), t, [x, (a + Math.min(b, high)) / 2, z]); };
  shaft(1.1, h - 0.9, 0.4, SAND);
  shaft(1.5, 1.7, 0.5, SAND2);
  shaft(h * 0.48, h * 0.48 + 0.5, 0.52, SAND2);
  shaft(h - 1.6, h - 1.4, 0.5, SAND2);
  if (high >= h) k.drum(0.62, 0.4, SAND2, [x, h - 0.75, z], 'y', 0.4, 12).box(2, 0.3, 0.7, SAND, [x, h - 0.4, z], undefined, 0).box(1.2, 0.26, 0.9, SAND2, [x, h - 0.14, z], undefined, 0);
}

/** An elephant of stone on a plinth, looking to `s` (+x or -x). */
function elephant(p: CivicPlan, x: number, z: number, s: 1 | -1): void {
  const k = p.yard, T = ROCK, D = 0x877c6e, y = 0.75;
  k.box(4.4, 1.35, 2.3, SAND2, [x, 0.08, z], undefined, 0).box(4.6, 0.16, 2.5, SAND, [x, 0.72, z], undefined, 0);
  for (const a of [-0.85, 0.75]) for (const b of SIDES) k.drum(0.3, 1.3, T, [x + a, y + 0.65, z + b * 0.44], 'y', 0.36, 11);
  k.ball([2.9, 1.75, 1.6], T, [x - 0.1, y + 1.75, z], undefined, 18).ball([1.25, 1.35, 1.15], T, [x + s * 1.45, y + 2.25, z], undefined, 14);
  for (const b of SIDES) k.ball([0.95, 1.2, 0.16], D, [x + s * 1.15, y + 2.15, z + b * 0.62], [b * 0.2, b * s * 0.5, 0], 12).bar([x + s * 1.85, y + 1.85, z + b * 0.28], [x + s * 2.35, y + 1.6, z + b * 0.34], 0.07, 0xe9e2d0);
  const trunk: [number, number][] = [[1.9, 2.1], [2.15, 1.5], [2.15, 0.9], [2.0, 0.4]];
  for (let i = 0; i < 3; i++) k.bar([x + s * trunk[i][0], y + trunk[i][1], z], [x + s * trunk[i + 1][0], y + trunk[i + 1][1], z], 0.24 - i * 0.05, T, 9);
  // Its blanket: a wider ring round the middle.
  k.ball([1.5, 1.98, 1.8], 0x9c342c, [x - 0.1, y + 1.75, z], undefined, 18);
  k.bar([x - s * 1.5, y + 2, z], [x - s * 1.62, y + 1.1, z], 0.06, D);
  block(p, x - 2.2, x + 2.2, z - 1.15, z + 1.15, 3.6);
}

/** Old stones: a long hall of sandstone with carved pillars and stepped roof edges; elephant, cannon, broken pillars and slabs with writing stand in the garden. */
const museum: Builder = (p, s) => {
  const c: Look = { wall: CREAM, trim: 0xeadbb8, band: 0x9c342c }, k = p.house, y = p.yard, gate = [0, 5.6] as const, H = 6.4, z = -23.5;
  hull(p, -17, 17, -37.5, z, 0, H, SAND);
  k.box(34.5, 1.1 - p.deep, 14.5, SAND2, [0, (1.1 + p.deep) / 2, -30.5], undefined, 0);
  // Courses of stone, and flat pillars on the walls.
  for (const h of [2.4, 3.8, 5.2]) k.box(34.06, 0.07, 14.06, SAND2, [0, h, -30.5], undefined, 0);
  k.box(34.3, 0.4, 14.3, c.band, [0, H - 0.5, -30.5], undefined, 0);
  /** Flat steps, each smaller than the one below. */
  const stepped = (x: number, w: number, z0: number, z1: number, base: number, n: number, by: number): void => {
    for (let i = 0; i < n; i++) k.box(w - i * by * 2, 0.6, z1 - z0 - i * by * 2, i % 2 ? SAND2 : SAND, [x, base + 0.3 + i * 0.6, (z0 + z1) / 2], undefined, 0).box(w - i * by * 2 + 0.36, 0.14, z1 - z0 - i * by * 2 + 0.36, c.trim, [x, base + 0.56 + i * 0.6, (z0 + z1) / 2], undefined, 0);
  };
  stepped(0, 35, -38, z + 0.5, H - 0.1, 2, 0.8);
  for (const q of SIDES) stepped(q * 13, 7.4, -34, -26, H + 1.1, 3, 0.75);
  stepped(0, 12, -36, z - 0.8, H + 1.1, 3, 1);
  // A glass roof lets the light into the big hall.
  k.box(5, 1.1, 5.4, 'pane', [0, H + 3.4, -30.2], undefined, 0).box(5.5, 0.2, 5.9, c.band, [0, H + 4, -30.2], undefined, 0);
  for (const a of SIDES) for (const b of [-1, 0, 1]) k.box(0.14, 1.1, 0.14, c.trim, [a * 2.5, H + 3.4, -30.2 + b * 2.7], undefined, 0).box(0.14, 1.1, 0.14, c.trim, [b * 2.5, H + 3.4, -30.2 + a * 2.7], undefined, 0);
  // The porch on eight carved pillars.
  const e = -19.4;
  for (let i = 0; i < 8; i++) {
    const x = -14.4 + i * 4.114;
    carved(p, k, x, e, 5);
    post(p, x, e, 1.1, 5);
  }
  k.box(32.4, 0.9, 1, SAND, [0, 5.4, e], undefined, 0).box(34, 0.24, 5.6, c.trim, [0, 5.95, z + 2.4], undefined, 0).box(33.4, 0.5, 5, SAND2, [0, 6.25, z + 2.2], undefined, 0).box(33.8, 0.16, 5.3, c.trim, [0, 6.56, z + 2.3], undefined, 0).box(34.1, 0.2, 0.12, c.band, [0, 5.95, z + 5.24], undefined, 0);
  k.box(12.8, 2, 0.8, SAND, [0, 7.4, e + 0.2], undefined, 0).box(13.4, 0.24, 1.2, c.trim, [0, 8.5, e + 0.2], undefined, 0).box(9, 0.7, 0.8, SAND2, [0, 8.9, e + 0.2], undefined, 0).box(9.5, 0.2, 1.2, c.trim, [0, 9.3, e + 0.2], undefined, 0);
  k.box(12.2, 1.16, 0.12, c.band, [0, 7.4, e + 0.64], undefined, 0);
  o.nameSign(k, s.name, 12, 1.02, [0, 7.4, e + 0.72], c);
  o.openDoor(p, 0, z, 2.8, 3.8, c, 0, 0x5a3a26);
  for (const q of SIDES) {
    for (let i = 0; i < 3; i++) windowAt(k, q * (4.6 + i * 4.3), 3.1, z, 1.5, 2.6, c.trim, { shade: false });
    windows(p, -37, -24, 4, q * 17, 2, 1.4, 2.4, c.trim, { turn: q, shade: false });
    o.strips(p, -37.3, -23.7, 4, q * 17, 1.1, H - 0.7, SAND2, q, 0.5);
  }
  o.backWindows(p, -16, 16, 6, -37.5, 2.4, 1.6, 2, c);
  o.ac(k, 5.4, 1.9, -37.5, 'z', -1);
  tank(k, 6.5, H + 1.1, -35.6);
  steps(p, 0, z, 5, SAND2);
  // The garden of old stones.
  o.lawn(p, -19.6, -4.4, -15.6, -3);
  o.lawn(p, 4.4, 19.6, -15.6, -3);
  elephant(p, -14, -7, 1);
  const g = y;
  // A row of old pillars, most of them broken.
  for (const [x, q, high] of [[-17.6, -12.4, 4.6], [-14.6, -12.4, 2.6], [-11.6, -12.4, 3.6], [-8.6, -12.4, 1.8]] as const) {
    carved(p, g, x, q, 4.6, high, -0.5);
    post(p, x, q, 1.1, high);
  }
  g.drum(0.42, 2.4, SAND, [-6.2, 0.5, -11.2], 'x', undefined, 11);
  block(p, -7.4, -5, -11.7, -10.7, 0.9);
  // Slabs with old writing.
  const lines: Draw = (q, w, h) => { q.fillStyle = '#7b7062'; q.fillRect(0, 0, w, h); q.strokeStyle = '#3e372f'; q.lineWidth = Math.max(1, h * 0.022); for (let r = 0; r < 8; r++) for (let i = 0; i < 9; i++) { const X = w * (0.1 + i * 0.093), Y = h * (0.1 + r * 0.108), t = (r * 7 + i * 5) % 4; q.beginPath(); if (t === 0) q.arc(X + w * 0.03, Y + h * 0.03, w * 0.025, 0, 5); else if (t === 1) { q.moveTo(X, Y); q.lineTo(X + w * 0.05, Y + h * 0.06); } else if (t === 2) { q.moveTo(X, Y + h * 0.05); q.lineTo(X, Y); q.lineTo(X + w * 0.05, Y); } else q.arc(X + w * 0.03, Y + h * 0.03, w * 0.025, 2, 6); q.stroke(); } };
  for (const [i, x] of [7, 10.2, 13.4].entries()) {
    const h = [2.4, 2.9, 2.2][i], q = -12.6, r = new THREE.Shape();
    r.moveTo(-0.75, 0); r.lineTo(0.75, 0); r.lineTo(0.75, h - 0.75); r.absarc(0, h - 0.75, 0.75, 0, Math.PI, false);
    g.box(2, 0.7, 0.9, SAND2, [x, 0.1, q], undefined, 0).add(new THREE.ExtrudeGeometry(r, { depth: 0.34, bevelEnabled: false, curveSegments: 8 }), 0x7b7062, [x, 0.4, q - 0.17]).sign(1.2, 1.4, [x, 1.35, q + 0.2], [0, 0, 0], 0x7b7062, lines);
    block(p, x - 1, x + 1, q - 0.45, q + 0.45, 2.6);
  }
  // An old cannon that points at the road.
  const cx = 8.2, cz = -6.4;
  g.box(3.2, 0.7, 3.6, SAND2, [cx, 0, cz], undefined, 0).box(0.8, 0.36, 2.8, WOOD, [cx, 0.85, cz - 0.3], undefined, 0);
  g.add(new THREE.CylinderGeometry(0.24, 0.4, 3.4, g.fine ? 14 : 9).rotateX(Math.PI / 2 - 0.12), 0x2e3336, [cx, 1.4, cz + 0.35]).ball([0.4, 0.4, 0.4], 0x2e3336, [cx, 1.18, cz - 1.5], undefined, 9);
  for (const z1 of [1.1, 1.75]) g.add(new THREE.CylinderGeometry(0.36, 0.36, 0.16, g.fine ? 14 : 9).rotateX(Math.PI / 2 - 0.12), GOLD, [cx, 1.4 + (z1 - 0.35) * 0.12, cz + z1]);
  for (const q of SIDES) { g.add(new THREE.TorusGeometry(0.62, 0.09, 5, g.fine ? 18 : 12).rotateY(Math.PI / 2), WOOD, [cx + q * 0.62, 1.02, cz + 0.2]); for (let i = 0; i < 3; i++) g.box(0.07, 1.2, 0.09, WOOD, [cx + q * 0.62, 1.02, cz + 0.2], [(i * Math.PI) / 3, 0, 0], 0); g.drum(0.13, 0.3, IRON, [cx + q * 0.62, 1.02, cz + 0.2], 'x', undefined, 9); }
  for (let i = 0; i < 6; i++) g.ball([0.34, 0.34, 0.34], 0x2e3336, [cx + 1.15 + (i % 2) * 0.32 - (i > 3 ? 0.16 : 0), 0.5 + (i > 3 ? 0.27 : 0), cz - 0.9 + (i >> 1) * 0.34 - (i > 3 ? 0.5 : 0)], undefined, 8);
  block(p, cx - 1.6, cx + 1.6, cz - 1.8, cz + 2, 1.6);
  // A round carved stone wheel standing on edge, and big jars.
  g.box(1.8, 0.6, 0.9, SAND2, [15, 0.1, -6.4], undefined, 0).drum(1.15, 0.34, ROCK, [15, 1.45, -6.4], 'z', undefined, 24).drum(0.32, 0.46, SAND2, [15, 1.45, -6.4], 'z', undefined, 12);
  for (let i = 0; i < 4; i++) g.box(0.14, 1.9, 0.42, SAND2, [15, 1.45, -6.4], [0, 0, (i * Math.PI) / 4], 0);
  block(p, 14, 16, -6.9, -5.9, 2.5);
  for (const x of [-8.6, -6.6]) { g.drum(0.62, 0.7, 0xa7552f, [x, 1.05, -5.4], 'y', 0.3, 14).drum(0.4, 0.4, 0xa7552f, [x, 0.55, -5.4], 'y', 0.5, 12).drum(0.3, 0.3, 0x8f4526, [x, 1.5, -5.4], 'y', 0.6, 12).drum(0.42, 0.1, 0xa7552f, [x, 1.68, -5.4], 'y', undefined, 12); post(p, x, -5.4, 1.1, 1.6); }
  cityFlag(p, 17.6, -12.2, 8.4);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 7.4, high: 4.4 });
  p.foot = [0, -16];
};

/** A gear wheel flat on a wall. */
function gear(k: Kit, x: number, y: number, z: number, r: number, teeth: number, turn: number, tint: number): void {
  const pts: THREE.Vector2[] = [], put = (a: number, q: number): void => { pts.push(new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q)); };
  for (let i = 0; i < teeth; i++) {
    const a = turn + (i / teeth) * Math.PI * 2, b = Math.PI / teeth;
    put(a - b * 0.95, r * 0.84); put(a - b * 0.5, r); put(a + b * 0.5, r); put(a + b * 0.95, r * 0.84);
  }
  k.add(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.28, bevelEnabled: false }), tint, [x, y, z]).drum(r * 0.5, 0.12, WHITE, [x, y, z + 0.31], 'z', undefined, 18).drum(r * 0.2, 0.2, IRON, [x, y, z + 0.36], 'z', undefined, 10);
}

/** The playful one: a dome for the stars, a rocket, planets on arms, gear wheels and sun panels, still with the blue band. */
const science: Builder = (p, s) => {
  const c = BLUES, k = p.house, y = p.yard, gate = [0, 5.4] as const, H = 7.4, z = -14.5, SUN = 0xf5a623, SEA = 0x2aa7a0, PINK = 0xe2557a;
  o.mass(p, -14.5, 4, -25.5, z, H, c, { floors: 2 });
  // The planetarium: a round house with a white dome made of panels.
  const dx = 8.2, dz = -18, R = 6.8, D = 3.6;
  o.drumHouse(p, dx, dz, R, D, c, 32);
  o.roundWindows(p, dx, dz, R - 0.1, -0.5, 3.7, 10, 1.2, 1.5, 1.5, c, false);
  k.drum(R + 0.42, 0.12, 'cyan', [dx, D + 0.06, dz], 'y', undefined, 32);
  o.dome(k, dx, D + 0.18, dz, R, 6, 0xf1f3f4, 30);
  for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(R + 0.02, 0.07, 4, k.fine ? 22 : 14, Math.PI).scale(1, 6.03 / (R + 0.02), 1).rotateY((i * Math.PI) / 4 + 0.3), 0xb9c4cc, [dx, D + 0.18, dz]);
  for (const a of [0.35, 0.75]) k.add(new THREE.TorusGeometry(R * Math.cos(a) + 0.03, 0.07, 4, k.fine ? 28 : 18).rotateX(Math.PI / 2), 0xb9c4cc, [dx, D + 0.18 + 6 * Math.sin(a), dz]);
  // The slit where the telescope looks out.
  const up = 0.727, out = 0.687, at = (n: number): [number, number, number] => [dx, D + 4.27 + up * n, dz + 4.97 + out * n];
  k.add(new THREE.BoxGeometry(1.7, 3.2, 0.7).rotateX(-0.81), 0x27323c, at(-0.08));
  for (const q of SIDES) k.add(new THREE.BoxGeometry(0.2, 3.3, 0.9).rotateX(-0.81).translate(q * 0.92, 0, 0), c.trim, at(-0.08));
  k.add(new THREE.CylinderGeometry(0.45, 0.55, 2.4, k.fine ? 14 : 9).rotateX(0.757), 0xe9e4d6, at(1)).add(new THREE.CylinderGeometry(0.54, 0.54, 0.35, k.fine ? 14 : 9).rotateX(0.757), GOLD, at(2.1));
  k.sign(5.4, 0.8, [dx, 2.95, dz + R + 0.16], [0, 0, 0], c.band, text('PLANETARIUM', '#ffffff', { back: '#23467f', fill: 0.8 })).box(5.6, 0.9, 0.3, c.band, [dx, 2.95, dz + R], undefined, 0);
  // The entrance: a bright arch with the name.
  const m = -1.6;
  o.arcade(k, m - 3, m + 3, z + 1.2, p.deep, 5.5, 1, 2.4, SUN, { pier: 2, over: 1.2 });
  k.box(6.4, 0.24, 2.8, c.trim, [m, 5.6, z + 1.2], undefined, 0);
  for (const q of SIDES) block(p, m + q * 2.5 - 0.5, m + q * 2.5 + 0.5, z, z + 2.4, 5.5);
  o.openDoor(p, m, z, 2.8, 3, c);
  steps(p, m, z + 0.6, 3.6, 0xd8ccb2);
  k.box(9.2, 1.06, 0.3, c.band, [m, 6.3, z + 2.3], undefined, 0).box(9.4, 0.14, 0.5, c.trim, [m, 6.9, z + 2.3], undefined, 0);
  for (const q of SIDES) k.box(0.3, 0.3, 2.2, c.band, [m + q * 4, 6.3, z + 1.1], undefined, 0);
  o.nameSign(k, s.name, 9, 0.94, [m, 6.3, z + 2.47], c);
  // Gear wheels that turn each other, on the front.
  gear(k, -11.6, 4.7, z + 0.02, 1.75, 12, 0, PINK);
  gear(k, -8.75, 5.95, z + 0.02, 1.35, 9, 0.2, SUN);
  gear(k, -8.7, 3.1, z + 0.02, 1.5, 10, 0.12, SEA);
  windows(p, -14.2, -10.6, 1, z, 1.1, 2.4, 1.2, c.trim);
  windows(p, -24.8, -15.2, 3, -14.5, 1.1, 1.8, 1.6, c.trim, { turn: -1 });
  windows(p, -24.8, -15.2, 3, -14.5, 4.8, 1.8, 1.6, c.trim, { turn: -1 });
  for (const f of [1.1, 4.8]) o.backWindows(p, -14, 1.4, 4, -25.5, f, 2, 1.6, c);
  [PINK, SUN, SEA, 0x6b63c7].forEach((t, i) => k.box(3.7, 0.5, 0.1, t, [-12.2 + i * 3.85, 4.1, -25.56], undefined, 0));
  // The sun and its planets on the roof.
  const sx = -7, sz = -19.6, S = H + 3.4;
  k.drum(0.16, 3.2, IRON, [sx, H + 1.7, sz], 'y', 0.4, 10).ball([1.9, 1.9, 1.9], 'gold', [sx, S + 0.4, sz], undefined, 18);
  for (const [a, r, b, t] of [[0.6, 2.4, 0.55, 0xb9a58c], [2.5, 3.2, 0.85, 0x3f86d0], [4.3, 4, 0.7, 0xc8502c], [5.6, 4.9, 1.35, 0xd9b482]] as const) {
    const X = sx + Math.sin(a) * r, Z = sz + Math.cos(a) * r, up = S + 0.4 + (r - 3) * 0.3;
    k.bar([sx, S - 0.7, sz], [X, S - 0.7, Z], 0.06, IRON).bar([X, S - 0.7, Z], [X, up, Z], 0.06, IRON).ball([b, b, b], t, [X, up, Z], undefined, 14);
    if (b > 1) k.add(new THREE.TorusGeometry(1.05, 0.12, 4, k.fine ? 22 : 14).scale(1, 1, 0.4).rotateX(1.2), SUN, [X, up, Z]);
  }
  o.solar(k, -13.5, -3, H + 0.2, -23.6, 5);
  tank(k, 2.2, H + 0.2, -23.8);
  // The rocket on its stand, with a tower beside it.
  const rx = -11.4, rz = -6.6;
  y.drum(2.4, 0.9, c.trim, [rx, 0, rz], 'y', undefined, 24).drum(2.44, 0.16, c.band, [rx, 0.3, rz], 'y', undefined, 24).drum(0.55, 0.7, IRON, [rx, 0.95, rz], 'y', 0.85, 14);
  y.drum(0.95, 6, WHITE, [rx, 4.3, rz], 'y', 0.95, 20).drum(0.97, 0.7, c.band, [rx, 2.1, rz], 'y', undefined, 20).drum(0.97, 0.5, RED, [rx, 5.4, rz], 'y', undefined, 20).drum(0.55, 1.5, RED, [rx, 8.05, rz], 'y', 0.95, 20).drum(0.05, 1.3, RED, [rx, 9.45, rz], 'y', 0.55, 20);
  y.drum(0.42, 0.1, GOLD, [rx, 6.4, rz + 0.92], 'z', undefined, 16).drum(0.32, 0.08, 'pane', [rx, 6.4, rz + 0.98], 'z', undefined, 16);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.ExtrudeGeometry(new THREE.Shape([[0.8, 1.3], [1.9, 0.5], [1.9, 1.5], [0.8, 3.4]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07).rotateY((i * Math.PI) / 2 + Math.PI / 4);
    y.add(fin, RED, [rx, 0, rz]);
  }
  for (const a of SIDES) y.box(0.12, 8.6, 0.12, SUN, [rx - 1.9, 4.2, rz - 1.5 + a * 0.4], undefined, 0);
  for (let i = 0; i < 7; i++) y.box(0.1, 0.1, 0.8, SUN, [rx - 1.9, 1.2 + i * 1.2, rz - 1.5], undefined, 0);
  y.bar([rx - 1.9, 6.6, rz - 1.5], [rx - 0.5, 6.6, rz - 0.6], 0.07, SUN);
  p.solids.push({ pts: Array.from({ length: 9 }, (_, i): [number, number] => [rx + Math.sin((i * Math.PI) / 4) * 2.4, rz + Math.cos((i * Math.PI) / 4) * 2.4]), h: 9 });
  // A sun clock on the grass, and a tree of sun panels.
  o.lawn(p, 4.6, 15.4, -8.6, -2.4);
  y.drum(1.3, 0.9, c.trim, [7.4, 0.1, -5.4], 'y', 1.45, 20).drum(1.05, 0.06, SUN, [7.4, 0.57, -5.4], 'y', undefined, 20).add(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.8, 0), new THREE.Vector2(0.7, 0), new THREE.Vector2(-0.8, 1)]), { depth: 0.08, bevelEnabled: false }), c.band, [7.4, 0.58, -5.44]);
  post(p, 7.4, -5.4, 2.3, 1);
  y.drum(0.1, 4.4, IRON, [12.8, 2, -4.6], 'y', 0.18, 9);
  for (let i = 0; i < 5; i++) y.add(new THREE.BoxGeometry(1.1, 0.07, 1.5).translate(0, 0, 1.15).rotateX(0.32).rotateY((i / 5) * Math.PI * 2), i % 2 ? 0x1c3a74 : 0x2a559c, [12.8, 4.3, -4.6]);
  y.ball([0.5, 0.5, 0.5], SUN, [12.8, 4.5, -4.6], undefined, 10);
  post(p, 12.8, -4.6, 0.4, 4);
  cityFlag(p, 10.2, -7.6, 8);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 7.2, high: 4.4 });
  p.foot = [m, z + 3];
};

/** The back of a giant book: its title runs up it. */
const spine = (title: string, back: string): Draw => (g, w, h) => {
  g.fillStyle = back;
  g.fillRect(0, 0, w, h);
  g.save();
  g.translate(0, h);
  g.rotate(-Math.PI / 2);
  text(title, '#ffe9b0', { fill: 0.78 })(g, h, w);
  g.restore();
};

/** Quiet study: the front is a shelf of giant books; beside it a reading room with tall windows and a round tower. */
const library: Builder = (p, s) => {
  const c = BLUES, k = p.house, y = p.yard, gate = [2, 5.4] as const, H = 8.2, z = -16;
  o.mass(p, -18, 9, -27.5, z, H, c, { floors: 2 });
  // The shelf, and the books on it.
  const x0 = -17.6, x1 = -1.4, f = z + 1.5;
  k.box(x1 - x0 + 0.6, 0.9 - p.deep, 2, WOOD, [(x0 + x1) / 2, (0.9 + p.deep) / 2, z + 1], undefined, 0).box(x1 - x0 + 0.6, 0.4, 2, WOOD, [(x0 + x1) / 2, 9.7, z + 1], undefined, 0);
  for (const x of [x0 - 0.15, x1 + 0.15]) k.box(0.3, 9, 2, WOOD, [x, 5.2, z + 1], undefined, 0);
  k.box(x1 - x0, 8.7, 0.1, 0x3a2519, [(x0 + x1) / 2, 5.2, z + 0.1], undefined, 0);
  block(p, x0 - 0.3, x1 + 0.3, z, z + 2, 9.9 + p.rise);
  const books: [string, number, number, number][] = [['Anatomy', 1.7, 7.4, 0x9c342c], ['', 0.9, 6.4, 0xd9a441], ['Medicine', 1.9, 7.9, 0x23467f], ['Surgery', 1.6, 6.9, 0x2f6b4a], ['', 0.8, 7.5, 0xb8562c], ['Nursing', 1.6, 6.6, 0x7a3a6b], ['Physiology', 1.9, 7.8, 0x246f78], ['', 1, 7, 0xe6dcc2], ['Pharmacy', 1.7, 7.3, 0x8a2a3c]];
  let x = x0 + 0.1;
  for (const [title, w, h, t] of books) {
    const m = x + w / 2, css = `#${t.toString(16).padStart(6, '0')}`;
    k.box(w, h, 1.5, t, [m, 0.9 + h / 2, f - 0.55], undefined, 0.16).box(w - 0.12, 0.05, 1.3, 0xf4ecd6, [m, 0.93 + h, f - 0.6], undefined, 0);
    for (const q of [0.5, 0.8, h - 0.9, h - 0.6]) k.box(w + 0.03, 0.1, 0.1, GOLD, [m, 0.9 + q, f + 0.18], undefined, 0);
    if (title) k.sign(0.86, 4.3, [m, 0.9 + h / 2, f + 0.215], [0, 0, 0], t, spine(title.toUpperCase(), css));
    x += w + 0.14;
  }
  // The last one leans on its neighbour.
  k.box(0.8, 7, 1.5, 0x3f5fa0, [x + 0.75, 4.45, f - 0.55], [0, 0, 0.13], 0.1);
  // The entrance under an open book.
  const m = 1.8, e = z + 3.4;
  for (const q of SIDES) o.column(p, m + q * 2.6, e - 0.5, 0, 4.92, 0.28, c, { seg: 14, ring: c.band });
  for (const q of SIDES) k.box(3.9, 0.3, 4.2, c.band, [m + q * 1.86, 4.8, z + 1.9], [0, 0, q * 0.3], 0).box(3.6, 0.34, 3.9, 0xfaf4e4, [m + q * 1.74, 5.08, z + 1.9], [0, 0, q * 0.3], 0);
  k.box(0.4, 0.5, 4.2, c.band, [m, 4.26, z + 1.9], undefined, 0);
  o.openDoor(p, m, z, 2.6, 3, c);
  steps(p, m, z, 5, 0xd8ccb2);
  windowAt(k, m, 6.6, z, 3.6, 1.3, c.trim, { shade: false });
  // The reading room: tall windows, a sunshade and desks' lamps behind them.
  for (let i = 0; i < 2; i++) windowAt(k, 5.9 + i * 1.75, 4.1, z, 1.35, 5.4, c.trim, { shade: false });
  k.box(9.3, 1.1, 0.3, c.band, [3.7, 8.95, z + 0.3], undefined, 0);
  o.nameSign(k, s.name, 9.1, 0.96, [3.7, 8.95, z + 0.48], c);
  // The round reading tower with a glass top.
  const tx = 13.2, tz = -20.5, R = 5, T = 10;
  o.drumHouse(p, tx, tz, R, T, c, 30);
  o.roundWindows(p, tx, tz, R - 0.1, -0.75, 3.95, 11, 1.4, 1.2, 3, c, false);
  o.roundWindows(p, tx, tz, R - 0.1, -0.75, 3.95, 11, 5.6, 1.2, 3, c, false);
  k.drum(R + 0.16, 0.3, c.trim, [tx, 5, tz], 'y', undefined, 30).drum(R - 0.8, 1.5, 'pane', [tx, T + 0.9, tz], 'y', undefined, 26).drum(R - 0.2, 0.3, c.trim, [tx, T + 1.75, tz], 'y', undefined, 26).drum(0.5, 1.7, c.band, [tx, T + 2.7, tz], 'y', R - 0.3, 26).ball([0.7, 0.7, 0.7], GOLD, [tx, T + 3.8, tz], undefined, 10);
  for (let i = 0; i < 8; i++) o.onRound(k, tx, tz, R - 0.75, (i / 8) * Math.PI * 2, 0.16, 1.5, 0.16, T + 0.9, c.trim);
  for (const g of [1.1, 5.1]) {
    o.backWindows(p, -17.4, 8.4, 7, -27.5, g, 2, 1.8, c);
    windows(p, -27, -16.6, 3, -18, g, 1.8, 1.8, c.trim, { turn: -1 });
  }
  o.solar(k, -16.5, -3, H + 0.2, -23, 6);
  tank(k, 6.6, H + 0.2, -25.6);
  o.ac(k, -9, 4, -27.5, 'z', -1);
  // Benches under the trees.
  o.lawn(p, -19, -3, -11.6, -2.6);
  o.lawn(p, 8, 19, -11.6, -2.6);
  for (const [a, b] of [[-17, -6.2], [16.4, -7.4]] as const) o.oldTree(p, a, b, 6.4, 2.5);
  for (const a of [-13.6, -10.4, -7.2, 13]) o.bench(p, a, -5.6, 2.2);
  // Three big books to sit on.
  [[0x9c342c, 2.4, 0], [0x2f6b4a, 2.1, 0.15], [0xd9a441, 2.3, -0.1]].forEach(([t, w, a], i) => y.box(w, 0.3, 1.5, t, [-11.3, 0.3 + i * 0.32, -10], [0, a, 0], 0).box(w + 0.02, 0.2, 1.3, 0xf4ecd6, [-11.3, 0.3 + i * 0.32, -9.92 + 0.13], [0, a, 0], 0));
  block(p, -12.5, -10.1, -10.8, -9.2, 1.1);
  o.noticeBoard(p, 9.6, -3.4, 3, 'Quiet Please', c, 0.6);
  cityFlag(p, 10, -9, 8.6);
  for (const a of [-1.8, 5.6]) pot(y, a, e + 0.4, 0xf0a52e);
  o.fence(p, s.plot, gate, c);
  o.gateway(p, s, gate, c, { sign: 7.4, high: 4.4 });
  p.foot = [m, e + 1];
};

export const OFFICES = {
  collectorate,
  municipal,
  court,
  post: postOffice,
  parishad,
  museum,
  science,
  library,
} satisfies Record<string, Builder>;
