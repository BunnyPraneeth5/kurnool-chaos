import * as THREE from 'three';
import { post, tank } from '../police/stations';
import { text, type Kit, type V } from '../police/kit';
import type { Look as Person } from '../people/figure';
import { many, type Box } from './hospitalParts';
import { lay, round } from './schoolParts';
import { apart, moved } from './level';
import type { Builder, CivicPlan } from './plans';
import type { CivicSite } from './sites';
import { IRON, SIDES, board, cityFlag, slab, steps } from './parts';
import * as o from './officeParts';
import { GOLD, REDS, TILE, WATER, WOOD, windowAt, windows } from './officeParts';
import { dice, type Mark, type Patch } from './wear';

// The Collectorate (Hospital Side, step 1; Bunny, 2027-01-02): the head of the district in its big
// yard, grown old. The building, two car parks, the meeting hall, the record office and gate F.
// Seen from the road, +x is on the right. The pictures Bunny agreed: docs/design/places/hospital-side.

const BLOOM = [0xe24a5a, 0xf0a52e, 0xf4f1ea, 0xd35ba0] as const;
/** How far back from the plot's front edge: the wall (the tea stall stands before it), the garden and the building. */
const WALL = -5, GARDEN = -11.5, BACK = -19;
/** The drive goes on to the road, this far over the plot's edge. */
export const APRON = 5.2;
const TAR = 0x77716a, LINE = 0xd9d4c6, CLOTH = 0x5c4436;

/** The car parks: x0, x1, z0, z1; bays along z on both sides of a lane. */
export const LOTS = { official: [-87, -60, -46, -7], visitors: [67, 95, -57, -11.5] } as const;
const BAY = 3.25;
/** The middle of a bay (`side` -1: the row at x0), and the way a car stands in it with its nose to the lane. */
export function bay(lot: keyof typeof LOTS, side: 1 | -1, i: number): { x: number; z: number; turn: number } {
  const [x0, x1, z0] = LOTS[lot];
  return { x: side > 0 ? x1 - 2.9 : x0 + 2.9, z: z0 + (i + 0.5) * BAY, turn: (-side * Math.PI) / 2 };
}
/** Bays that stay free: the way in from the drive. */
const WAY_IN = { official: { side: 1, bays: [9, 10] }, visitors: { side: -1, bays: [12, 13] } } as const;

/** The Collector's car waits under the porch. */
export const PORCH = { x: 1.5, z: -39.2 + BACK, turn: Math.PI / 2 } as const;
/** Constables who see what happens round them: at the gate and at the porch. */
export const GUARDS: readonly (readonly [number, number])[] = [[-6.4, -3.4], [-7.4, -57.6]];

function building(p: CivicPlan, s: CivicSite): void {
  const c = REDS, k = p.house, y = p.yard, F = 4.2, H = F * 2, T = F * 3, wz = -48, cz = -44.5;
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
  o.oldTree(p, -50, -34, 7.4, 3.3);
}

function garden(p: CivicPlan): void {
  const c = REDS, y = p.yard;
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
  for (const q of SIDES) o.lampPost(p, q * 9.6, -7, 5.4);
}

const wire = (k: Kit, a: V, b: V, sag: number, n = 5): void => {
  let last = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, q: V = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    k.bar(last, q, 0.018, 0x1d1d20, 4);
    last = q;
  }
};

/** The years on the building: rain stains all over, a few cracks, three patches of bare brick. */
function age(p: CivicPlan): void {
  const r = dice(21), h = p.house, F = 4.2, TOP = F * 2, T = F * 3, WZ = -48, CZ = -44.5;
  const put = (kind: Mark, x: number, y: number, z: number, w: number, hi: number, more: Partial<Patch> = {}): void => { p.marks.push({ kind, x, y, z, w, h: hi, ...more }); };
  const between = (a: number, b: number): number => a + (b - a) * r(), drip = (): Mark => (r() < 0.5 ? 'drip' : 'drip2'), flip = (): { flip: boolean } => ({ flip: r() < 0.5 });
  // The roof edge and the foot of a wall that looks to the front.
  const edges = (x0: number, x1: number, z: number, top: number, foot = true): void => {
    for (let x = x0; x < x1 - 0.5; x += 5) {
      const w = Math.min(5, x1 - x), m = x + w / 2;
      put(drip(), m, top + 0.52, z + 0.13, w, 0.66, flip());
      if (r() < 0.75) put(drip(), m, top + 0.04, z + 0.42, w, 0.28, flip());
      if (foot) put('damp', m, 0.45, z + 0.09, w, 0.9, flip());
      if (foot && r() < 0.35) put(r() < 0.5 ? 'flakes' : 'bare', m + between(-1, 1), 0.45, z + 0.1, between(1, 1.9), 0.75);
    }
  };
  for (const q of SIDES) {
    const a = q > 0 ? 14 : -42, x0 = q > 0 ? 43 : -54, z = -45.5 + 0.02, side = q * 54.02, face = q > 0 ? 'left' : 'right';
    edges(a, a + 28, WZ, TOP);
    for (let i = 0; i < 7; i++) {
      const m = a + 2 + i * 4;
      put(drip(), m, 4.75, WZ + 0.03, 3.4, 0.95, flip());
      if (r() < 0.6) put(drip(), m, 3.62, WZ + 0.91, 3.9, 0.16, flip());
      if (r() < 0.3) put('flakes', m + between(-1, 1), 4.7, WZ + 0.04, 1.4, 0.8);
    }
    for (let i = 0; i <= 7; i++) { put(drip(), a + i * 4, TOP - 1.9, WZ + 0.19, 0.34, 3, flip()); put('damp', a + i * 4, 1.5, WZ + 0.19, 0.34, 1.2); }
    // The corner houses: plain walls, so most is seen here.
    put('drip', x0 + 5.5, 8.3, z, 11, 1.2);
    put('damp', x0 + 5.5, 0.5, z + 0.07, 11, 0.9);
    put('drip', x0 + 5.5, 4.7, z + 0.13, 11.2, 0.25);
    for (let i = 0; i < 3; i++) {
      const m = x0 + 2.5 + i * 3;
      put(drip(), m, 5.25, z, 1.8, 0.95, flip());
      put('drip2', m, 0.98, z + 0.005, 1.8, 0.3);
      if (r() < 0.5) put('rust', m + 0.5, 5.3, z + 0.01, 0.8, 0.9);
    }
    put('crack2', x0 + 4, 6.9, z + 0.01, 1.2, 2.6, flip());
    put('patch', x0 + 7, 2.4, z + 0.005, 1.1, 1.1);
    put('mould', x0 + (q > 0 ? 9.6 : 1.4), 8.3, z + 0.01, 2.6, 1.3);
    put('drip', side, 7.9, -55, 19, 2, { face });
    put('damp', side + q * 0.07, 0.5, -55, 19, 0.9, { face });
    h.bar([x0 + 0.3, 0, z + 0.12], [x0 + 0.3, 9, z + 0.12], 0.07, 0xa58a66, 6); // a rain pipe
    // The middle beside the porch, and the porch's edge.
    put('drip', q * 11.3, 4.75, CZ + 0.03, 3, 0.9);
    put('drip', q * 11.3, 8.8, CZ + 0.03, 3, 0.9);
    put('damp', q * 11.3, 0.45, CZ + 0.09, 3, 0.9);
    put('drip2', q * 9.1, 8.9, -35.42, 2.6, 1.5);
    put(q > 0 ? 'flakes' : 'bare', q * 9.2, 8.55, -35.41, 1.5, 0.9);
    for (let i = 0; i < 3; i++) wire(h, [q * (14 + i * 9.3), 7.75, WZ + 0.22], [q * (14 + (i + 1) * 9.3), 7.7, WZ + 0.22], between(0.25, 0.6));
  }
  edges(-13, 13, CZ, T, false);
  put('drip', 0, T - 2.9, CZ + 0.03, 17, 0.7);
  put('drip2', 0, 9.3, -35.1, 15, 0.5);
  put('crack', -9.1, 10.9, CZ + 0.04, 1.2, 2.4);
  put('brick', -45.4, 4.55, -45.5 + 0.17, 2.6, 1.7);
  put('brick', 27, TOP + 0.5, WZ + 0.15, 2.4, 0.66);
  put('brick', 11.6, 11.5, CZ + 0.04, 1.9, 1.1);
  const tz = -52 + 3.7;
  put('drip', 0, T + 7.1, tz + 0.03, 5.6, 1.4);
  put('drip2', 0, T + 2.9, tz + 0.03, 5.6, 1.9);
  put('crack2', 1.7, T + 2.9, tz + 0.04, 1.2, 2.3);
  put('drip', 0, T + 0.95, tz + 1.03, 9, 1.1);
  put('drip', 47, 3.5, -15.97, 12, 1);
  put('damp', 47, 0.45, -15.9, 12, 0.9);
  put('crack', 42.4, 2.2, -15.96, 1.2, 2.2);
  // Boards for missing glass, and a cooler on one screw.
  for (const [x, at] of [[-32, 6.35], [20, 2.35], [38, 6.35]]) h.box(1.15, 1.85, 0.05, 0x9a7447, [x + 0.55, at, WZ + 0.17], [0, 0, 0.04], 0).box(1.25, 0.2, 0.05, 0x7d5c37, [x + 0.55, at, WZ + 0.21], [0, 0, 0.45], 0);
  h.box(0.95, 0.62, 0.42, 0xcfc8b8, [-51.2, 4, -45.2], [0, 0, 0.4], 0).box(0.5, 0.44, 0.03, 0x4a4f56, [-51.3, 3.97, -44.98], [0, 0, 0.4], 0);
}

/** The wall, gate F, the tea stall and the man who writes petitions; z 0 is the wall. */
function front(p: CivicPlan, s: CivicSite): void {
  const c = REDS, y = p.yard, r = dice(5), gate = [0, 8] as const, [w, d] = s.plot;
  const put = (kind: Mark, x: number, at: number, z: number, wide: number, h: number, more: Partial<Patch> = {}): void => { p.marks.push({ kind, x, y: at, z, w: wide, h, yard: true, ...more }); };
  o.fence(p, [w, d + WALL], gate, c);
  o.gateway(p, s, gate, c, { sign: 9.6 });
  for (const q of SIDES) { put('damp', q * 4.45, 0.5, 0.03, 1, 0.95); put('drip', q * 4.45, 4.1, -0.03, 0.9, 1.4); put(q > 0 ? 'bare' : 'flakes', q * 4.6, 2.2, -0.035, 0.62, 1.1); }
  put('drip2', 0, 5.6, -0.09, 10, 0.6);
  put('rust', 4, 5.3, -0.085, 1, 0.9);
  for (let x = -w / 2 + 2; x < w / 2 - 3; x += 3.4) {
    if (Math.abs(x + 1.7) < 7.4) continue;
    put('damp', x + 1.7, 0.4, -0.235, 3.4, 0.75, { flip: r() < 0.5 });
    if (r() < 0.3) put(r() < 0.35 ? 'bare' : 'flakes', x + 1 + r() * 1.4, 0.42, -0.23, 0.8 + r() * 0.8, 0.62);
  }
  for (const [k, x] of [['notice', 22], ['posters', 26], ['posters', -31], ['notice', -35]] as const) put(k, x, 0.42, -0.22, k === 'notice' ? 1.5 : 2.3, k === 'notice' ? 0.66 : 1);
  for (let i = 0; i < 16; i++) put('litter', (r() - 0.5) * (w - 14), 0.08, 0.6 + r() * 3, 1.6 + r() * 1.6, 1 + r(), { face: 'up', turn: r() * 6 });

  const roofed = (x: number, z: number, wide: number, a: number, b: number): void => {
    for (const q of SIDES) y.bar([x + q * (wide / 2), 0, z + 0.45], [x + q * (wide / 2), 2.3, z + 0.45], 0.035, CLOTH, 5).bar([x + q * (wide / 2), 0, z - 1.5], [x + q * (wide / 2), 2.65, z - 1.5], 0.035, CLOTH, 5);
    for (let i = 0; i < 8; i++) y.box((wide + 0.7) / 8, 0.05, 2.9, i % 2 ? a : b, [x - (wide + 0.7) / 2 + ((i + 0.5) * (wide + 0.7)) / 8, 2.5, z - 0.35], [0.14, 0, 0], 0);
  };
  const table = (x: number, z: number, wide: number, deep: number): void => { p.solids.push({ pts: [[x - wide / 2, z - deep / 2], [x + wide / 2, z - deep / 2], [x + wide / 2, z + deep / 2], [x - wide / 2, z + deep / 2], [x - wide / 2, z - deep / 2]], h: 1 }); };
  const SX = -13.5, Z = 2.1, PX = 14;
  roofed(SX, Z, 3.2, 0x2f7f5c, 0xf2efe4);
  table(SX, Z, 3.2, 0.95);
  y.box(3.2, 0.95, 0.95, 0x5c7f9a, [SX, 0.5, Z], undefined, 0).box(3.36, 0.08, 1.1, 0xc9ced4, [SX, 1, Z], undefined, 0).sign(3.2, 0.5, [SX, 2.02, Z + 0.5], [0, 0, 0], 0xb3202a, board('Chukka Irani Chai', '#ffe9a8', '#b3202a'));
  y.drum(0.2, 0.3, 0xc8ccd2, [SX - 1.1, 1.2, Z], 'y', 0.24, 12).bar([SX - 0.9, 1.17, Z + 0.05], [SX - 0.68, 1.34, Z + 0.1], 0.035, 0xc8ccd2, 5);
  for (let i = 0; i < 4; i++) y.drum(0.1, 0.26, [0xd9a441, 0xc2773a, 0xe3c27a, 0xb5582f][i], [SX + 0.35 + i * 0.28, 1.17, Z - 0.2], 'y', undefined, 8);
  // He sits under a cloth by the gate with an old typewriter.
  roofed(PX, Z, 2.6, 0x3d6fa8, 0x4f80b6);
  table(PX, Z, 1.5, 0.8);
  y.box(1.5, 0.06, 0.8, 0x8a5a36, [PX, 0.76, Z], undefined, 0);
  for (const a of SIDES) for (const b of SIDES) y.box(0.06, 0.75, 0.06, WOOD, [PX + a * 0.66, 0.37, Z + b * 0.32], undefined, 0);
  y.box(0.42, 0.16, 0.36, 0x2f4a44, [PX - 0.2, 0.87, Z], undefined, 0).drum(0.05, 0.5, 0x1f2326, [PX - 0.2, 1, Z + 0.1], 'x', undefined, 8).box(0.24, 0.26, 0.01, 0xf7f5ec, [PX - 0.2, 1.13, Z + 0.12], [-0.25, 0, 0], 0).box(0.28, 0.2, 0.36, 0xe9e2cc, [PX + 0.45, 0.89, Z], undefined, 0);
  y.sign(2.5, 0.62, [PX, 1.98, Z + 0.5], [0, 0, 0], 0xf2c230, text('ARJEELU RAASTHAM', '#1e2228', { back: '#f2c230', edge: '#1e2228', fill: 0.62 }));
  const stand = (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
  stand({ who: 'teaSeller' }, SX - 0.3, Z - 0.95, 0);
  stand({ who: 'uncle' }, SX - 1, Z + 1.3, 2.9);
  stand({ who: 'shopkeeper' }, PX - 0.15, Z - 0.85, 0);
  stand({ who: 'grandmother' }, PX - 0.6, Z + 1.2, 2.9);
}

/** A hall of one room with a tiled roof, at the height of its own ground. */
function hall(p: CivicPlan, s: CivicSite, x0: number, x1: number, z0: number, z1: number, high: number, name: string, n: number): void {
  const c = REDS, h = p.house, m = (x0 + x1) / 2;
  apart(p, s, x0, x1, z0, z1, () => {
    o.mass(p, x0, x1, z0, z1, high, c, { edge: 0 });
    o.tiles(h, x0 - 0.9, x1 + 0.9, z0 - 0.9, z1 + 0.9, high + 0.15, 3, 9);
    windows(p, x0 + 1, m - 2, n, z1, 1.4, 1.8, 2, c.trim);
    windows(p, m + 2, x1 - 1, n, z1, 1.4, 1.8, 2, c.trim);
    for (const q of SIDES) windows(p, z0 + 1, z1 - 1, 3, q > 0 ? x1 : x0, 1.4, 1.8, 2, c.trim, { turn: q });
    o.openDoor(p, m, z1, 2.6, 2.8, c);
    steps(p, m, z1, 4, 0xd8ccb2);
    o.nameSign(h, name, 7, 0.8, [m, high - 0.85, z1 + 0.16], c);
    const put = (kind: Mark, x: number, y: number, z: number, w: number, hi: number): void => { p.marks.push({ kind, x, y, z, w, h: hi }); };
    put('drip', m, high - 1, z1 + 0.03, x1 - x0, 1.2);
    put('damp', m, 0.5, z1 + 0.1, x1 - x0, 0.95);
    put('crack', x0 + 1.3, 2.4, z1 + 0.04, 1.8, 2.6);
  });
}

function carParks(p: CivicPlan): void {
  const y = p.yard, c = REDS, r = dice(8);
  for (const id of ['official', 'visitors'] as const) {
    const [x0, x1, z0, z1] = LOTS[id], n = Math.floor((z1 - z0) / BAY), lines: Box[] = [], way = WAY_IN[id];
    lay(p, x0, x1, z0, z1, TAR);
    for (const side of SIDES) for (let i = 0; i <= n; i++) {
      if (side === way.side && (i === way.bays[1] || i === way.bays[0] + 2)) continue;
      const a = side > 0 ? x1 - 5.5 : x0 + 0.3;
      lines.push([a, a + 5.2, 0, 0.14, z0 + i * BAY - 0.06, z0 + i * BAY + 0.06]);
    }
    many(y, LINE, lines, 't');
    for (let i = 0; i < 10; i++) p.marks.push({ kind: 'oil', x: x0 + 2 + r() * (x1 - x0 - 4), y: 0.14, z: z0 + 2 + r() * (z1 - z0 - 4), w: 0.9 + r() * 1.1, h: 0.8 + r() * 0.8, face: 'up', turn: r() * 6, yard: true });
  }
  // Vehicles that only stand there; the ones you can take are in civic/vehicles.ts.
  const still = (lot: keyof typeof LOTS, side: 1 | -1, i: number, tint?: number): void => { const b = bay(lot, side, i); o.officeCar(p, b.x, b.z, side > 0 ? 3 : 1, { tint }); };
  still('official', -1, 6, 0x5f7247);
  still('visitors', 1, 5, 0xc9563f);
  const sign = (x: number, z: number, w: number, name: string, ink: string, back: string, tint: number): void => {
    y.box(w, 0.8, 0.1, tint, [x, 2.5, z], undefined, 0).sign(w - 0.1, 0.72, [x, 2.5, z + 0.06], [0, 0, 0], tint, board(name, ink, back));
    for (const q of SIDES) { y.bar([x + q * (w / 2 - 0.3), 0, z - 0.05], [x + q * (w / 2 - 0.3), 2.9, z - 0.05], 0.05, 0x6b5a48, 6); post(p, x + q * (w / 2 - 0.3), z - 0.05, 0.2, 2.9); }
  };
  sign(-53.5, -20.6, 5.4, 'Official vehicles', '#fff6dc', '#9c342c', c.band);
  sign(60.5, -20.6, 4.4, 'Visitors parking', '#ffffff', '#23467f', 0x23467f);
}

/** The head of the district: the longest and highest, with a clock tower over a deep porch, a drive round a fountain, and a hall for people's petitions. */
export const collectorate: Builder = (p, s) => {
  const y = p.yard;
  p.dust = 0.16;
  moved(p, 0, BACK, () => { building(p, s); age(p); });
  hall(p, s, 72.6, 96.6, -94, -74, 5.6, 'Meeting Hall', 3);
  hall(p, s, -93, -71, -88, -74, 4.6, 'Record Office', 2);
  moved(p, 0, WALL, () => front(p, s));
  // The drive: in at the gate, round the fountain to the porch, and along to both car parks.
  lay(p, -4, 4, -17, APRON, TAR, 0.1);
  lay(p, LOTS.official[1], LOTS.visitors[0], -17.4, -11.2, TAR, 0.09);
  round(p, 0, -20 + GARDEN, 13.4, TAR, 0.08, 7.4);
  lay(p, -14, 15.5, -61, -54, TAR, 0.08);
  lay(p, -14, -8, -54, -37, TAR, 0.09);
  lay(p, 9, 15.5, -54, -37, TAR, 0.09);
  moved(p, 0, GARDEN, () => garden(p));
  carParks(p);
  for (const [x, z, h, r] of [[-62, -66, 10, 3.9], [61, -68, 9.5, 3.8], [91.5, -65, 8, 3], [-92, -58, 9.5, 3.8], [58, -8.4, 7.5, 2.8], [-92.5, -12, 9, 3.4]]) o.oldTree(p, x, z, h, r, 8);
  o.bench(p, -30, -10);
  o.bench(p, 24, -10);
  // Weeds along the wall.
  const r = dice(33);
  for (let i = 0; i < (y.fine ? 22 : 10); i++) {
    const x = (r() - 0.5) * 190, z = WALL + (r() < 0.6 ? 0.1 + r() * 0.2 : -1 - r() * 0.4), q = 0.5 + r() * 0.6;
    if (Math.abs(x) > 7) for (let j = 0; j < 3; j++) y.add(new THREE.ConeGeometry(0.09 * q, 0.75 * q, 3).translate(0, 0.35 * q, 0).rotateZ((j - 1) * 0.42).rotateY(j * 1.9), j % 2 ? 0x6f8a3a : 0x59782f, [x + (j - 1) * 0.09, 0, z]);
  }
  // People who are always there: the queue for petitions, drivers who wait, two constables.
  const stand = (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
  ([{ who: 'uncle' }, { who: 'aunty' }, { who: 'grandmother' }, { who: 'driver' }, { who: 'student' }] as Person[]).forEach((look, i) => stand(look, 38.2, -18 + BACK - i * 1.15, 0.05));
  const last = bay('official', 1, 8);
  stand({ who: 'driver' }, last.x - 4.4, last.z + 1.2, -1.9);
  stand({ who: 'driver' }, last.x - 5.4, last.z + 0.5, 1);
  for (const [x, z] of GUARDS) { stand({ who: 'constable' }, x, z, 0.4); post(p, x, z, 0.4, 1.7); }
  p.foot = [0, -40 + BACK];
};
