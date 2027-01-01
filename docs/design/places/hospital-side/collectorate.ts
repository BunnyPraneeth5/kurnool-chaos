// The Collectorate from the street, aged as Bunny chose for the hospital, in its bigger yard (pictures only).
// ?view=street|gate|porch|cars|wall. Plot: x to the right from the street (south), z 0 at the wall, going back along -z.
// The building is the game's own (src/civic/offices.ts); positions in the yard follow plan.cjs.
import * as THREE from 'three';
import { Terrain, setTerrain } from '../../../../src/map/terrain';
import { Kit, Sheet, text, type V } from '../../../../src/police/kit';
import { civicShapes, type CivicPlan } from '../../../../src/civic/plans';
import { bench, many, type Box } from '../../../../src/civic/hospitalParts';
import * as o from '../../../../src/civic/officeParts';
import { board, SIDES } from '../../../../src/civic/parts';
import { Person, setPeopleDetail, type Look } from '../../../../src/people/figure';
import { buildVehicleMesh, setRider, type BodyId } from '../../../../src/vehicles/models';
import type { VehicleType } from '../../../../src/vehicles/params';
import { surface, usePbr } from '../../../../src/world/surfaces';
import { dice, fade, Wear, type Mark } from './wear';
import { officerCar } from './officer-car';

const VIEW = new URLSearchParams(location.search).get('view') ?? 'street', W = 1920, H = 1080;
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

const scene = new THREE.Scene(), wear = new Wear(), r = dice(21), c = o.REDS, E = Math.PI / 2;
const between = (a: number, b: number): number => a + (b - a) * r();
const some = <T>(...list: T[]): T => list[Math.floor(r() * list.length)];

// ---- the building as it is in the game, and our own additions ----
const old = civicShapes({ id: 'collectorate', group: 'office', name: 'Kurnool District Collectorate', x: 0, z: 0, a: 0, plot: [200, 104] });
const sheet = new Sheet(2048, 1024), kit = (): Kit => new Kit(sheet, true, 64, true);
const p: CivicPlan = { house: kit(), yard: kit(), solids: [], floors: [], jeeps: [], bikes: [], foot: [0, -20], rise: 0, deep: -0.6 }, h = p.house, y = p.yard;
/** Takes out what stands in a box: the game's simple parked cars make room for better ones. */
function without(g: THREE.BufferGeometry, boxes: readonly Box[]): THREE.BufferGeometry {
  const a = g.attributes.position, keep: number[] = [];
  for (let i = 0; i < a.count; i += 3) {
    const m = [0, 1, 2].map((q) => (a.getComponent(i, q) + a.getComponent(i + 1, q) + a.getComponent(i + 2, q)) / 3);
    if (!boxes.some((b) => m[0] > b[0] && m[0] < b[1] && m[1] > b[2] && m[1] < b[3] && m[2] > b[4] && m[2] < b[5])) keep.push(i, i + 1, i + 2);
  }
  g.setIndex(keep);
  return g.toNonIndexed();
}
const CARS: Box[] = [[-1.2, 4.2, 0.02, 2.4, -40.4, -38], [-44.6, -39.4, 0.05, 2, -21.4, -15]];

// ---- age: level 2 everywhere, a few things from level 3 ----
const drip = (): Mark => some('drip', 'drip2'), flip = (): { flip: boolean } => ({ flip: r() < 0.5 });
const F = 4.2, TOP = F * 2, T = F * 3, WZ = -48, CZ = -44.5;
/** The roof edge and the foot of a wall that looks to the front. */
function edges(x0: number, x1: number, z: number, top: number, foot = true): void {
  for (let x = x0; x < x1 - 0.5; x += 5) {
    const w = Math.min(5, x1 - x), m = x + w / 2;
    wear.put(drip(), m, top + 0.52, z + 0.13, w, 0.66, flip());
    if (r() < 0.75) wear.put(drip(), m, top + 0.04, z + 0.42, w, 0.28, flip());
    if (foot) wear.put('damp', m, 0.45, z + 0.09, w, 0.9, flip());
    if (foot && r() < 0.35) wear.put(some('flakes', 'bare'), m + between(-1, 1), 0.45, z + 0.1, between(1, 1.9), 0.75);
  }
}
for (const q of SIDES) {
  const a = q > 0 ? 14 : -42, x0 = q > 0 ? 43 : -54;
  edges(a, a + 28, WZ, TOP);
  for (let i = 0; i < 7; i++) {
    const m = a + 2 + i * 4;
    wear.put(drip(), m, 4.75, WZ + 0.03, 3.4, 0.95, flip());
    if (r() < 0.6) wear.put(drip(), m, 3.62, WZ + 0.91, 3.9, 0.16, flip());
    if (r() < 0.3) wear.put('flakes', m + between(-1, 1), 4.7, WZ + 0.04, 1.4, 0.8);
  }
  for (let i = 0; i <= 7; i++) wear.put(drip(), a + i * 4, TOP - 1.9, WZ + 0.19, 0.34, 3, flip()).put('damp', a + i * 4, 1.5, WZ + 0.19, 0.34, 1.2);
  // The corner houses: plain walls, so most is seen here.
  const z = -45.5 + 0.02;
  wear.put('drip', x0 + 5.5, 8.3, z, 11, 1.2).put('damp', x0 + 5.5, 0.5, z + 0.07, 11, 0.9).put('drip', x0 + 5.5, 4.7, z + 0.13, 11.2, 0.25);
  for (let i = 0; i < 3; i++) { const m = x0 + 2.5 + i * 3; wear.put(drip(), m, 5.25, z, 1.8, 0.95, flip()).put('drip2', m, 0.98, z + 0.005, 1.8, 0.3); if (r() < 0.5) wear.put('rust', m + 0.5, 5.3, z + 0.01, 0.8, 0.9); }
  wear.put('crack2', x0 + 4, 6.9, z + 0.01, 1.2, 2.6, flip()).put('patch', x0 + 7, 2.4, z + 0.005, 1.1, 1.1).put('mould', x0 + (q > 0 ? 9.6 : 1.4), 8.3, z + 0.01, 2.6, 1.3);
  const side = q * 54 + q * 0.02;
  wear.put('drip', side, 7.9, -55, 19, 2, { face: q > 0 ? 'left' : 'right' }).put('damp', side + q * 0.07, 0.5, -55, 19, 0.9, { face: q > 0 ? 'left' : 'right' });
  // Rain pipes and a cable somebody hung along the wall.
  h.bar([x0 + 0.3, 0, z + 0.12], [x0 + 0.3, 9, z + 0.12], 0.07, 0xa58a66, 7);
  // The middle beside the porch, and its roof edge.
  wear.put('drip', q * 11.3, 4.75, CZ + 0.03, 3, 0.9).put('drip', q * 11.3, 8.8, CZ + 0.03, 3, 0.9).put('damp', q * 11.3, 0.45, CZ + 0.09, 3, 0.9);
  wear.put('drip2', q * 9.1, 8.9, -35.42, 2.6, 1.5).put(q > 0 ? 'flakes' : 'bare', q * 9.2, 8.55, -35.41, 1.5, 0.9);
}
edges(-13, 13, CZ, T, false);
wear.put('drip', 0, T - 2.9, CZ + 0.03, 17, 0.7).put('drip2', 0, 9.3, -35.1, 15, 0.5).put('crack', -9.1, 10.9, CZ + 0.04, 1.2, 2.4);
// Three brick patches, no more.
wear.put('brick', -45.4, 4.55, -45.5 + 0.17, 2.6, 1.7).put('brick', 27, TOP + 0.5, WZ + 0.15, 2.4, 0.66).put('brick', 11.6, 11.5, CZ + 0.04, 1.9, 1.1);
// The tower: its clock stands still.
const tz = -52 + 3.7;
wear.put('drip', 0, T + 7.1, tz + 0.03, 5.6, 1.4).put('drip2', 0, T + 2.9, tz + 0.03, 5.6, 1.9).put('crack2', 1.7, T + 2.9, tz + 0.04, 1.2, 2.3).put('drip', 0, T + 0.95, tz + 1.03, 9, 1.1);
// Boards for missing glass, a cooler on one screw, loose cables.
for (const [x, at] of [[-32, 6.35], [20, 2.35], [-4.2 + 42.2, 6.35]]) h.box(1.15, 1.85, 0.05, 0x9a7447, [x + 0.55, at, WZ + 0.17], [0, 0, 0.04], 0).box(1.25, 0.2, 0.05, 0x7d5c37, [x + 0.55, at, WZ + 0.21], [0, 0, 0.45], 0);
h.box(0.95, 0.62, 0.42, 0xcfc8b8, [-51.2, 4.0, -45.2], [0, 0, 0.4], 0).box(0.5, 0.44, 0.03, 0x4a4f56, [-51.3, 3.97, -44.98], [0, 0, 0.4], 0);
function wire(k: Kit, a: V, b: V, sag: number, thick = 0.017): void {
  let last = a;
  for (let i = 1; i <= 9; i++) { const t = i / 9, q: V = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; k.bar(last, q, thick, 0x1d1d20, 4); last = q; }
}
for (const q of SIDES) { for (let i = 0; i < 3; i++) wire(h, [q * (14 + i * 9.3), 7.75, WZ + 0.22], [q * (14 + (i + 1) * 9.3), 7.7, WZ + 0.22], between(0.25, 0.6)); wire(h, [q * 43.2, 9.2, -45.3], [q * 43.2, 2.2, -45.3], 0); }

// Gate F, the wall along the street, the petition hall.
for (const x of SIDES) wear.put('damp', x * 4.45, 0.5, 0.03, 1, 0.95).put('drip', x * 4.45, 4.1, -0.03, 0.9, 1.4).put(x > 0 ? 'bare' : 'flakes', x * 4.6, 2.2, -0.035, 0.62, 1.1);
wear.put('drip2', 0, 5.6, -0.09, 10, 0.6).put('rust', 4, 5.3, -0.085, 1, 0.9).put('flakes', -4.3, 5.1, -0.08, 1.3, 0.6);
for (let x = -99; x < 99; x += 3.4) {
  const m = x + 1.7; if (Math.abs(m) < 7.4) continue;
  wear.put('damp', m, 0.4, -0.235, 3.4, 0.75, flip());
  if (r() < 0.3) wear.put(some('bare', 'flakes', 'flakes'), m + between(-0.7, 0.7), 0.42, -0.23, between(0.8, 1.6), 0.62);
}
for (const [k, x] of [['notice', 22], ['posters', 26], ['posters', -31], ['notice', -35]] as const) wear.put(k, x, 0.42, -0.22, k === 'notice' ? 1.5 : 2.3, k === 'notice' ? 0.66 : 1);
wear.put('drip', 47, 3.5, -15.97, 12, 1).put('damp', 47, 0.45, -15.9, 12, 0.9).put('crack', 42.4, 2.2, -15.96, 1.2, 2.2);

// ---- the bigger yard: two car parks, meeting hall, record office ----
const flat = (x0: number, x1: number, z0: number, z1: number, at: number, colour: number, kind: 'road' | 'ground' | 'wall'): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), surface(new THREE.MeshLambertMaterial({ color: colour }), kind));
  m.position.set((x0 + x1) / 2, at, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
};
flat(-420, 420, -420, 200, -0.08, 0xa99672, 'ground');
flat(-99.6, 99.6, -103.6, -0.5, -0.04, 0xb9a888, 'ground');
flat(-420, 420, 5, 15, 0, 0x66615f, 'road');
flat(-5, 5, 14.9, 200, 0.004, 0x66615f, 'road');
flat(-4, 4, -12, 5.1, 0.004, 0x716b66, 'road');
const LOTS: [number, number, number, number][] = [[-93, -66, -54, -15], [62, 90, -49, -5]];
for (const [x0, x1, z0, z1] of LOTS) {
  flat(x0, x1, z0, z1, 0.004, 0x77716a, 'road');
  const lines: Box[] = []; for (let z = z0; z <= z1 + 0.1; z += 3.25) for (const a of [x0 + 0.3, x1 - 5.5]) lines.push([a, a + 5.2, 0, 0.03, z - 0.06, z + 0.06]);
  many(y, 0xd9d4c6, lines, 't');
  for (let i = 0; i < 12; i++) wear.put('oil', between(x0 + 2, x1 - 2), 0.02, between(z0 + 2, z1 - 2), between(0.9, 2), between(0.8, 1.6), { face: 'up', turn: r() * 6 });
}
flat(-66, 66, -41, -35, 0.002, 0x77716a, 'road'); flat(-42, 42, -14, -5, 0.002, 0xaa9a7c, 'ground');
function hall(x0: number, x1: number, z0: number, z1: number, high: number, name: string, n: number): void {
  const m = (x0 + x1) / 2;
  o.mass(p, x0, x1, z0, z1, high, c, { edge: 0 }); o.tiles(h, x0 - 0.9, x1 + 0.9, z0 - 0.9, z1 + 0.9, high + 0.15, 3, 9);
  o.windows(p, x0 + 1, m - 2, n, z1, 1.4, 1.8, 2, c.trim); o.windows(p, m + 2, x1 - 1, n, z1, 1.4, 1.8, 2, c.trim); o.openDoor(p, m, z1, 2.6, 2.8, c);
  o.windows(p, z0 + 1, z1 - 1, 4, x1, 1.4, 1.8, 2, c.trim, { turn: 1 }); o.windows(p, z0 + 1, z1 - 1, 4, x0, 1.4, 1.8, 2, c.trim, { turn: -1 });
  o.nameSign(h, name, 7, 0.8, [m, high - 0.85, z1 + 0.16], c);
  wear.put('drip', m, high - 1, z1 + 0.03, x1 - x0, 1.2).put('damp', m, 0.5, z1 + 0.1, x1 - x0, 0.95).put('crack', x0 + 1.3, 2.4, z1 + 0.04, 1.8, 2.6);
}
hall(73, 97, -87, -67, 5.6, 'Meeting Hall', 3);
hall(-97, -79, -99, -85, 4.6, 'Record Office', 2); wear.put('bare', -93, 1.9, -84.94, 2.4, 1.6);
y.box(5.4, 0.8, 0.1, c.band, [-79.5, 2.5, -55], undefined, 0).sign(5.3, 0.72, [-79.5, 2.5, -54.94], [0, 0, 0], c.band, board('Official vehicles', '#fff6dc', '#9c342c'));
y.box(4.4, 0.8, 0.1, 0x23467f, [76, 2.5, -4.3], undefined, 0).sign(4.3, 0.72, [76, 2.5, -4.24], [0, 0, 0], 0x23467f, board('Visitors parking', '#ffffff', '#23467f'));
for (const x of [-82, -77, 74.2, 77.8]) y.bar([x, 0, x < 0 ? -55.05 : -4.35], [x, 2.9, x < 0 ? -55.05 : -4.35], 0.05, 0x6b5a48, 6);
for (const [x, z, a, b] of [[-60, -20, 9, 3.6], [-58, -66, 10, 4], [58, -52, 9.5, 3.9], [95, -52, 9, 3.6], [-96, -66, 10, 4.2], [60, -3.4, 7.5, 2.8], [-25, -3.6, 7, 2.7], [93, -2.8, 8, 3], [-96, -6, 9, 3.5]]) o.oldTree(p, x, z, a, b);
bench(p, -30, -5.6); bench(p, 24, -5.6);
const weed = (x: number, at: number, z: number, s: number): void => { for (let i = 0; i < 4; i++) y.add(new THREE.ConeGeometry(0.09 * s, 0.75 * s, 4).translate(0, 0.35 * s, 0).rotateZ((i - 1.5) * 0.38).rotateY(i * 1.9), i % 2 ? 0x6f8a3a : 0x59782f, [x + (i - 1.5) * 0.09, at, z]); };
for (let i = 0; i < 40; i++) { const x = between(-98, 98); if (Math.abs(x) > 7) weed(x, 0, r() < 0.6 ? between(0, 0.25) : between(-1.4, -0.7), between(0.4, 1)); }
for (const [x, at, z] of [[-33, TOP + 0.95, WZ], [20, TOP + 0.95, WZ], [37, TOP + 0.95, WZ], [-8, T + 0.95, CZ]]) weed(x, at, z, 1);
for (let i = 0; i < 26; i++) wear.put('litter', between(-95, 95), 0.03, between(0.4, 4), between(1.6, 3.2), between(1, 2), { face: 'up', turn: r() * 6 });
wear.put('hole', -14, 0.03, 9, 1.5, 1, { face: 'up' }).put('hole', 3, 0.03, 22, 1.2, 0.9, { face: 'up' });

// ---- poles, a tea stall, and the man who writes petitions ----
const poles = [-124, -92, -60, -28, 9, 42, 76, 110];
poles.forEach((x, i) => { y.bar([x, 0, 4.1], [x, 8.4, 4.1], 0.13, 0x9c978c, 8).box(0.1, 0.12, 2, 0x6d6a64, [x, 7.9, 4.1], undefined, 0); if (i) for (let j = 0; j < 6; j++) wire(y, [poles[i - 1], 7.95 - (j > 3 ? (j - 3) * 0.28 : 0), 3.3 + (j % 4) * 0.55], [x, 7.95 - (j > 3 ? (j - 3) * 0.28 : 0), 3.3 + (j % 4) * 0.55], j < 2 ? 0.35 : between(0.5, 1.4)); });
wire(y, [-28, 7.5, 4.1], [-20, 8.9, -47.6], 1.8, 0.024); wire(y, [9, 7.5, 4.1], [12.9, 12, -44.2], 2, 0.024);
for (let i = 0; i < 4; i++) y.ring(0.34 + i * 0.05, 0.022, 0x1d1d20, [-27.84 + i * 0.03, 6.7 - i * 0.04, 4.2], 14);
function roofed(x: number, z: number, w: number, a: number, b: number): void {
  for (const s of SIDES) y.bar([x + s * (w / 2), 0, z + 0.45], [x + s * (w / 2), 2.3, z + 0.45], 0.035, 0x5c4436, 6).bar([x + s * (w / 2), 0, z - 1.5], [x + s * (w / 2), 2.65, z - 1.5], 0.035, 0x5c4436, 6);
  for (let i = 0; i < 8; i++) y.box((w + 0.7) / 8, 0.05, 2.9, i % 2 ? a : b, [x - (w + 0.7) / 2 + ((i + 0.5) * (w + 0.7)) / 8, 2.5, z - 0.35], [0.14, 0, 0], 0);
}
const SX = -13.5, SZ = 2.1;
roofed(SX, SZ, 3.2, 0x2f7f5c, 0xf2efe4);
y.box(3.2, 0.95, 0.95, 0x5c7f9a, [SX, 0.5, SZ], undefined, 0).box(3.36, 0.08, 1.1, 0xc9ced4, [SX, 1, SZ], undefined, 0).sign(3.2, 0.5, [SX, 2.02, SZ + 0.5], [0, 0, 0], 0xb3202a, board('Chukka Irani Chai', '#ffe9a8', '#b3202a'));
y.drum(0.2, 0.3, 0xc8ccd2, [SX - 1.1, 1.3, SZ], 'y', 0.24, 14).ball([0.1, 0.1, 0.1], 0x2a2b2f, [SX - 1.1, 1.5, SZ], undefined, 7).bar([SX - 0.9, 1.27, SZ + 0.05], [SX - 0.68, 1.44, SZ + 0.1], 0.035, 0xc8ccd2, 6);
for (let i = 0; i < 4; i++) y.drum(0.1, 0.26, [0xd9a441, 0xc2773a, 0xe3c27a, 0xb5582f][i], [SX + 0.35 + i * 0.28, 1.17, SZ - 0.2], 'y', undefined, 10).drum(0.1, 0.05, 0xb3202a, [SX + 0.35 + i * 0.28, 1.32, SZ - 0.2], 'y', undefined, 10);
// He sits under a cloth by the gate with an old typewriter.
const PX = 14, PZ = 2.1;
roofed(PX, PZ, 2.6, 0x3d6fa8, 0x4f80b6);
y.box(1.5, 0.06, 0.8, 0x8a5a36, [PX, 0.76, PZ], undefined, 0); for (const a of SIDES) for (const b of SIDES) y.box(0.06, 0.75, 0.06, 0x6e452b, [PX + a * 0.66, 0.37, PZ + b * 0.32], undefined, 0);
y.box(0.42, 0.16, 0.36, 0x2f4a44, [PX - 0.2, 0.87, PZ], undefined, 0.03).drum(0.05, 0.5, 0x1f2326, [PX - 0.2, 1.0, PZ + 0.1], 'x', undefined, 10).box(0.24, 0.26, 0.01, 0xf7f5ec, [PX - 0.2, 1.13, PZ + 0.12], [-0.25, 0, 0], 0).box(0.28, 0.2, 0.36, 0xe9e2cc, [PX + 0.45, 0.89, PZ], undefined, 0);
y.sign(2.5, 0.62, [PX, 1.98, PZ + 0.5], [0, 0, 0], 0xf2c230, text(['ARJEELU', 'RAASTHAM'].join(' '), '#1e2228', { back: '#f2c230', edge: '#1e2228', fill: 0.62 }));

// ---- vehicles ----
const add = <O extends THREE.Object3D>(q: O, x: number, z: number, turn: number): O => { q.position.set(x, 0, z); q.rotation.y = turn; q.traverse((m) => { m.castShadow = true; }); scene.add(q); return q; };
const car = (type: VehicleType, tint: number, x: number, z: number, turn: number, who?: Look | number, model?: BodyId): THREE.Object3D => { const m = buildVehicleMesh(type, tint, false, model); if (who !== undefined) setRider(m, who); return add(m, x, z, turn); };
const lacquer = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'vehicle');
let carTris = 0;
function officer(plate: string, x: number, z: number, turn: number, flag = false): void {
  const s = new Sheet(512, 256), k = new Kit(s, true, 300, true); officerCar(k, plate, flag);
  const body = k.body(), g = new THREE.Group(); carTris = body.attributes.position.count / 3;
  g.add(new THREE.Mesh(body, lacquer), new THREE.Mesh(k.boards()!, new THREE.MeshBasicMaterial({ vertexColors: true, map: s.texture() })));
  add(g, x, z, turn);
}
officer('COLLECTOR', 1.6, -39.2, E, true);
// The official car park: two rows, noses to the lane between them.
const lot = (i: number): number => -52.4 + i * 3.25;
['JOINT COLLECTOR', 'REVENUE', 'GOVT OF KURNOOL', 'ROADS DEPT', 'WATER DEPT'].forEach((s, i) => officer(s, -69.2, lot([11, 10, 8, 6, 3][i]), -E));
const duty = (x: number, z: number, turn: number, tint: number): void => {
  const m = car('suv', tint, x, z, turn), s = new Sheet(512, 128), k = new Kit(s, true, 220, true);
  k.signs(1.5, 0.24, 1.0, 0.98, -0.25, 0x23467f, text('ON GOVT DUTY', '#ffffff', { back: '#23467f', round: 0, fill: 0.8 }));
  m.add(new THREE.Mesh(k.boards()!, new THREE.MeshBasicMaterial({ vertexColors: true, map: s.texture() })));
};
duty(-89.6, lot(11), E, 0xf1eee4); duty(-89.6, lot(10), E, 0xf1eee4); duty(-89.6, lot(7), E, 0x5f7247); duty(-69.2, lot(1), -E, 0x5f7247);
officer('TAHSILDAR', -89.6, lot(5), E); car('car', 0xf1eee4, -89.6, lot(3), E); car('car', 0xf1eee4, -69.2, lot(9), -E, undefined, 'policeJeep');
for (let i = 0; i < 4; i++) car('bike', [0x2f5fa8, 0xd13b32, 0x3a3d42, 0x1e8f4e][i], -64.5 + i * 1.15, -25.5, 0.1 + i * 0.03, undefined, i % 2 ? 'scooter' : undefined);
for (const [i, t] of [[0, 0xe4573d], [1, 0x3d8fd6], [3, 0xe8e4da], [4, 0x2f9e5b], [7, 0xf2b33d], [9, 0x8d969e]]) car('car', t, 65, -47.4 + i * 3.25, E);
for (const [i, t] of [[1, 0x8d969e], [2, 0xe4573d], [6, 0x24252b], [8, 0xe8e4da]]) car('car', t, 87, -47.4 + i * 3.25, -E);
const DRIVER: Look = { who: 'driver' };
for (const [x, z, t] of [[-19, 2.4, 0.5], [-22, 2.5, 0.45], [20, 2.4, -0.4], [-19.5, 18, 2.8], [-22.5, 18.3, 2.9]]) car('auto', x === -22 ? 0x2f9e5b : 0xf2c230, x, z, t, x === -19 || x === 20 ? DRIVER : undefined);
car('bike', 0xd13b32, 24, 12.6, E, 0x3d8fd6); car('car', 0x3d8fd6, -38, 7.6, -E);

// ---- people ----
const man = (look: Look, x: number, z: number, turn: number, speed = 0): void => { const q = new Person(look, true); for (let i = 0; i < 40 + Math.floor(r() * 20); i++) q.motion.update(1 / 30, { speed, plain: speed > 0 }); add(q.mesh, x, z, turn); };
const SAREE: Look = { who: 'aunty', dress: { saree: 0x2f7f86, gold: 0xe6c26a, blouse: 0xb3482c, skin: 0x9a6442 } };
// The petition queue, which is always there.
([{ who: 'uncle' }, { who: 'aunty' }, { who: 'grandmother' }, DRIVER, SAREE, { who: 'student' }, { who: 'uncle' }] as Look[]).forEach((w, i) => man(w, 38.2, -18 - i * 1.15, 0.05));
man({ who: 'teaSeller' }, SX - 0.3, SZ - 0.95, 0); man({ who: 'uncle' }, SX - 1, SZ + 1.5, 2.9); man(DRIVER, SX + 1, SZ + 1.6, 3.4);
man({ who: 'shopkeeper' }, PX - 0.15, PZ - 0.85, 0); man({ who: 'grandmother' }, PX - 0.7, PZ + 1.2, 2.9); man({ who: 'uncle' }, PX + 0.6, PZ + 1.3, 3.5);
man({ who: 'constable' }, -3, -1.5, 0.25); man({ who: 'constable' }, -6.9, -38.8, 0.6);
man(DRIVER, -2.2, -37.6, 0.5); man(DRIVER, -73, lot(8) + 1.4, -1.9); man(DRIVER, -74, lot(8) + 0.5, 1);
man(SAREE, 1.9, -6.5, Math.PI, 1); man({ who: 'student' }, 2.8, -6.9, Math.PI, 1); man({ who: 'uncle' }, -11, -27, 2.6, 1);

// ---- the town around, plainly ----
const far = dice(9), off = (a: number, b: number): number => a + (b - a) * far(), town: Record<number, Box[]> = { 0xe3d2b2: [], 0xd6bfa6: [], 0xcfd4cf: [], 0xe2c9b4: [] };
for (let i = 0; i < 150; i++) { const x = off(-300, 300), z = off(-290, -125), w = off(8, 15); Object.values(town)[i % 4].push([x, x + w, -1, off(4, 11), z, z + 10]); }
for (const [t, list] of Object.entries(town)) many(h, Number(t), list, 'flrt');
for (let i = 0; i < 20; i++) o.oldTree(p, -190 + i * 20 + off(-4, 4), off(-118, -109), off(8, 12), off(3.4, 4.8), 8);

// ---- draw ----
const faded = (g: THREE.BufferGeometry): THREE.BufferGeometry => fade(g, 0.16, 0.95);
const paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall'), glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x4f6d7a });
let tris = 0;
for (const [pl, sh, cut] of [[old.plan, old.sheet, true], [p, sheet, false]] as const) for (const k of [pl.house, pl.yard]) {
  const signs = new THREE.MeshBasicMaterial({ vertexColors: true, map: sh.texture(), color: 0xe6dfd2 }), clean = (g: THREE.BufferGeometry | null): THREE.BufferGeometry | null => (g && cut && k === pl.yard ? without(g, CARS) : g);
  for (const [g, m] of [[faded(clean(k.body())!), paint], [clean(k.boards()), signs], [k.panes(), glass]] as const) if (g) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; if (cut) tris += g.attributes.position.count / 3; scene.add(q); }
}
scene.add(wear.mesh()!);

const VIEWS: Record<string, { eye: V; look: V; fov: number; size: number }> = {
  street: { eye: [-25, 7.5, 44], look: [0.5, 8, -45], fov: 47, size: 100 },
  gate: { eye: [-11.5, 2.5, 20], look: [1.5, 5.4, -18], fov: 52, size: 62 },
  porch: { eye: [3.9, 1.75, -32], look: [0.5, 1.9, -40], fov: 50, size: 26 },
  cars: { eye: [-80.5, 2.7, -13], look: [-70.6, 1, -26.5], fov: 50, size: 52 },
  wall: { eye: [-37, 5, -25.5], look: [-43, 5.4, -47], fov: 50, size: 32 },
};
const v = VIEWS[VIEW]; if (!v) throw new Error(`No view called ${VIEW}`);
scene.background = new THREE.Color(0xbfdcec); scene.fog = new THREE.Fog(0xcfdde2, 130, 420);
scene.add(new THREE.HemisphereLight(0xf4f8ff, 0xb8a68e, 1.7));
const sun = new THREE.DirectionalLight(0xffeccb, 2.7), at = new THREE.Vector3(v.look[0], 0, VIEW === 'street' ? -25 : v.look[2]);
sun.position.copy(at).add(new THREE.Vector3(0.75, 0.95, 0.85).multiplyScalar(120)); sun.target.position.copy(at); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -v.size, right: v.size, top: v.size, bottom: -v.size, near: 1, far: 330 }); scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(v.fov, W / H, 0.1, 900); cam.position.set(...v.eye); cam.lookAt(...v.look);
renderer.render(scene, cam);
console.log(`READY building ${tris}, officer car ${carTris}, marks ${wear.count}`);
