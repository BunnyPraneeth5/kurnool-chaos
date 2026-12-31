import { block, post, pot, tree } from '../police/stations';
import { ambulance, band, bay, bed, bench, many, mark, parapet, platform, rail, solar, stairs, tanks, Wall, walls, fence, type Box } from './hospitalParts';
import { board, cityFlag, cross, hull, SIDES, slab, WHITE } from './parts';
import type { Builder, CivicPlan } from './plans';

// Kurnool Government Hospital, the biggest building of the city. The middle follows the real one: a
// plain cream block of three floors with a tall pink frame of pierced concrete round its windows, a
// dark red band, a deep porch on round green pillars with a blue board, open corridors along the
// wings and a blue gate. The tall block behind, the end blocks and the oxygen tanks are our own.

const CREAM = 0xf0e3bf, PALE = 0xf7efda, SHADE = 0xc3b48f, PINK = 0xd8928c, ROSE = 0xe7b0a8, HOLE = 0x7c4446, BAND = 0x8a2f33, BLUE = 0x1f3f9a, SALMON = 0xcd8a6e, TEAL = 0x3f7f78, CAP = 0xcfc09a;
/** Height of one floor. */
const F = 3.9;

/** Two windows with pierced concrete between them, all in one pink frame, as on the real building. */
function pair(w: Wall, a: number, y: number, h = 2, half = 2): void {
  const m = half * 0.24;
  w.put(PINK, [[a - half, a + half, y - 0.2, y + h + 0.2, 0, 0.16]]);
  for (const s of SIDES) {
    const a0 = Math.min(a + s * (m + 0.12), a + s * (half - 0.18)), a1 = Math.max(a + s * (m + 0.12), a + s * (half - 0.18));
    w.put('pane', [[a0, a1, y, y + h, 0, 0.22]], 'f');
    w.put(PALE, [[(a0 + a1) / 2 - 0.04, (a0 + a1) / 2 + 0.04, y, y + h, 0, 0.27], [a0, a1, y + h * 0.66, y + h * 0.66 + 0.07, 0, 0.27]], 'flrt');
  }
  w.screen(a - m, a + m, y, y + h, ROSE, HOLE, 0.24, 0.46);
}

/** The open corridors along a wing: floors, pillars and low walls, with the ward doors in their shade. */
function corridors(p: CivicPlan, x0: number, x1: number, zWall: number, zEdge: number, floors: number, bays: number): void {
  const k = p.house, step = (x1 - x0) / bays, wall = new Wall(k, 'front', zWall), pillars: Box[] = [], low: Box[] = [], caps: Box[] = [], edge: Box[] = [], holes: Box[] = [];
  many(k, SHADE, [[x0, x1, p.deep, floors * F, zWall - 0.02, zWall + 0.03]], 'f');
  many(k, 0x9d9484, [[x0, x1, p.deep, 0.05, zWall, zEdge - 0.05]], 'ftlr');
  for (let i = 0; i < floors; i++) {
    const y = i * F;
    edge.push([x0, x1, y + F - 0.34, y + F, zWall, zEdge + 0.12]);
    for (let b = 0; b < bays; b++) {
      const a = x0 + step * b;
      low.push([a + 0.2, a + step - 0.2, y, y + 1, zEdge - 0.3, zEdge - 0.12]);
      caps.push([a + 0.2, a + step - 0.2, y + 1, y + 1.1, zEdge - 0.36, zEdge - 0.06]);
      if (i) for (let q = 0; q < 5; q++) { const m = a + 0.7 + ((step - 1.4) * q) / 4; holes.push([m - 0.13, m + 0.13, y + 0.36, y + 0.68, zEdge - 0.3, zEdge - 0.07]); }
    }
    // Doors and windows of the wards, by turns.
    wall.row(x0, x1, bays, y + 1.1, step * 0.5, 1.7, PALE, { split: 3, shade: false, skip: (b) => b % 3 === 1 });
    wall.put(TEAL, Array.from({ length: bays }, (_, b) => b).filter((b) => b % 3 === 1).map((b) => { const a = x0 + step * (b + 0.5); return [a - 0.75, a + 0.75, y + 0.05, y + 2.5, 0, 0.1] as const; }));
  }
  for (let b = 0; b <= bays; b++) { const x = x0 + step * b; pillars.push([x - 0.22, x + 0.22, p.deep, floors * F, zEdge - 0.42, zEdge]); }
  many(k, CREAM, pillars, 'fklr');
  many(k, CREAM, low);
  many(k, PINK, caps);
  many(k, PALE, edge, 'ftblr');
  many(k, HOLE, holes, 'f');
}

/** A block of wards with the pink window pairs on every floor. */
function wards(p: CivicPlan, x0: number, x1: number, z0: number, z1: number, floors: number, pairs: number, sides: number, below = true): ReturnType<typeof walls> {
  const k = p.house, H = floors * F, w = walls(k, x0, x1, z0, z1);
  hull(p, x0, x1, z0, z1, 0, H, CREAM);
  band(k, x0, x1, z0, z1, p.deep, 1, 0.08, PALE);
  band(k, x0, x1, z0, z1, F - 0.2, F + 0.25, 0.07, BAND);
  parapet(k, x0, x1, z0, z1, H, 1, CREAM, CAP);
  for (let i = 0; i < floors; i++) {
    const y = i * F + (i ? 1 : 1.2), h = i ? 2 : 1.7;
    // The lowest floors of the blocks behind are only seen from the court.
    if (i === 0 && !below) { /* the caller puts its doors here */ } else if (floors > 3 && i < 2) w.front.row(x0, x1, pairs, y, 2.2, h, PALE, { split: 3 });
    else for (let q = 0; q < pairs; q++) pair(w.front, x0 + ((q + 0.5) * (x1 - x0)) / pairs, y, h, 1.9);
    w.back.row(x0, x1, pairs * 2 - 1, y, 1.6, 1.6, PALE, { shade: false });
    if (sides) for (const s of [w.left, w.right]) s.row(z0, z1, sides, y, 1.5, 1.6, PALE);
  }
  return w;
}

function middle(p: CivicPlan): void {
  const k = p.house, X = 13, Z0 = -39, Z1 = -25, H = 13.2, w = walls(k, -X, X, Z0, Z1);
  hull(p, -X, X, Z0, Z1, 0, H, CREAM);
  band(k, -X, X, Z0, Z1, p.deep, 3.7, 0.06, PALE);
  band(k, -X, X, Z0, Z1, 3.7, 4.35, 0.12, BAND);
  parapet(k, -X, X, Z0, Z1, H, 0.9, CREAM, CAP);
  // The tall frame: two wide windows with pierced concrete above and beside them.
  const f = w.front, a = 4.7;
  f.put(PINK, [[-a - 0.35, a + 0.35, 4.35, 12.1, 0, 0.3], [-a - 0.6, -a - 0.1, 4.35, 12.4, 0, 0.55], [a + 0.1, a + 0.6, 4.35, 12.4, 0, 0.55], [-a - 0.6, a + 0.6, 12, 12.45, 0, 0.6]]);
  for (const y of [4.8, 8.45]) {
    f.screen(-a + 0.3, a - 0.3, y + 2.4, y + 3.2, ROSE, HOLE, 0.36, 0.66);
    for (const s of SIDES) f.screen(Math.min(s * (a - 0.3), s * (a - 1.4)), Math.max(s * (a - 0.3), s * (a - 1.4)), y, y + 2.2, ROSE, HOLE, 0.36, 0.55);
    f.glass(-a + 1.7, a - 1.7, y, y + 2.1, 8, 3, PALE, 0.38);
    f.put(PALE, [[-a + 1.5, a - 1.5, y + 2.1, y + 2.24, 0, 0.75]]);
    for (const x of [-9.3, 9.3]) pair(f, x, y + 0.1, 2.1, 2.2);
  }
  f.ac([[-9.3, 7.6], [10, 11.3]]);
  for (const s of [w.left, w.right]) s.row(Z0, Z1 - 1, 3, 9.6, 1.6, 1.7, PALE);
  for (const y of [1.2, 5.1, 8.9]) w.back.row(-X, X, 7, y, 1.6, 1.8, PALE);
  // The way in, with a wide porch: ambulances and autos stop under it.
  const z1 = -16.4, x1 = 9.6;
  f.door(0, 3.4, 2.7, PALE, 0.02);
  for (const s of SIDES) f.glass(Math.min(s * 2.4, s * 7.6), Math.max(s * 2.4, s * 7.6), 0.5, 2.9, 4, 2, PALE);
  platform(p, -8.4, 8.4, Z1, Z1 + 2.4, 0.14, 0xb9ae9c);
  many(k, SALMON, [[-x1, x1, 4, 4.7, Z1, z1]]);
  many(k, 0xb7785f, [[-x1 + 0.6, x1 - 0.6, 3.92, 4.0, Z1 + 0.2, z1 - 0.6]], 'fklrb');
  many(k, 'ice', [-5.6, 0, 5.6].map((x): Box => [x - 1.2, x + 1.2, 3.86, 3.91, -20.8, -20.5]));
  many(k, BLUE, [[-x1, x1, 4.7, 6.3, z1 - 0.35, z1 - 0.05], [-x1, -x1 + 0.3, 4.7, 6.3, z1 - 3.4, z1 - 0.35], [x1 - 0.3, x1, 4.7, 6.3, z1 - 3.4, z1 - 0.35]]);
  k.sign(19.1, 1.5, [0, 5.5, z1], [0, 0, 0], BLUE, board('Administrative & out patient block', '#ffffff', '#1f3f9a'));
  for (const x of [-8.4, -4, 4, 8.4]) {
    k.drum(0.42, 4 - p.deep, TEAL, [x, (4 + p.deep) / 2, z1 - 1], 'y', undefined, 16).box(1.1, 0.3, 1.1, SALMON, [x, 3.84, z1 - 1], undefined, 0);
    post(p, x, z1 - 1, 0.8, 4);
  }
}

/** The new tall block behind, seen from half the city: the name and a red cross on its roof. */
function tower(p: CivicPlan, name: string): void {
  const k = p.house, X = 16, Z0 = -60, Z1 = -46, n = 7, H = n * F, w = walls(k, -X, X, Z0, Z1);
  hull(p, -X, X, Z0, Z1, 0, H, PALE);
  for (let i = 1; i < n; i++) band(k, -X, X, Z0, Z1, i * F - 0.18, i * F + 0.2, 0.4, i === 1 ? BAND : WHITE);
  parapet(k, -X, X, Z0, Z1, H, 1.1, CREAM, CAP);
  // A shaft of blue glass in the middle, wards with ribbons of windows on both sides.
  w.front.put(BLUE, [[-4.2, 4.2, 0.4, H + 1.6, 0, 0.8]]).glass(-3.6, 3.6, 4.6, H + 0.6, 4, 12, WHITE, 0.95);
  for (let i = 1; i < n; i++) {
    const y = i * F + 1.05;
    for (const s of SIDES) {
      const a0 = Math.min(s * 5, s * 15.4), a1 = Math.max(s * 5, s * 15.4);
      w.front.glass(a0, a1, y, y + 1.9, 6, 1, WHITE);
      w.front.put(PINK, [[a0 - 0.1, a1 + 0.1, y - 0.75, y - 0.2, 0, 0.14]]);
    }
    for (const s of [w.left, w.right]) s.row(Z0, Z1, 4, y, 1.7, 1.7, PALE);
    w.back.row(-X, X, 7, y, 2, 1.7, PALE, { shade: false });
  }
  for (const s of [w.left, w.right]) s.ac([[-49, 8.2], [-52.4, 12], [-56, 16], [-49, 19.9]]);
  // The roof: lift room, the big sign on its frame, the cross.
  const top = H + 7.9;
  hull(p, -4.6, 4.6, Z1 - 7, Z1 - 2.2, H, top, CREAM);
  slab(p, -5, 5, Z1 - 7.4, Z1 - 1.8, top, 0.3, BAND);
  cross(p, 0, H + 5.75, Z1 - 2.2, 3, 'red', WHITE);
  many(k, 0x59616b, [-10.5, -6.3, -2.1, 2.1, 6.3, 10.5].map((x): Box => [x - 0.07, x + 0.07, H, H + 3.5, Z1 - 0.95, Z1 - 0.8]));
  many(k, BLUE, [[-12.6, 12.6, H + 1.5, H + 3.7, Z1 - 0.8, Z1 - 0.55]]);
  k.sign(25, 2.1, [0, H + 2.6, Z1 - 0.5], [0, 0, 0], BLUE, board(name, '#ffffff', '#1f3f9a'));
  tanks(k, [[9, -57], [10.8, -57], [-9, -57]], H);
  solar(k, -14.6, -6, -50.5, H, 2);
  many(k, 'ice', [[-X - 0.2, X + 0.2, H + 1.16, H + 1.24, Z1 + 0.05, Z1 + 0.2]]);
}

/** Two white tanks of oxygen inside a railing. */
function oxygen(p: CivicPlan, x: number, z: number): void {
  const k = p.yard;
  many(k, 0xb3aca0, [[x - 3.4, x + 3.4, -1.5, 0.3, z - 2, z + 2]], 'fklrt');
  for (const s of SIDES) {
    const a = x + s * 1.6;
    k.drum(1.15, 6, 0xf3f5f6, [a, 4.3, z], 'y', undefined, 20).drum(0.5, 0.6, 0xf3f5f6, [a, 7.6, z], 'y', 1.15, 20).drum(1.15, 0.5, 0xdfe3e6, [a, 1.05, z], 'y', 0.6, 20).drum(1.17, 0.5, 0x2a6fc0, [a, 6.4, z], 'y', undefined, 20);
    many(k, 0x59616b, [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].map(([u, v]): Box => [a + u - 0.1, a + u + 0.1, 0.2, 1.6, z + v - 0.1, z + v + 0.1]), 'fklr');
  }
  // Written from the bottom up: a line on its side takes less room on the writing sheet.
  k.sign(3.6, 0.62, [x + 1.6, 3.9, z + 1.18], [0, 0, Math.PI / 2], 0x2a6fc0, board('Oxygen', '#ffffff', '#2a6fc0'));
  k.bar([x - 1.6, 0.9, z - 1.4], [x + 1.6, 0.9, z - 1.4], 0.08, 0xc9ced4).bar([x, 0.9, z - 1.4], [x, 3, z - 1.4], 0.08, 0xc9ced4);
  for (const s of SIDES) { rail(k, [x - 3.3, z + s * 1.9], [x + 3.3, z + s * 1.9], 0.3, 1.5, 0xe0a92c, 0.8); rail(k, [x + s * 3.3, z - 1.9], [x + s * 3.3, z + 1.9], 0.3, 1.5, 0xe0a92c, 0.8); }
  block(p, x - 3.4, x + 3.4, z - 2, z + 2, 8);
}

function gate(p: CivicPlan, name: string): void {
  const k = p.yard, z = -0.9;
  const xs = [-9.6, -2.6, 2.6, 9.6];
  many(k, BLUE, xs.map((x): Box => [x - 0.45, x + 0.45, -0.6, 5, z - 0.45, z + 0.45]));
  many(k, WHITE, xs.map((x): Box => [x - 0.5, x + 0.5, -0.6, 0.7, z - 0.5, z + 0.5]));
  many(k, BLUE, [[-10.4, 10.4, 5, 6.7, z - 0.35, z + 0.35]]);
  many(k, WHITE, [[-10.55, 10.55, 6.7, 6.84, z - 0.45, z + 0.45], [-10.55, 10.55, 4.9, 5.02, z - 0.5, z + 0.5]]);
  k.sign(17.6, 1.6, [0, 5.85, z + 0.39], [0, 0, 0], BLUE, board(name, '#ffffff', '#1f3f9a'));
  for (const s of SIDES) k.box(0.32, 1.1, 0.1, 'red', [s * 9.2, 5.85, z + 0.42], undefined, 0).box(1.1, 0.32, 0.1, 'red', [s * 9.2, 5.85, z + 0.42], undefined, 0);
  k.sign(0.8, 0.5, [2.6, 3.4, z + 0.49], [0, 0, 0], BLUE, board('In', '#ffffff', '#1f3f9a')).sign(0.8, 0.5, [-2.6, 3.4, z + 0.49], [0, 0, 0], BLUE, board('Out', '#ffffff', '#1f3f9a'));
  for (const x of xs) post(p, x, z, 1, 5);
}

export const general: Builder = (p, s) => {
  const k = p.house;
  middle(p);
  // The long wings with their open corridors, a little lower than the middle.
  for (const q of SIDES) {
    const x0 = Math.min(q * 13, q * 43), x1 = Math.max(q * 13, q * 43), H = F * 3;
    hull(p, x0, x1, -37.5, -29, 0, H, CREAM);
    block(p, x0, x1, -29, -26.2, H);
    corridors(p, x0, x1, -29, -26.2, 3, 9);
    parapet(k, x0, x1, -37.5, -26.2, H, 0.8, CREAM, CAP);
    const back = new Wall(k, 'back', -37.5);
    for (let i = 0; i < 3; i++) back.row(x0, x1, 8, i * F + 1.1, 1.7, 1.8, PALE, { shade: false });
    back.ac([1, 4, 7].map((i) => [x0 + (i + 0.5) * (30 / 8), 4.2] as const));
    tanks(k, [[q * 20, -35.5], [q * 21.8, -35.5]], H);
    solar(k, Math.min(q * 24, q * 33), Math.max(q * 24, q * 33), -33, H);
    // Wards behind, joined to the tall block by a closed bridge.
    const w0 = Math.min(q * 24, q * 54), w1 = Math.max(q * 24, q * 54);
    wards(p, w0, w1, -60, -48.5, 4, 5, 3);
    tanks(k, [[q * 48, -57]], F * 4);
    const b0 = Math.min(q * 16, q * 24), b1 = Math.max(q * 16, q * 24);
    many(k, PALE, [[b0, b1, F, F * 2 + 0.4, -55, -51.5]]);
    new Wall(k, 'front', -51.5).glass(b0 + 0.4, b1 - 0.4, F + 1, F + 3, 5, 1, WHITE);
    slab(p, b0, b1, -55.2, -51.3, F * 2 + 0.4, 0.16, BAND);
  }
  // The covered walk from the middle to the tall block.
  many(k, TEAL, [[-2.4, 2.4, 3.3, 3.5, -46, -39], [-1.4, 1.4, 3.5, 3.75, -46, -39]]);
  many(k, WHITE, [-44.6, -40.4].flatMap((z) => [-2.1, 2.1].map((x): Box => [x - 0.12, x + 0.12, p.deep, 3.3, z - 0.12, z + 0.12])), 'fklr');
  for (const z of [-44.6, -40.4]) for (const x of [-2.1, 2.1]) post(p, x, z, 0.3, 3.3);
  tower(p, s.name);

  // Emergency at one end, tests and scans at the other; both come forward and close the front yard.
  const e = wards(p, -57, -43, -39, -21, 3, 2, 4, false), t = wards(p, 43, 57, -39, -21, 3, 2, 4, false);
  e.front.door(-50, 3.6, 2.8, 0xc62f2c, 0.02);
  for (const a of [-53.8, -46.2]) e.front.glass(a - 1.4, a + 1.4, 0.9, 2.9, 3, 1, 0xc62f2c);
  stairs(p, s, -50, -20.7, 4.4, 0.02);
  cross(p, -50, F * 3 + 2.6, -21.3, 2.8, 'red', WHITE);
  many(k, CREAM, [[-51.8, -48.2, F * 3 + 0.9, F * 3 + 4.6, -22.2, -21.35], [48.2, 51.8, F * 3 + 0.9, F * 3 + 4.6, -22.2, -21.35]]);
  many(k, BAND, [[-52, -48, F * 3 + 4.6, F * 3 + 4.8, -22.3, -21.25], [48, 52, F * 3 + 4.6, F * 3 + 4.8, -22.3, -21.25]]);
  bay(p, -57, -43, -21, -10.6, 4.9, { post: PALE });
  ambulance(p, -53.6, -14.6);
  ambulance(p, -46.4, -5.4, Math.PI / 2);
  t.front.door(50, 3, 2.7, BLUE, 0.02);
  for (const a of [46.6, 53.4]) t.front.glass(a - 1.6, a + 1.6, 0.9, 2.9, 3, 1, BLUE);
  stairs(p, s, 50, -20.7, 5, 0.02);
  many(k, WHITE, [[45, 55, 3.75, 4, -21, -17.6]]);
  many(k, BLUE, [[44.9, 55.1, 3.6, 4.7, -17.7, -17.5]]);
  k.sign(6.4, 0.74, [50, 4.16, -17.46], [0, 0, 0], BLUE, board('Diagnostic block', '#ffffff', '#1f3f9a'));
  for (const x of [45.4, 54.6]) { many(k, WHITE, [[x - 0.17, x + 0.17, p.deep, 3.75, -18.2, -17.86]], 'fklr'); post(p, x, -18, 0.4, 3.7); }
  k.drum(1.5, 0.12, WHITE, [50, F * 3 + 2.7, -21.3], 'z', undefined, 24).drum(1.25, 0.06, 0x2a6fc0, [50, F * 3 + 2.7, -21.2], 'z', undefined, 24);
  many(k, WHITE, [[49.2, 50.8, F * 3 + 2.55, F * 3 + 2.85, -21.2, -21.08], [49.85, 50.15, F * 3 + 1.9, F * 3 + 3.5, -21.2, -21.06]], 'flrtb');
  for (const x of [-45, 45]) tanks(k, [[x, -36]], F * 3);

  oxygen(p, 52.6, -8.6);
  // The front yard: gate, a round bed, trees along the wall, benches in their shade.
  gate(p, s.name);
  fence(p, s.plot, [[0, 20.4]], { wall: 0xe4d2b0, trim: PALE, pier: BLUE, lamp: WHITE, gap: 0.6 });
  mark(p, 0xc79a90, [[-2.2, 2.2, -16, -1.6]]);
  mark(p, 0xf3f1e8, [-13.5, 13.5].flatMap((x) => [-3, -7, -11].map((z) => [x - 0.08, x + 0.08, z - 2, z] as const)));
  for (const q of SIDES) {
    bed(p, Math.min(q * 14.5, q * 25.5), Math.max(q * 14.5, q * 25.5), -13.6, -11.4, 0.8, q > 0 ? 0xe2558c : 0xf2b632);
    bed(p, Math.min(q * 28.5, q * 39.5), Math.max(q * 28.5, q * 39.5), -13.6, -11.4, 0.8, q > 0 ? 0xf2b632 : 0xe2558c);
    for (const x of [16, 25, 34]) tree(p, q * x, -4.4, 7 + (x % 3) * 0.6);
    for (const x of [20.5, 29.5]) bench(p, q * x, -4.4);
    bench(p, q * 27, -40.2);
    pot(p.yard, q * 10.8, -15.8, 0xe24a5a);
  }
  cityFlag(p, -12.4, -8.6, 11);
};
