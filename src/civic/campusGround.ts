import type { Look as Person } from '../people/figure';
import type { V } from '../police/kit';
import { post } from '../police/stations';
import { auto, garden, put, signPost, stall, TAR, weed } from './campusParts';
import { bench, fence, many, type Box } from './hospitalParts';
import { moved, park } from './level';
import { oldTree, officeCar, windows } from './officeParts';
import { board, hull, SIDES, slab, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';
import { lay, motorbikes } from './schoolParts';
import { dice } from './wear';

// The ground of the hospital campus that real roads go through (Hospital Side, step 2): the wall
// along the main road with gates A, B and C, and the front garden with the visitors' parking.

const PALE = 0xf7efda, BLUE = 0x1f3f9a, IRONS = 0x5f4636, CREAM = 0xf0e3bf;

/** The gates in the wall along the main road: a real road goes through each. C is the way out, so nothing stands before it. */
export const GATES = [
  { id: 'A', x: -75, wide: 11, name: 'Gate A', way: 'In, out' },
  { id: 'B', x: -32, wide: 11.6, name: 'Kurnool Government Hospital', way: 'In' },
  { id: 'C', x: 68.6, wide: 12.4, name: 'Gate C', way: 'Out' },
] as const;
/** The wall stands this far back from the plot's front edge: stalls and autos wait before it. */
const WALL = -6.5;
/** Where the autos and bikes you can take stand at gate B; the still ones keep off these. */
export const RANK = { z: -3.2, turn: 0.3, spots: [[-20.6, 'auto'], [-15, 'auto'], [-47.2, 'bike'], [-4, 'bike']] } as const;

export function gate(p: CivicPlan, g: { id: string; x: number; wide: number; name: string; way: string }, w: number): void {
  const y = p.yard, z = -0.35, half = g.wide / 2 + 0.1, xs = [g.x - half, g.x + half], wide = half * 2 + 1.8, big = g.id === 'B', high = big ? 1.7 : 1.3;
  many(y, BLUE, xs.map((x): Box => [x - 0.5, x + 0.5, -0.6, 5, z - 0.5, z + 0.5]), 'fklr');
  many(y, WHITE, xs.map((x): Box => [x - 0.56, x + 0.56, -0.6, 0.7, z - 0.56, z + 0.56]), 'fklrt');
  // The ends of the long beam stay inside the plot.
  const b0 = Math.max(-w / 2, g.x - wide / 2), b1 = Math.min(w / 2, g.x + wide / 2), m = (b0 + b1) / 2;
  many(y, BLUE, [[b0, b1, 5, 5 + high, z - 0.35, z + 0.35]]);
  many(y, WHITE, [[b0 - 0.1, b1 + 0.1, 5 + high, 5.14 + high, z - 0.45, z + 0.45], [b0 - 0.1, b1 + 0.1, 4.9, 5.02, z - 0.5, z + 0.5]]);
  y.sign(big ? 11 : 5.4, high - 0.25, [m, 5 + high / 2, z + 0.37], [0, 0, 0], BLUE, board(g.name, '#ffffff', '#1f3f9a'));
  for (const s of SIDES) many(y, 'red', [[m + s * 5.9 - 0.12, m + s * 5.9 + 0.12, 5 + high / 2 - 0.42, 5 + high / 2 + 0.42, z + 0.35, z + 0.45], [m + s * 5.9 - 0.42, m + s * 5.9 + 0.42, 5 + high / 2 - 0.12, 5 + high / 2 + 0.12, z + 0.35, z + 0.45]], 'flrt');
  y.sign(0.84, 0.5, [xs[0], 3.6, z + 0.53], [0, 0, 0], BLUE, board(g.way, '#ffffff', '#1f3f9a'));
  // Two iron leaves, folded back into the yard; at C the road bends to the right.
  for (const s of SIDES) {
    const x = g.x + s * (half - 0.7), lean = g.id === 'C' ? 0.62 : 0, n = y.fine ? 12 : 7, pt = (a: number, b: number): V => [x + a * lean, b + 0.12, z - 0.5 - a * Math.sqrt(1 - lean * lean)];
    for (const b of [0.1, 1.2, 2.5]) y.bar(pt(0, b), pt(4.6, b), 0.045, IRONS, 5);
    for (let i = 0; i <= n; i++) y.bar(pt((i * 4.6) / n, 0.1), pt((i * 4.6) / n, 2.75), i % n ? 0.022 : 0.05, IRONS, 4);
  }
  const f = z + 0.38;
  put(p, 'drip2', m, 5 + high - 0.35, f + 0.02, b1 - b0, 0.8, { yard: true });
  for (const x of xs) { put(p, 'damp', x, 0.9, z + 0.59, 1, 1.7, { yard: true }); put(p, 'drip', x, 4, z + 0.53, 1, 1.9, { yard: true }); }
  put(p, 'flakes', xs[1], 2.3, z + 0.53, 0.95, 1.6, { yard: true });
  put(p, 'rust', m - 5.9, 5.3, f + 0.1, 0.8, 0.9, { yard: true });
}

/** The wall along the main road, old and full of posters. */
export const hospitalWall: Builder = (p, s) => {
  const [w, d] = s.plot, y = p.yard, r = dice(5), between = (a: number, b: number): number => a + (b - a) * r();
  p.dust = 0.16;
  // The watchman's room behind the wall, beside gate B.
  const x0 = -24.5, x1 = -20.5, z0 = -11.8, z1 = -8.4;
  hull(p, x0, x1, z0, z1, 0, 2.9, CREAM);
  slab(p, x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5, 2.9, 0.22, 0x8a2f33);
  windows(p, z0 + 0.4, z1 - 0.4, 1, x0, 1.1, 1.5, 1.1, PALE, { turn: -1, shade: false });
  windows(p, x0 + 0.4, x1 - 0.4, 1, z1, 1.1, 1.8, 1.1, PALE, { shade: false });
  put(p, 'drip', (x0 + x1) / 2, 2.4, z1 + 0.03, 4, 0.9);
  moved(p, 0, WALL, () => {
    fence(p, [w, d + WALL], GATES.map((g) => [g.x, g.wide] as const), { wall: 0xe4d2b0, trim: PALE, pier: BLUE, lamp: WHITE, rail: IRONS, gap: 0.6 }, false);
    for (const g of GATES) gate(p, g, w);
    const open = (x: number): boolean => GATES.every((g) => Math.abs(x - g.x) > g.wide / 2 + 1.6);
    for (let x = -w / 2 + 1; x < w / 2 - 1.6; x += 2.8) {
      const m = x + 1.4;
      if (!open(m)) continue;
      put(p, 'damp', m, 0.34, -0.23, 2.8, 0.62, { flip: r() < 0.5, yard: true });
      if (r() < 0.3) put(p, r() < 0.5 ? 'bare' : 'flakes', m + between(-0.6, 0.6), 0.42, -0.225, between(0.7, 1.5), 0.62, { yard: true });
    }
    // The notice nobody reads, with more posters round it every year.
    for (const [kind, x] of [['notice', -24], ['posters', -19.4], ['posters', -2], ['notice', 3], ['posters', 8], ['posters', 30], ['posters', 47], ['notice', -45], ['posters', -57]] as const) put(p, kind, x, 0.41, -0.2, kind === 'notice' ? 1.5 : 2.4, kind === 'notice' ? 0.66 : 0.72, { yard: true });
    for (let i = 0; i < 34; i++) { const x = between(-w / 2 + 2, w / 2 - 2); if (open(x)) put(p, 'litter', x, 0.08, between(0.6, 5), between(1.6, 3.2), between(1, 2), { face: 'up', turn: r() * 6, yard: true }); }
    for (let i = 0; i < (y.fine ? 40 : 16); i++) { const x = between(-w / 2 + 1, w / 2 - 1); if (open(x)) weed(y, x, 0, r() < 0.6 ? between(0, 0.25) : between(-1.3, -0.7), between(0.4, 1)); }
  });
  // Stalls and autos at A and B, never at C.
  stall(p, -42.4, -2.9, 'Chukka Irani Chai', 0x2f6fb0, [{ who: 'teaSeller' }, { who: 'uncle' }, { who: 'driver' }]);
  stall(p, -8.4, -2.9, 'Gavva Tiffins', 0xd0662c, [{ who: 'shopkeeper' }, { who: 'student' }, { who: 'driver' }]);
  auto(p, -17.8, -3.2, 0);
  auto(p, -12.2, -3.2, 0, 0x2f9e5b);
  const stand = (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
  stand({ who: 'driver' }, -19.3, -1, 1.2);
  stand({ who: 'driver' }, -18.3, -0.8, -1.4);
  stand({ who: 'grandmother' }, -38.9, -8.6, Math.PI);
  stand({ who: 'aunty' }, -53, -1.6, -0.6);
  for (const [x, h] of [[12, 9.4], [26, 8.6], [41, 9.2], [55, 8.4], [-52, 8.6]]) oldTree(p, x, -10, h, 2.6, 8);
};

/** The visitors' parking: x0, x1, z0, z1; bays along x, on both sides of a lane. */
export const LOT = [-32, 27, -37.6, -11] as const;
const BAYS = 18, BAY = (LOT[1] - LOT[0]) / BAYS;
/** The way in from the campus road takes these bays of the front row. */
const WAY_IN = [8, 9, 10] as const;
/** The middle of a bay (`row` 1: beside the road), and the way a car stands in it with its nose to the lane. */
export const lotBay = (row: 1 | -1, i: number): { x: number; z: number; turn: number } => ({ x: LOT[0] + (i + 0.5) * BAY, z: row > 0 ? LOT[3] - 2.8 : LOT[2] + 2.8, turn: row > 0 ? Math.PI : 0 });
/** The middle of the way in, along x. */
export const LOT_GATE = LOT[0] + (WAY_IN[1] + 0.5) * BAY;

/** Front garden, visitors' parking and the second garden, in front of the theatres' road. */
export const hospitalGarden: Builder = (p) => {
  const y = p.yard, r = dice(23), [x0, x1, z0, z1] = LOT, half = (WAY_IN.length * BAY) / 2;
  p.dust = 0.12;
  // The parking man's cabin, at the way in.
  const cx = LOT_GATE + half + 2;
  hull(p, cx - 1.3, cx + 1.3, -8.4, -6, 0, 2.5, CREAM);
  slab(p, cx - 1.7, cx + 1.7, -8.9, -5.5, 2.5, 0.2, 0x8a2f33);
  windows(p, cx - 1.1, cx + 1.1, 1, -6, 1, 1.5, 1, PALE, { shade: false });
  windows(p, -8.2, -6.2, 1, cx - 1.3, 1, 1.3, 1, PALE, { turn: -1, shade: false });
  put(p, 'drip', cx, 2.1, -5.97, 2.6, 0.8);
  lay(p, x0, x1, z0, z1, TAR, 0.09);
  lay(p, LOT_GATE - half + 0.4, LOT_GATE + half - 0.4, z1, 0, TAR, 0.09);
  const lines: Box[] = [];
  for (const row of [1, -1] as const) for (let i = 0; i <= BAYS; i++) {
    if (row > 0 && i > WAY_IN[0] && i <= WAY_IN[2]) continue;
    const x = x0 + i * BAY, a = row > 0 ? z1 - 5.4 : z0 + 0.2;
    lines.push([x - 0.06, x + 0.06, 0, 0.14, a, a + 2.6], [x - 0.06, x + 0.06, 0, 0.14, a + 2.6, a + 5.2]);
  }
  many(y, 0xd9d4c6, lines, 't');
  for (const [row, i, tint] of [[1, 2, 0xc9563f], [1, 14, 0x3d6fa8], [-1, 1, 0x8d949c], [-1, 6, 0xe8e4da], [-1, 11, 0x5f7247]] as const) { const b = lotBay(row, i); officeCar(p, b.x, b.z, row > 0 ? 2 : 0, { tint }); }
  { const b = lotBay(1, 5); park(p, 'car', b.x, b.z, b.turn); }
  motorbikes(p, x0 + BAY * 15.3, x0 + BAY * 17.7, z0 + 1.6, 7);
  signPost(p, LOT_GATE - half - 3, -7.4, 5, 'Visitors parking');
  for (let i = 0; i < 22; i++) put(p, 'oil', x0 + 2 + r() * (x1 - x0 - 4), 0.14, z0 + 2 + r() * (z1 - z0 - 4), 0.9 + r() * 1.2, 0.8 + r() * 0.8, { face: 'up', turn: r() * 6, yard: true });
  garden(p, -96, -54, -35, -9);
  garden(p, 49, 91, -37.6, -10, 1);
  signPost(p, -50, -7.4, 5.4, ['Gate A: way out', 'Gate B: way in'], 2.5, 1);
  for (const [x, z, h, a] of [[-43, -30, 9.8, 4], [-44, -13, 8.6, 3.3], [36, -31, 10, 4.1], [38, -14, 9, 3.5], [-15, -5.4, 7.4, 2.5], [22, -5.4, 7.4, 2.5], [-99, -24, 8.6, 2.8]]) oldTree(p, x, z, h, a, 8);
  for (const x of [-44, -40, 33, 40]) bench(p, x, -22);
  const stand = (look: Person, x: number, z: number, turn: number): void => { p.people.push({ look, x, z, turn }); };
  stand({ who: 'uncle' }, cx - 2.2, -6.6, -1.2);
  stand({ who: 'aunty' }, -70, -20.6, 0.5);
  stand({ who: 'student' }, -69, -20, -2);
  stand({ who: 'grandmother' }, -43.4, -20.9, 0.2);
  stand({ who: 'driver' }, lotBay(1, 14).x + 2, lotBay(1, 14).z - 1, 1);
  post(p, cx - 2.2, -6.6, 0.4, 1.7);
};
