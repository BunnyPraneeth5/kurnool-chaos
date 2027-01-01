// The new front of the Government Hospital seen from the street, in three amounts of wear (pictures only).
// ?wear=mix|1|2|3 (mix: Bunny's choice, level 2 with a few things from 3)&view=street|gate|road|wall. Plot: x to the right from the street (north), z 0 at the wall along the main road, going back along -z.
// The positions follow the agreed plan (plan.cjs). Nothing here is used by the game.
import * as THREE from 'three';
import { Terrain, setTerrain } from '../../../../src/map/terrain';
import { Kit, Sheet, type V } from '../../../../src/police/kit';
import { band, bed, bench, fence, many, mark, parapet, solar, tanks, Wall, walls, type Box } from '../../../../src/civic/hospitalParts';
import { board, cross, hull, SIDES, WHITE } from '../../../../src/civic/parts';
import { oldTree, palm } from '../../../../src/civic/officeParts';
import type { CivicPlan } from '../../../../src/civic/plans';
import { Person, setPeopleDetail, type Look } from '../../../../src/people/figure';
import { buildVehicleMesh, seatedFigure, setRider, type BodyId } from '../../../../src/vehicles/models';
import type { VehicleType } from '../../../../src/vehicles/params';
import { surface, usePbr } from '../../../../src/world/surfaces';
import { dice, fade, Wear } from '../../../../src/civic/wear';

const Q = new URLSearchParams(location.search), MIX = (Q.get('wear') ?? 'mix') === 'mix', L = (MIX ? 2 : Number(Q.get('wear'))) as 1 | 2 | 3, VIEW = Q.get('view') ?? 'street';
/** One of three, by the amount of wear. */
const by = <T>(a: T, b: T, c: T): T => [a, b, c][L - 1];
const W = 1920, H = 1080;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
document.body.append(renderer.domElement);
usePbr(renderer.capabilities.getMaxAnisotropy());
setPeopleDetail('high');
setTerrain(new Terrain({ file: 'flat', x0: -600, z0: -600, cell: 600, w: 3, h: 3, ref: 0 }, new Int16Array(9)));

const CREAM = 0xf0e3bf, PALE = 0xf7efda, SHADE = 0xc3b48f, PINK = 0xd8928c, ROSE = 0xe7b0a8, HOLE = 0x7c4446, BAND = 0x8a2f33, BLUE = 0x1f3f9a, SALMON = 0xcd8a6e, TEAL = 0x3f7f78, CAP = 0xcfc09a, RUST = 0x8a4a26;
const F = 3.9, N = 4, TOP = F * N, GATE_B = -58, GATE_C = 45;
const sheet = new Sheet(2048, 1024), kit = (): Kit => new Kit(sheet, true, 64, true);
const p: CivicPlan = { house: kit(), yard: kit(), solids: [], floors: [], jeeps: [], bikes: [], marks: [], people: [], foot: [0, -20], rise: 0, deep: -0.6 };
const h = p.house, y = p.yard, wear = new Wear(), r = dice(42), scene = new THREE.Scene();
const between = (a: number, b: number): number => a + (b - a) * r();

// ---- the main block ----
function pair(w: Wall, a: number, y0: number, hi = 2, half = 1.9): void {
  const m = half * 0.24;
  w.put(PINK, [[a - half, a + half, y0 - 0.2, y0 + hi + 0.2, 0, 0.16]]);
  for (const s of SIDES) {
    const a0 = Math.min(a + s * (m + 0.12), a + s * (half - 0.18)), a1 = Math.max(a + s * (m + 0.12), a + s * (half - 0.18));
    w.put('pane', [[a0, a1, y0, y0 + hi, 0, 0.22]], 'f');
    w.put(PALE, [[(a0 + a1) / 2 - 0.04, (a0 + a1) / 2 + 0.04, y0, y0 + hi, 0, 0.27], [a0, a1, y0 + hi * 0.66, y0 + hi * 0.66 + 0.07, 0, 0.27]], 'flrt');
  }
  w.screen(a - m, a + m, y0, y0 + hi, ROSE, HOLE, 0.24, 0.46);
}
function corridors(x0: number, x1: number, zWall: number, zEdge: number, bays: number): void {
  const step = (x1 - x0) / bays, wall = new Wall(h, 'front', zWall), pillars: Box[] = [], low: Box[] = [], caps: Box[] = [], edge: Box[] = [], holes: Box[] = [];
  many(h, SHADE, [[x0, x1, p.deep, TOP, zWall - 0.02, zWall + 0.03]], 'f');
  many(h, 0x9d9484, [[x0, x1, p.deep, 0.05, zWall, zEdge - 0.05]], 'ftlr');
  for (let i = 0; i < N; i++) {
    const a0 = i * F;
    edge.push([x0, x1, a0 + F - 0.34, a0 + F, zWall, zEdge + 0.12]);
    for (let b = 0; b < bays; b++) {
      const a = x0 + step * b;
      // The way out of the yard stays open on the ground floor.
      if (i || b % 3 !== 1) { low.push([a + 0.2, a + step - 0.2, a0, a0 + 1, zEdge - 0.3, zEdge - 0.12]); caps.push([a + 0.2, a + step - 0.2, a0 + 1, a0 + 1.1, zEdge - 0.36, zEdge - 0.06]); }
      if (i) for (let q = 0; q < 5; q++) { const m = a + 0.7 + ((step - 1.4) * q) / 4; holes.push([m - 0.13, m + 0.13, a0 + 0.36, a0 + 0.68, zEdge - 0.3, zEdge - 0.07]); }
    }
    wall.row(x0, x1, bays, a0 + 1.1, step * 0.5, 1.7, PALE, { split: 3, shade: false, skip: (b) => b % 3 === 1 });
    wall.put(TEAL, Array.from({ length: bays }, (_, b) => b).filter((b) => b % 3 === 1).map((b) => { const a = x0 + step * (b + 0.5); return [a - 0.75, a + 0.75, a0 + 0.05, a0 + 2.5, 0, 0.1] as const; }));
  }
  for (let b = 0; b <= bays; b++) { const x = x0 + step * b; pillars.push([x - 0.22, x + 0.22, p.deep, TOP, zEdge - 0.42, zEdge]); }
  many(h, CREAM, pillars, 'fklr'); many(h, CREAM, low); many(h, PINK, caps); many(h, PALE, edge, 'ftblr'); many(h, HOLE, holes, 'f');
  // Wear on the low walls, the floor edges and the roof wall.
  const drip = by(0.1, 0.42, 0.85);
  for (let i = 0; i < N; i++) for (let b = 0; b < bays; b++) {
    const m = x0 + step * (b + 0.5), a0 = i * F;
    if (i && r() < drip) wear.put(r() < 0.5 ? 'drip' : 'drip2', m, a0 + 0.5, zEdge - 0.05, step - 0.5, 1, { flip: r() < 0.5 });
    if (L > 1 && r() < by(0, 0.1, 0.22)) wear.put(r() < 0.5 ? 'bare' : 'flakes', m + between(-0.5, 0.5), a0 + 0.52, zEdge - 0.045, between(0.8, 1.6), 0.9);
    if (r() < drip * 0.8) wear.put('drip', m, a0 + F - 0.17, zEdge + 0.13, step, 0.34, { flip: r() < 0.5 });
    if (L === 3 && r() < 0.16) wear.put('bare', m + between(-1, 1), a0 + F - 0.17, zEdge + 0.135, between(0.6, 1.4), 0.34);
    if (r() < drip * 0.8) wear.put('drip2', x0 + step * b, a0 + F - 1.4, zEdge + 0.02, 0.44, 2.1);
  }
  // Clothes put out to dry on the low walls by the patients' families.
  const wash = dice(x0 > 0 ? 31 : 17);
  for (let i = 1; i < N; i++) for (let b = 0; b < bays; b++) { const c = [0xd8433c, 0x3d8fd6, 0xf2c230, 0xf4f1ea, 0x2f9e6b, 0xb0569a][Math.floor(wash() * 6)], at = x0 + step * (b + 0.3 + wash() * 0.35); if (wash() < 0.34) y.box(0.75, 0.72, 0.05, c, [at, i * F + 0.79, zEdge - 0.02], undefined, 0).box(0.75, 0.04, 0.36, c, [at, i * F + 1.13, zEdge - 0.2], undefined, 0); }
  if (L === 3) {
    const lost = dice(x0 > 0 ? 5 : 3);
    for (let b = 0; b < bays; b++) if (lost() < 0.5) wear.put(lost() < 0.6 ? 'bare' : 'brick', x0 + step * (b + 0.2 + lost() * 0.6), TOP + 0.34, zEdge + 0.15, 1.3 + lost() * 1.1, 0.85);
  }
  if (L === 3 || MIX) {
    // Boards where the glass is gone.
    for (const [b, i] of [[3, 2], [5, 1], [0, 3]]) if (b % 3 !== 1) y.box(1.9, 1.2, 0.05, 0x9a7447, [x0 + step * (b + 0.5), i * F + 1.95, zWall + 0.24], [0, 0, 0.07], 0).box(1.9, 0.22, 0.05, 0x7d5c37, [x0 + step * (b + 0.5), i * F + 1.7, zWall + 0.28], [0, 0, -0.2], 0);
  }
  for (let b = 0; b < bays; b++) if (r() < by(0.3, 0.8, 1)) wear.put(b % 2 ? 'drip' : 'drip2', x0 + step * (b + 0.5), TOP + 0.24, zEdge + 0.14, step, 1.15, { flip: r() < 0.5 });
}

/** Stains under each window and along the top of a plain wall, and damp at its foot. */
function aged(x0: number, x1: number, z: number, top: number, sills: readonly (readonly [number, number, number])[]): void {
  const w = x1 - x0;
  wear.put('drip', x0 + w / 2, top - by(0.7, 1.3, 1.9), z, w, by(1.4, 2.6, 3.8)).put('damp', x0 + w / 2, by(0.5, 0.9, 1.3), z, w, by(1, 1.8, 2.6), { flip: true });
  for (const [x, at, wide] of sills) {
    if (r() < by(0.35, 0.9, 1)) wear.put(r() < 0.6 ? 'drip' : 'drip2', x, at - by(0.45, 0.8, 1), z, wide * 0.95, by(0.9, 1.5, 1.9), { flip: r() < 0.5 });
    if (L === 3 && r() < 0.5) wear.put('rust', x + between(-0.8, 0.8), at - 0.5, z, 0.8, 1);
  }
}

const Z1 = -40, MX = 15, M_TOP = TOP + 1.6;
function middle(): void {
  const w = walls(h, -MX, MX, -74, Z1), f = w.front, a = 5.2;
  hull(p, -MX, MX, -74, Z1, 0, M_TOP, CREAM);
  band(h, -MX, MX, -74, Z1, p.deep, 3.7, 0.06, PALE);
  band(h, -MX, MX, -74, Z1, 3.7, 4.35, 0.12, BAND);
  parapet(h, -MX, MX, -74, Z1, M_TOP, 0.9, CREAM, CAP);
  f.put(PINK, [[-a - 0.35, a + 0.35, 4.35, 16.1, 0, 0.3], [-a - 0.6, -a - 0.1, 4.35, 16.4, 0, 0.55], [a + 0.1, a + 0.6, 4.35, 16.4, 0, 0.55], [-a - 0.6, a + 0.6, 16, 16.45, 0, 0.6]]);
  for (const y0 of [4.8, 8.6, 12.4]) {
    f.screen(-a + 0.3, a - 0.3, y0 + 2.4, y0 + 3.2, ROSE, HOLE, 0.36, 0.66);
    for (const s of SIDES) f.screen(Math.min(s * (a - 0.3), s * (a - 1.4)), Math.max(s * (a - 0.3), s * (a - 1.4)), y0, y0 + 2.2, ROSE, HOLE, 0.36, 0.55);
    f.glass(-a + 1.7, a - 1.7, y0, y0 + 2.1, 8, 3, PALE, 0.38);
    f.put(PALE, [[-a + 1.5, a - 1.5, y0 + 2.1, y0 + 2.24, 0, 0.75]]);
    for (const x of [-10.4, 10.4]) pair(f, x, y0 + 0.1, 2.1, 2.3);
  }
  f.ac([[-7, 7.6], [13.6, 11.3], [-13.6, 11.3]]);
  for (const s of [w.left, w.right]) s.row(-74, Z1 - 4, 5, TOP - 2.6, 1.6, 1.7, PALE);
  // The way in under a wide porch, where the drop-off road ends.
  const z1 = -27.5, x1 = 9.6;
  f.door(0, 3.4, 2.7, PALE, 0.02);
  for (const s of SIDES) f.glass(Math.min(s * 2.4, s * 7.6), Math.max(s * 2.4, s * 7.6), 0.5, 2.9, 4, 2, PALE);
  many(h, 0xb9ae9c, [[-8.4, 8.4, -0.5, 0.14, Z1, Z1 + 2.4]], 'flrt');
  many(h, SALMON, [[-x1, x1, 4, 4.7, Z1, z1]]);
  many(h, BLUE, [[-x1, x1, 4.7, 6.3, z1 - 0.35, z1 - 0.05], [-x1, -x1 + 0.3, 4.7, 6.3, z1 - 3.4, z1 - 0.35], [x1 - 0.3, x1, 4.7, 6.3, z1 - 3.4, z1 - 0.35]]);
  h.sign(19.1, 1.5, [0, 5.5, z1], [0, 0, 0], BLUE, board('Administrative & out patient block', '#ffffff', '#1f3f9a'));
  for (const x of [-8.4, -4.4, 4.4, 8.4]) for (const z of [z1 - 1, z1 - 7]) h.drum(0.42, 4.6, TEAL, [x, 1.7, z], 'y', undefined, 16).box(1.1, 0.3, 1.1, SALMON, [x, 3.84, z], undefined, 0);
  // On the roof: the cross and the name.
  many(h, CREAM, [[-4.4, 4.4, M_TOP, M_TOP + 4.4, -50, -43]]);
  many(h, BAND, [[-4.8, 4.8, M_TOP + 4.4, M_TOP + 4.7, -50.4, -42.6]]);
  cross(p, 0, M_TOP + 2.7, -43, 2.4, 'red', WHITE);
  // Wear
  const z = Z1 + 0.05;
  for (const s of SIDES) aged(Math.min(s * 6, s * MX), Math.max(s * 6, s * MX), z + 0.08, M_TOP + 0.8, [4.9, 8.7, 12.5].map((q) => [s * 10.4, q - 0.25, 4.4] as const));
  for (const y0 of [8.6, 12.4]) if (L > 1) wear.put('drip', 0, y0 - 0.3, Z1 + 0.68, 9, by(0, 0.5, 0.7));
  if (L > 1) wear.put('drip', 0, 15.4, Z1 + 0.33, 10.4, 1.1);
  if (L > 1) wear.put('drip', 0, 4.35, z1 + 0.02, 19, 0.7).put('crack', -12.4, 6.6, z + 0.02, 2.6, 3.4).put('patch', 13, 7.1, z + 0.01, 1.5, 1.2);
  wear.put('drip2', 0, 5.75, z1 + 0.03, 19, by(0.35, 0.9, 1.1));
  if (L === 3) wear.put('crack2', 12.9, 13.4, z + 0.03, 2.8, 4.2).put('brick', -14, 15.4, z + 0.02, 1.9, 2.2).put('brick', 7.2, 15.2, z + 0.02, 2, 1.8).put('bare', -7.3, 11.6, z + 0.02, 1.7, 3).put('bare', 7.1, 8.1, z + 0.02, 1.5, 2.4).put('flakes', -13, 9.6, z + 0.02, 3, 2.6).put('bare', 7.6, 4.35, z1 + 0.03, 2.4, 0.66).put('rust', -6, 5.3, z1 + 0.04, 3, 1.4).put('rust', 7.2, 5.3, z1 + 0.04, 2, 1.4).put('mould', 9.8, 15.9, z + 0.02, 6, 2.6);
}

/** The stair towers at both ends of the wings: plain walls, where age shows most. */
function endTower(q: 1 | -1): void {
  const x0 = Math.min(q * 37.5, q * 46), x1 = Math.max(q * 37.5, q * 46), z1 = -38.6, hi = TOP + 1.2, w = walls(h, x0, x1, -60, z1), m = (x0 + x1) / 2;
  hull(p, x0, x1, -60, z1, 0, hi, CREAM);
  band(h, x0, x1, -60, z1, p.deep, 1, 0.08, PALE);
  band(h, x0, x1, -60, z1, F - 0.2, F + 0.25, 0.07, BAND);
  parapet(h, x0, x1, -60, z1, hi, 0.9, CREAM, CAP);
  for (let i = 0; i < N; i++) {
    for (const s of SIDES) pair(w.front, m + s * 2.05, i * F + 1.2, 1.8, 1.7);
    for (const s of [w.left, w.right]) s.row(-58, z1 - 1, 5, i * F + 1.2, 1.5, 1.6, PALE);
  }
  if (L < 3 && !(MIX && q < 0)) w.front.ac([[m, 8.1]]);
  else {
    // The old cooler hangs from one screw, a pane is gone.
    h.box(0.9, 0.6, 0.42, 0xcfc8b8, [m, 8.35, z1 + 0.34], [0, 0, 0.42], 0).box(0.46, 0.42, 0.03, 0x4a4f56, [m - 0.1, 8.32, z1 + 0.57], [0, 0, 0.42], 0);
    h.box(1.15, 1.75, 0.05, 0x9a7447, [m + 3.15, F * 2 + 2.1, z1 + 0.3], [0, 0, 0.04], 0).box(1.2, 0.2, 0.05, 0x7d5c37, [m + 3.15, F * 2 + 2.1, z1 + 0.34], [0, 0, 0.5], 0);
  }
  tanks(h, [[m - 1.5, -43], [m + 1.2, -43]], hi);
  // A rain pipe down the corner.
  h.bar([x0 + 0.35, 0, z1 + 0.14], [x0 + 0.35, hi, z1 + 0.14], 0.07, by(0xe6ddc4, 0xb9a98a, RUST), 7);
  const z = z1 + 0.1;
  aged(x0, x1, z, hi + 0.8, Array.from({ length: N }, (_, i) => SIDES.map((s) => [m + s * 2.05, i * F + 0.95, 3.2] as const)).flat());
  for (const s of ['left', 'right'] as const) { const x = s === 'left' ? x1 + 0.1 : x0 - 0.1; wear.put('drip', x, hi - 0.9, -49, 20, by(1.2, 3, 4.4), { face: s }).put('damp', x, 0.9, -49, 20, by(0.8, 1.8, 2.6), { face: s }); if (L === 3) wear.put('brick', x, 7.4, -41.4, 2.4, 2, { face: s }).put('crack', x, 11.8, -46, 3.4, 4.6, { face: s }); }
  if (L > 1) wear.put('rust', x0 + 0.5, 6, z + 0.02, 0.7, by(0, 2, 3.4)).put('patch', m + 2.9 * q, 8.0, z + 0.01, 1.5, 1.0).put('crack2', m - q * 0.1, 11.6, z + 0.02, 1.8, 3.2, { flip: q > 0 }).put('mould', x1 - 1.6, hi - 0.4, z + 0.01, 3, 1.8);
  if (L === 3) wear.put('brick', x1 - 1.5, 4.55, z + 0.02, 3, 1.4).put('brick', x0 + 1.9, 15.6, z + 0.02, 3, 1.7).put('bare', x0 + 1.5, 7.9, z + 0.02, 2.4, 1.1).put('crack', x1 - 1.7, 15.5, z + 0.03, 3.2, 2.6).put('flakes', m, 15.2, z + 0.02, 5, 1.3).put('bare', m + 0.4, 0.55, z + 0.02, 2.8, 0.9).put('flakes', x0 + 1, 1.8, z + 0.02, 1.8, 2.2);
}

if (MIX) wear.put('brick', -14, 15.4, Z1 + 0.07, 1.9, 2.2).put('brick', -44.1, 15.6, -38.48, 3, 1.7).put('brick', 44.5, 4.55, -38.48, 3, 1.4);
middle();
for (const q of SIDES) {
  const x0 = Math.min(q * MX, q * 37.5), x1 = Math.max(q * MX, q * 37.5);
  hull(p, x0, x1, -58, -43, 0, TOP, CREAM);
  corridors(x0, x1, -43, -40.2, 7);
  parapet(h, x0, x1, -58, -40.2, TOP, 0.8, CREAM, CAP);
  solar(h, Math.min(q * 20, q * 31), Math.max(q * 20, q * 31), -48, TOP, 2);
  tanks(h, [[q * 34, -46]], TOP);
  endTower(q);
}

// ---- the yard: front road, drop-off, lawns ----
const flat = (x0: number, x1: number, z0: number, z1: number, at: number, colour: number, kind: 'road' | 'ground' | 'wall'): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), surface(new THREE.MeshLambertMaterial({ color: colour }), kind));
  m.position.set((x0 + x1) / 2, at, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
};
const ROAD = by(0x625f64, 0x68635f, 0x6e675f), GRASS = by(0x7da052, 0x8a9a52, 0xa0955a);
flat(-420, 420, -420, 160, -0.08, 0xa99672, 'ground');
flat(-420, 420, 15, 25, 0, 0x625f64, 'road');
flat(-420, 420, 25, 27.4, 0.02, 0xbdb4a5, 'wall');
flat(-76, 62, -40, -0.6, -0.05, by(0xc0b49c, 0xb7a88c, 0xab9878), 'ground');
flat(GATE_B - 5, GATE_C + 5, -14.5, -7.5, 0, ROAD, 'road');
for (const g of [GATE_B, GATE_C]) flat(g - 5, g + 5, -7.5, 15.1, 0.004, ROAD, 'road');
flat(-4, 4, -29, -14.4, 0.004, ROAD, 'road');
flat(-9.6, 9.6, -38, -27.4, 0.01, by(0xb9ae9c, 0xb0a48f, 0xa39680), 'wall');
flat(-46, 46, -40, -36.4, 0.012, by(0xc9bfac, 0xbcb09a, 0xab9e86), 'wall');
for (const [x0, x1] of [[-41, -7], [7, 41]]) {
  flat(x0, x1, -35, -16.5, 0.05, GRASS, 'ground');
  const along: [number, number, boolean][] = []; for (let x = x0; x < x1; x += 1.25) along.push([x, -16.5, true], [x, -35, true]); for (let z = -35; z < -16.5; z += 1.25) along.push([x0, z, false], [x1, z, false]);
  along.forEach(([x, z, flatways], i) => {
    if (L === 3 && r() < 0.22) return;
    const tilt = L === 3 && r() < 0.2 ? between(-0.2, 0.2) : 0, tint = i % 4 < 2 ? by(0xf0c63a, 0xd0b258, 0xb9a77c) : by(0x2a2b2f, 0x55524e, 0x7c756a);
    y.box(flatways ? 1.2 : 0.2, 0.34, flatways ? 0.2 : 1.2, tint, [x + (flatways ? 0.62 : 0), 0.07, z + (flatways ? 0 : 0.62)], [tilt, tilt, 0], 0);
  });
}
mark(p, 0xf3f1e8, [[-50, -46, -11.1, -10.9], [-40, -36, -11.1, -10.9], [-30, -26, -11.1, -10.9], [-20, -16, -11.1, -10.9], [16, 20, -11.1, -10.9], [26, 30, -11.1, -10.9], [36, 40, -11.1, -10.9]], 0.02);
mark(p, 0xf3f1e8, Array.from({ length: 32 }, (_, i): [number, number, number, number] => [-96 + i * 6, -93 + i * 6, 19.93, 20.07]), 0.02);
for (const q of SIDES) {
  bed(p, Math.min(q * 9, q * 20), Math.max(q * 9, q * 20), -19.4, -17.8, 0.7, by(q > 0 ? 0xe2558c : 0xf2b632, q > 0 ? 0xe2558c : 0xf2b632, 0xb08a4a), by(0x4f8a3c, 0x5c8438, 0x82803c));
  bench(p, q * 24, -19); bench(p, q * 31, -19);
  oldTree(p, q * 29, -28, 8.6, 3.2); palm(p, q * 12, -24, 8.4, q); 
}
oldTree(p, -69, -12, 9, 3.6); oldTree(p, 57, -14, 9.5, 3.8); oldTree(p, 70, -30, 11, 4.4); oldTree(p, -72, -34, 11, 4.6);
for (const x of [-30, 20]) { y.bar([x, 0, -6.6], [x, 6, -6.6], 0.07, by(0x8d949c, 0x8a8378, RUST), 7).bar([x, 6, -6.6], [x, 6.3, -8.4], 0.05, by(0x8d949c, 0x8a8378, RUST), 6).box(0.3, 0.1, 0.7, 0xe8eaec, [x, 6.3, -8.7], undefined, 0); }

// ---- the wall along the main road, gate B and gate C ----
const IRONS = by(0x3c4149, 0x5f4636, RUST);
fence(p, [152, 90], [[GATE_B, 11.6], [GATE_C, 11.6]], { wall: 0xe4d2b0, trim: PALE, pier: BLUE, lamp: WHITE, rail: IRONS, gap: 0.5 }, false);
function gate(mid: number, name: string, way: string): void {
  const z = -0.35, xs = [mid - 5.9, mid + 5.9], wide = 13.6;
  many(y, BLUE, xs.map((x): Box => [x - 0.5, x + 0.5, -0.6, 5, z - 0.5, z + 0.5]));
  many(y, WHITE, xs.map((x): Box => [x - 0.56, x + 0.56, -0.6, 0.7, z - 0.56, z + 0.56]));
  many(y, BLUE, [[mid - wide / 2, mid + wide / 2, 5, 6.7, z - 0.35, z + 0.35]]);
  many(y, WHITE, [[mid - wide / 2 - 0.15, mid + wide / 2 + 0.15, 6.7, 6.84, z - 0.45, z + 0.45], [mid - wide / 2 - 0.15, mid + wide / 2 + 0.15, 4.9, 5.02, z - 0.5, z + 0.5]]);
  y.sign(11, 1.45, [mid, 5.85, z + 0.37], [0, 0, 0], BLUE, board(name, '#ffffff', '#1f3f9a'));
  for (const s of SIDES) y.box(0.24, 0.84, 0.1, 'red', [mid + s * 6.15, 5.85, z + 0.4], undefined, 0).box(0.84, 0.24, 0.1, 'red', [mid + s * 6.15, 5.85, z + 0.4], undefined, 0);
  y.sign(0.8, 0.5, [xs[0], 3.6, z + 0.53], [0, 0, 0], BLUE, board(way, '#ffffff', '#1f3f9a'));
  // Two iron leaves, folded back into the yard. The worst one hangs off its hinge.
  for (const s of SIDES) {
    const x = mid + s * 5.2, hang = L === 3 && s > 0 && mid === GATE_B ? 0.1 : 0, lift = hang ? -0.16 : 0, pt = (a: number, b: number): V => [x + hang * b * 0.9, b + lift * a * 0.24 + 0.12, z - 0.5 - a];
    for (const b of [0.1, 1.2, 2.5]) y.bar(pt(0, b), pt(5, b), 0.045, IRONS, 6);
    for (let i = 0; i <= 14; i++) if (!(L === 3 && (i === 6 || i === 7 || i === 11))) y.bar(pt((i * 5) / 14, 0.1), pt((i * 5) / 14, 2.75), i % 14 ? 0.022 : 0.05, IRONS, 5);
  }
  // Wear
  const f = z + 0.38;
  wear.put('drip2', mid, 6.35, f + 0.02, wide, by(0.5, 0.9, 1.4));
  for (const x of xs) { wear.put('damp', x, by(0.5, 0.9, 1.2), z + 0.59, 1, by(0.9, 1.7, 2.4)); if (L > 1) wear.put('drip', x, 4, z + 0.53, 1, 1.9); }
  if (L > 1) wear.put('flakes', xs[1], 2.3, z + 0.53, 0.95, 1.6).put('rust', mid - 6.15, 5.35, f + 0.06, 0.8, 0.9);
  if (L === 3) wear.put('bare', mid - 3.6, 5.13, f + 0.03, 2.2, 0.5).put('bare', xs[0], 1.5, z + 0.54, 0.9, 1.5).put('crack2', xs[1], 3.7, z + 0.54, 0.95, 2).put('rust', mid + 6.15, 5.35, f + 0.06, 0.8, 0.9).put('rust', mid + 2.5, 5.7, f + 0.04, 2.2, 1.6).put('flakes', mid + 4.4, 6.3, f + 0.04, 2.4, 0.8);
}
gate(GATE_B, 'Kurnool Government Hospital', 'In');
gate(GATE_C, 'Gate C', 'Out');
for (let x = -75; x < 75; x += 2.8) {
  if (Math.abs(x + 1.4 - GATE_B) < 7.4 || Math.abs(x + 1.4 - GATE_C) < 7.4) continue;
  const m = x + 1.4;
  wear.put('damp', m, 0.34, -0.23, 2.8, by(0.4, 0.62, 0.72), { flip: r() < 0.5 });
  if (r() < by(0, 0.3, 0.55)) wear.put(r() < 0.5 ? 'bare' : 'flakes', m + between(-0.6, 0.6), 0.42, -0.225, between(0.7, 1.5), 0.62);
  if (L === 3 && r() < 0.16) wear.put('brick', m, 0.4, -0.22, 1.5, 0.66);
}
// The notice nobody reads, with more posters round it every year.
for (let i = 0; i < 5; i++) { const x = -49 + i * 4.2; if (i % 2 === 0 && L > 1) wear.put('notice', x, 0.4, -0.2, 1.5, 0.66); else if (i < by(0, 4, 5)) wear.put('posters', x, 0.42, -0.2, 2.4, 1.05); }
if (L === 3) wear.put('posters', GATE_B + 5.9, 1.75, 0.2, 0.98, 1).put('posters', -44.6, 0.42, -0.19, 2.2, 1);

// Dust, oil, leaves and holes on the ground.
const spots = by(8, 22, 40);
for (let i = 0; i < spots; i++) wear.put('oil', between(-60, 48), 0.02, between(-13.6, -8.4), between(1, 2.8), between(0.8, 1.8), { face: 'up', turn: r() * 6 });
for (let i = 0; i < by(6, 30, 80); i++) wear.put('litter', between(-74, 44), 0.06, r() < 0.5 ? between(0.4, 3) : between(-7.2, -1.4), between(1.6, 3.4), between(1, 2), { face: 'up', turn: r() * 6 });
for (const [x, z, a] of by<[number, number, number][]>([], [[-34, -9.4, 1.3], [-55.5, 9, 1.1]], [[-34, -9.4, 2.1], [-55.5, 9, 2.2], [-46, -12.6, 1.7], [-22, -12.4, 1.5], [-60.4, 4.6, 1.5], [14, -9.2, 2], [-1.6, -20, 1.6], [30, -12.8, 1.8]])) wear.put('hole', x, 0.03, z, a, a * 0.72, { face: 'up' });

// Weeds at the foot of walls and up on the roof edge.
const weed = (x: number, at: number, z: number, s: number): void => { for (let i = 0; i < 4; i++) y.add(new THREE.ConeGeometry(0.09 * s, 0.75 * s, 4).translate(0, 0.35 * s, 0).rotateZ((i - 1.5) * 0.38).rotateY(i * 1.9), i % 2 ? 0x6f8a3a : 0x59782f, [x + (i - 1.5) * 0.09, at, z]); };
for (let i = 0; i < by(4, 34, 90); i++) { const x = between(-74, 74); if (Math.abs(x - GATE_B) < 7 || Math.abs(x - GATE_C) < 7) continue; weed(x, 0, r() < 0.6 ? between(0, 0.25) : between(-1.4, -0.7), between(0.4, 1)); }
if (L > 1) for (const [x, at, z] of [[-30, TOP + 0.9, -40.3], [22, TOP + 0.9, -40.3], [-44, TOP + 2.2, -38.7], ...(L === 3 ? [[-14, M_TOP + 1, -40.1], [-26, TOP + 0.9, -40.3], [33, TOP + 0.9, -40.3], [9, 4.75, -27.7], [-62, 6.85, -0.35], [40, TOP + 2.2, -38.7]] : [])]) weed(x, at, z, between(0.8, 1.3));

// ---- poles and wires ----
function wire(k: Kit, a: V, b: V, sag: number, thick = 0.017): void {
  let last = a; const n = 9;
  for (let i = 1; i <= n; i++) { const t = i / n, q: V = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; k.bar(last, q, thick, 0x1d1d20, 4); last = q; }
}
const PB = -48.3, poles = [-112, -82, PB, -6, 27, 62, 95];
poles.forEach((x, i) => {
  y.bar([x, 0, 12.8], [x + (L === 3 && i === 2 ? 0.45 : 0), 8.4, 12.8], 0.13, 0x9c978c, 8).box(0.1, 0.12, 2, 0x6d6a64, [x, 7.9, 12.8], undefined, 0);
  if (!i) return;
  for (let j = 0; j < (MIX ? 6 : by(2, 4, 8)); j++) wire(y, [poles[i - 1], 7.95 - (j > 3 ? (j - 3) * 0.28 : 0), 12 + (j % 4) * 0.55], [x, 7.95 - (j > 3 ? (j - 3) * 0.28 : 0), 12 + (j % 4) * 0.55], j < 2 ? 0.35 : between(0.5, 1.7));
});
if (L > 1) wire(y, [PB, 7.6, 12.8], [-41.75, 14.4, -38.4], 2.2, 0.026);
if (L === 3 || MIX) {
  for (const [a, b, s] of [[[PB, 7.3, 12.8], [-22, 11.2, -40], 3], [[-6, 7.4, 12.8], [-14.6, 12.2, -39.8], 2.6], [[-6, 7.2, 12.8], [14.5, 10, -39.8], 3.4], [[PB, 7.1, 12.8], [GATE_B + 6.6, 6.6, -0.9], 0.9]] as [V, V, number][]) wire(y, a, b, s, 0.026);
  for (const x of [PB, -6]) for (let i = 0; i < 4; i++) y.ring(0.34 + i * 0.05, 0.022, 0x1d1d20, [x + 0.16 + i * 0.03, 6.7 - i * 0.04, 12.9], 14);
  // Cables somebody hung along the front, years ago.
  for (const q of SIDES) { wire(h, [q * 15.2, 11.4, -39.9], [q * 26, 11.6, -39.9], 0.8, 0.02); wire(h, [q * 26, 11.6, -39.9], [q * 38, 11.1, -38.4], 1.1, 0.02); wire(h, [q * 37.8, 16, -38.35], [q * 37.8, 2.6, -38.35], 0, 0.022); wire(h, [q * 37.8, 7.4, -38.3], [q * 45.8, 7.5, -38.3], 0.35, 0.02); }
}

// ---- tea stalls, autos, people at gate B ----
function stall(x: number, z: number, name: string, roof: number, stripe: number): void {
  const w = 3.2;
  y.box(w, 0.95, 0.95, 0x5c7f9a, [x, 0.5, z], undefined, 0).box(w + 0.16, 0.08, 1.1, 0xc9ced4, [x, 1.0, z], undefined, 0);
  for (const s of SIDES) { y.bar([x + s * (w / 2), 0, z + 0.45], [x + s * (w / 2), 2.3, z + 0.45], 0.035, 0x5c4436, 6).bar([x + s * (w / 2), 0, z - 1.5], [x + s * (w / 2), 2.65, z - 1.5], 0.035, 0x5c4436, 6); }
  for (let i = 0; i < 8; i++) y.box((w + 0.7) / 8, 0.05, 2.9, i % 2 ? roof : stripe, [x - (w + 0.7) / 2 + ((i + 0.5) * (w + 0.7)) / 8, 2.5, z - 0.35], [0.14, 0, 0], 0);
  y.sign(w, 0.5, [x, 2.02, z + 0.5], [0, 0, 0], 0xb3202a, board(name, '#ffe9a8', '#b3202a'));
  // The stove, a big kettle, the milk pot, glasses and biscuit jars.
  y.box(0.5, 0.18, 0.5, 0x33363b, [x - 1.1, 1.13, z], undefined, 0).drum(0.2, 0.3, 0xc8ccd2, [x - 1.1, 1.38, z], 'y', 0.24, 14).ball([0.1, 0.1, 0.1], 0x2a2b2f, [x - 1.1, 1.58, z], undefined, 7).bar([x - 0.9, 1.35, z + 0.05], [x - 0.68, 1.52, z + 0.1], 0.035, 0xc8ccd2, 6);
  y.drum(0.2, 0.22, 0xb9bfc6, [x - 0.4, 1.16, z - 0.15], 'y', undefined, 14);
  for (let i = 0; i < 4; i++) y.drum(0.1, 0.26, [0xd9a441, 0xc2773a, 0xe3c27a, 0xb5582f][i], [x + 0.35 + i * 0.28, 1.17, z - 0.2], 'y', undefined, 10).drum(0.1, 0.05, 0xb3202a, [x + 0.35 + i * 0.28, 1.32, z - 0.2], 'y', undefined, 10);
  for (let i = 0; i < 6; i++) y.drum(0.035, 0.09, 0xb06a34, [x + 0.3 + i * 0.13, 1.09, z + 0.28], 'y', undefined, 7);
  y.box(1.7, 0.07, 0.34, 0x8a5a36, [x + 0.1, 0.45, z + 1.7], undefined, 0); for (const s of SIDES) y.box(0.07, 0.45, 0.3, 0x6e452b, [x + 0.1 + s * 0.7, 0.2, z + 1.7], undefined, 0);
}
stall(-71.2, 3.4, 'Chukka Irani Chai', 0x2f6fb0, 0xf2efe4);
stall(-47, 3.4, 'Gavva Tiffins', 0xd0662c, 0xf2efe4);

const add = <T extends THREE.Object3D>(o: T, x: number, z: number, turn: number): T => { o.position.set(x, 0, z); o.rotation.y = turn; o.traverse((m) => { m.castShadow = true; }); scene.add(o); return o; };
const car = (type: VehicleType, tint: number, x: number, z: number, turn: number, who?: Look | number, model?: BodyId): THREE.Object3D => { const m = buildVehicleMesh(type, tint, false, model); if (who !== undefined) setRider(m, who); return add(m, x, z, turn); };
const DRIVER: Look = { who: 'driver' }, E = Math.PI / 2;
[-40.2, -37.8, -35.4, -33].forEach((x, i) => car('auto', i === 2 ? 0x2f9e5b : 0xf2c230, x, 6.4, 0.28 + (i % 2) * 0.05, i % 2 ? DRIVER : undefined));
car('auto', 0xf2c230, -66.4, 9.6, 0.5, DRIVER);
const coming = car('auto', 0xf2c230, GATE_B + 1.9, 4.2, Math.PI, DRIVER); coming.add(seatedFigure('auto', 1, { who: 'aunty' }));
car('ambulance', 0xf5f7fa, -30, -11.2 + 1.7, E, undefined);
car('bike', 0xd13b32, -18, 22.4, E, 0x3d8fd6); car('car', 0xe4573d, 22, 17.6, -E); car('bike', 0x1e8f4e, -76.5, 6.6, 0.4, undefined, 'scooter'); car('bike', 0x3d5a8c, -43.6, 6.2, 0.3); car('bike', 0xd13b32, -74.9, 6.8, 0.5);
car('bus', 0xc7392f, 52, 22.3, E); car('car', 0xe8e4da, 6.4, -31, 0);
const man = (look: Look, x: number, z: number, turn: number, speed = 0): void => { const o = new Person(look, true); for (let i = 0; i < 40 + Math.floor(r() * 20); i++) o.motion.update(1 / 30, { speed, plain: speed > 0 }); add(o.mesh, x, z, turn); };
man({ who: 'teaSeller' }, -71.5, 2.4, 0); man({ who: 'shopkeeper' }, -46.8, 2.4, 0);
man({ who: 'uncle' }, -72.6, 5.6, 2.7); man({ who: 'driver' }, -70.1, 5.8, 3.5); man({ who: 'student' }, -48, 5.9, 2.8); man({ who: 'driver' }, -45.6, 5.7, 3.6);
man({ who: 'grandmother' }, GATE_B - 3.6, -3.4, Math.PI, 1); man({ who: 'aunty', dress: { saree: 0x2f7f86, gold: 0xe6c26a, blouse: 0xb3482c, skin: 0x9a6442 } }, GATE_B - 2.7, -3.2, Math.PI, 1);
man({ who: 'doctor' }, 5.6, -15.2, -2.4, 1.2); man({ who: 'doctor' }, -12, -7, -1.3, 1.2); man({ who: 'aunty' }, -2.5, -25, Math.PI, 1); man({ who: 'uncle' }, 2, -26.4, 0.2, 1); man({ who: 'student' }, -26, 2.4, -E, 1.2);

// ---- what stands behind, plainly ----
for (const [x0, x1, z0, z1, n] of [[-130, -92, -84, -56, 3], [66, 108, -92, -60, 5], [-60, -20, -130, -104, 5], [14, 62, -140, -108, 6], [-170, -140, -60, -30, 2], [120, 160, -60, -34, 2]]) {
  many(h, [0xe6dcc2, 0xdcc9a8, 0xd9d4c8][n % 3], [[x0, x1, -1, n * 3.6, z0, z1]], 'flrt'); many(h, 0x6f8591, Array.from({ length: n }, (_, i) => Array.from({ length: Math.floor((x1 - x0) / 4) }, (_, j): Box => [x0 + 1.2 + j * 4, x0 + 3 + j * 4, i * 3.6 + 1.1, i * 3.6 + 2.6, z1, z1 + 0.05])).flat(), 'f');
}
// The town beyond, far away.
const far = dice(9), off = (a: number, b: number): number => a + (b - a) * far();
const town: Record<number, Box[]> = { 0xe3d2b2: [], 0xd6bfa6: [], 0xcfd4cf: [], 0xe2c9b4: [] };
for (let i = 0; i < 150; i++) { const x = off(-330, 330), z = off(-300, -165), w = off(8, 15); Object.values(town)[i % 4].push([x, x + w, -1, off(4, 13), z, z + 10]); }
for (const [c, list] of Object.entries(town)) many(h, Number(c), list, 'flrt');
for (let i = 0; i < 26; i++) { const x = -190 + i * 15 + off(-4, 4), z = off(-102, -95); oldTree(p, x, z, off(9, 13), off(3.6, 5), 8); }

// ---- draw ----
const faded = (g: THREE.BufferGeometry): THREE.BufferGeometry => fade(g, by(0.02, 0.16, 0.36), by(1, 0.95, 0.83));
const paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall'), glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: by(0x4a7488, 0x4f6d7a, 0x58676b) }), signs = new THREE.MeshBasicMaterial({ vertexColors: true, map: sheet.texture(), color: by(0xffffff, 0xe6dfd2, 0xc9bda8) });
let tris = 0;
for (const k of [h, y]) for (const [g, m] of [[faded(k.body()), paint], [k.boards(), signs], [k.panes(), glass]] as const) if (g) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; tris += g.attributes.position.count / 3; scene.add(q); }
const marks = wear.mesh(); if (marks) scene.add(marks);

const VIEWS: Record<string, { eye: V; look: V; fov: number; size: number }> = {
  street: { eye: [-41, 6.4, 47], look: [-27.2, 6.2, -36], fov: 51, size: 84 },
  gate: { eye: [-72, 2.7, 21.5], look: [-54, 3.7, -4], fov: 50, size: 60 },
  road: { eye: [-53, 3, -9], look: [-14, 5.6, -32], fov: 50, size: 60 },
  wall: { eye: [-43.5, 7, -19.5], look: [-38.6, 8.3, -40], fov: 50, size: 30 },
};
const v = VIEWS[VIEW]; if (!v) throw new Error(`No view called ${VIEW}`);
scene.background = new THREE.Color(0xbfdcec); scene.fog = new THREE.Fog(0xcfdde2, 130, 420);
scene.add(new THREE.HemisphereLight(0xf4f8ff, 0xb8a68e, 1.7));
const sun = new THREE.DirectionalLight(0xffeccb, 2.7), at = new THREE.Vector3(VIEW === 'street' ? -6 : v.look[0], 0, VIEW === 'street' ? -18 : v.look[2]);
sun.position.copy(at).add(new THREE.Vector3(-0.75, 0.95, 0.85).multiplyScalar(120)); sun.target.position.copy(at); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -v.size, right: v.size, top: v.size, bottom: -v.size, near: 1, far: 320 }); scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(v.fov, W / H, 0.1, 900); cam.position.set(...v.eye); cam.lookAt(...v.look);
renderer.render(scene, cam);
document.title = `ready building ${tris} marks ${wear.count}`;
document.body.dataset.info = document.title;
