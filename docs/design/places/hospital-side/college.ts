// The Medical College from the main road, aged like the hospital (pictures only).
// ?view=street|gate|porch|tea|wall. Plot: x to the right from the road (north), z 0 at the wall, going back along -z.
// Gate D is at x -30. The front is today's college front (src/civic/schools.ts); behind it a closed square with a garden.
import * as THREE from 'three';
import { Terrain, setTerrain } from '../../../../src/map/terrain';
import { Kit, Sheet, text, type V as V3 } from '../../../../src/police/kit';
import { civicShapes, type CivicPlan } from '../../../../src/civic/plans';
import { bench, many, type Box } from '../../../../src/civic/hospitalParts';
import * as o from '../../../../src/civic/officeParts';
import { F, ST, bigDoor, campus, flowers, hall, lamp, lay, motorbikes, place, plant, porch, put, round, sign, strokes, win, wing, type Look as Paint, type Side } from '../../../../src/civic/schoolParts';
import { board, cityFlag, cross, SIDES } from '../../../../src/civic/parts';
import { Person, setPeopleDetail, type Look } from '../../../../src/people/figure';
import { buildVehicleMesh, setRider, type BodyId } from '../../../../src/vehicles/models';
import type { VehicleType } from '../../../../src/vehicles/params';
import { surface, usePbr } from '../../../../src/world/surfaces';
import { dice, fade, Wear, type Mark } from '../../../../src/civic/wear';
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

const scene = new THREE.Scene(), wear = new Wear(), r = dice(33), E = Math.PI / 2;
const between = (a: number, b: number): number => a + (b - a) * r();
const some = <T>(...list: T[]): T => list[Math.floor(r() * list.length)];
const drip = (): Mark => some('drip', 'drip2'), flip = (): { flip: boolean } => ({ flip: r() < 0.5 });

const lib = civicShapes({ id: 'library', group: 'office', name: 'Kurnool Medical College Library', x: 0, z: 0, a: 0, plot: [42, 30] });
const sheet = new Sheet(2048, 1024), kit = (): Kit => new Kit(sheet, true, 64, true);
const p: CivicPlan = { house: kit(), yard: kit(), solids: [], floors: [], jeeps: [], bikes: [], marks: [], people: [], foot: [0, -10], rise: 0, deep: -0.6 }, k = p.house, y = p.yard;
const c: Paint = { wall: 0xf4efe2, trim: 0xffffff, band: 0x9c3f3a, post: 0xffffff, rail: 0x9c3f3a, door: 0x6d2b2a };

// ---- the building: the front people know, and three more wings round a square ----
const M = 8, L = 24, FZ = -25, WZ = -30.6, V = 2.4, BACK = -72.6;
const top = hall(p, c, [-M, M, WZ - 7, FZ], 4, [0, 1, 4, 1], { size: [2.2, 1.5] });
const H3 = wing(p, c, { x: -L, z: WZ, t: 0 }, L - M, { floors: 3, deep: 7, wide: V, rooms: 2, back: 1, ends: [true, false], rail: 'bars' });
wing(p, c, { x: M, z: WZ, t: 0 }, L - M, { floors: 3, deep: 7, wide: V, rooms: 2, back: 1, ends: [false, true], rail: 'bars' });
wing(p, c, { x: -17.6, z: WZ - 7, t: 1 }, 35, { floors: 3, deep: 6.4, wide: V, rooms: 4, back: 2, ends: [false, false], rail: 'bars' });
wing(p, c, { x: 17.6, z: BACK, t: 3 }, 35, { floors: 3, deep: 6.4, wide: V, rooms: 4, back: 2, ends: [false, false], rail: 'bars' });
hall(p, c, [-L, L, BACK - 8.4, BACK], 3, [6, 1, 8, 1]);
const face: Side = { x: 0, z: FZ, t: 0 };
for (const u of [-7.6, -4.55, -1.52, 1.52, 4.55, 7.6]) put(k, face, u - 0.3, u + 0.3, F, top, 0, 0.32, c.trim);
for (const u of [-6.08, -3.04, 0, 3.04, 6.08]) for (const f of [1, 2, 3]) {
  put(k, face, u - 1.22, u + 1.22, F + f * ST + 0.8, F + f * ST + 2.9, 0, 0.09, 'pane');
  put(k, face, u - 0.04, u + 0.04, F + f * ST + 0.8, F + f * ST + 2.9, 0, 0.14, c.trim);
  put(k, face, u - 1.22, u + 1.22, F + f * ST - 0.1, F + f * ST + 0.8, 0, 0.12, c.band);
}
put(k, face, -3.4, 3.4, top + 1, top + 3.3, -0.75, -0.25, c.wall); put(k, face, -3.6, 3.6, top + 3.3, top + 3.48, -0.85, -0.15, c.trim);
cross(p, 0, top + 2.15, FZ - 0.25, 1.6, 'red');
/** The heartbeat beside the cross. */
for (const q of SIDES) {
  const u0 = q > 0 ? 1.1 : -3.1, shape = [[0, 0], [0.32, 0], [0.38, 0.22], [0.44, 0], [0.48, -0.25], [0.54, 1], [0.61, -0.55], [0.66, 0], [0.74, 0.3], [0.82, 0], [1, 0]];
  strokes(k, face, shape.slice(1).map((b, i) => [u0 + shape[i][0] * 2, top + 2 + shape[i][1] * 0.7, u0 + b[0] * 2, top + 2 + b[1] * 0.7] as const), -0.2, 0.09, 'red');
}
const at0 = porch(p, c, face, 0, 15.2, 0, 5.2, { cols: 6, round: 0.36, top: F + 2 * ST - 0.6, steps: 11 });
bigDoor(k, face, 0, F, 3.4, 2.9, 0, c);
for (const u of [-5.2, 5.2]) win(k, face, u, F + 1, 2.2, 1.7, c, false);
put(k, face, -7.7, 7.7, at0.top, at0.top + 1.7, 4.8, 5.26, c.band); put(k, face, -7.8, 7.8, at0.top + 1.7, at0.top + 1.86, 4.7, 5.36, c.trim);
sign(k, face, 0, at0.top + 0.88, 5.26, 13.4, 1.3, 0x7d2f2c, board('Kurnool Medical College', '#ffffff', '#7d2f2c'));
// A cloth banner that the students hung on the veranda.
k.sign(11, 1.25, [16, F + ST + 0.55, WZ + V + 0.16], [0, 0, 0.012], 0xf2c230, text('FRESHERS DAY - ANDARU RANDI!', '#8c1c2c', { back: '#f2c230', fill: 0.62, round: 0 }));
for (const u of [10.4, 21.6]) k.bar([u, F + ST + 1.1, WZ + V + 0.14], [u, F + ST + 2.2, WZ + V], 0.015, 0x3a3d42, 4);

// ---- age: level 2, a few things from level 3 ----
const sw = WZ + V;
for (const q of SIDES) {
  const a = q > 0 ? M : -L;
  for (let i = 0; i < 4; i++) {
    const m = a + 2 + i * 4;
    wear.put(drip(), m, H3 + 0.5, (WZ + V + 0.22), 4, 0.75, flip());
    if (i % 2) wear.put('flakes', m, H3 + 0.35, (WZ + V + 0.22) + 0.01, 1.5, 0.6);
    for (const f of [1, 2]) wear.put(drip(), m, F + f * ST - 0.24, sw + 0.105, 4, 0.4, flip());
    for (const f of [0, 1, 2]) wear.put(drip(), m, F + (f + 1) * ST - 0.9, WZ + 0.03, 4, 0.7, flip());
  }
  // The long plain side walls.
  const face2 = { face: q > 0 ? 'left' as const : 'right' as const }, sx = q * (L + 0.14);
  for (let z = WZ - 4; z > -80; z -= 8) {
    wear.put(drip(), sx, H3 - 0.75, z, 8, 1.6, { ...face2, ...flip() }).put('damp', sx, 0.5, z, 8, 1, { ...face2, ...flip() });
    for (const f of [1, 2]) wear.put(drip(), sx, F + f * ST + 0.72, z, 7, 0.6, { ...face2, ...flip() });
    if (r() < 0.5) wear.put(some('crack', 'crack2', 'flakes'), sx + q * 0.01, between(3, 8), z + between(-3, 3), 1.2, 2.2, face2);
  }
  wear.put('drip', q * 6.1, top + 0.5, FZ + 0.22, 3.6, 0.7, flip()).put('damp', q * 7.75, 1, FZ + 0.34, 0.5, 1.2);
}
wear.put('brick', -L - 0.15, 7.4, -41.6, 2.4, 1.6, { face: 'right' }).put('brick', 21.4, H3 + 0.42, (WZ + V + 0.22) + 0.02, 1.9, 0.6);
for (const u of [-6.08, -3.04, 0, 3.04, 6.08]) for (const f of [1, 2, 3]) { wear.put(drip(), u, F + f * ST + 0.45, FZ + 0.13, 2.3, 0.6, flip()); if (r() < 0.3) wear.put('flakes', u, F + f * ST + 0.3, FZ + 0.135, 1.4, 0.6); }
for (const u of [-7.6, -4.55, -1.52, 1.52, 4.55, 7.6]) wear.put(drip(), u, top - 1.1, FZ + 0.33, 0.56, 2.1, flip());
wear.put('drip', 0, top + 2.6, FZ - 0.24, 6.4, 1.1).put('drip2', -5, at0.top + 1.3, FZ + 5.28, 5, 0.6).put('rust', 5.9, at0.top + 1.1, FZ + 5.28, 1.1, 0.9);
// One pane is a board now, and a cooler hangs on one screw.
k.box(1.16, 2, 0.05, 0x9a7447, [-3.66, F + 2 * ST + 1.85, FZ + 0.17], [0, 0, 0.03], 0).box(1.2, 0.2, 0.05, 0x7d5c37, [-3.66, F + 2 * ST + 1.85, FZ + 0.21], [0, 0, 0.6], 0);
k.box(0.42, 0.62, 0.95, 0xcfc8b8, [-L - 0.35, 4.5, -45.9], [0.35, 0, 0], 0).box(0.42, 0.62, 0.95, 0xcfc8b8, [-L - 0.35, 7.9, -54.6], undefined, 0);
function wire(k: Kit, a: V3, b: V3, sag: number, thick = 0.017): void {
  let last = a;
  for (let i = 1; i <= 9; i++) { const t = i / 9, q: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; k.bar(last, q, thick, 0x1d1d20, 4); last = q; }
}
for (const z of [-44, -58]) wire(k, [-L - 0.18, H3 - 0.2, z], [-L - 0.18, 1.4, z - 1], 0);
wire(k, [-L - 0.2, 9.9, -32], [-L - 0.2, 9.7, -52], 0.7); wire(k, [-L - 0.2, 9.7, -52], [-L - 0.2, 9.9, -70], 0.6);

// ---- the front garden, the wall and gate D ----
const PATH = 0xcdbfa6, GRASS = 0x6fa04a, GX = -30;
campus(p, [220, 124], [GX, 8], { wall: c.wall, trim: c.trim, band: c.band });
for (const q of SIDES) y.box(1, 6, 1, c.wall, [GX + q * 4.7, 2.7, -0.3], undefined, 0).box(1.06, 1.1, 1.06, c.band, [GX + q * 4.7, 0.2, -0.3], undefined, 0).box(1.3, 0.2, 1.3, c.trim, [GX + q * 4.7, 5.8, -0.3], undefined, 0).add(new THREE.SphereGeometry(0.34, 14, 10), c.trim, [GX + q * 4.7, 6.2, -0.3]);
y.box(8.6, 1.25, 0.4, c.band, [GX, 5, -0.3], undefined, 0).box(8.8, 0.14, 0.6, c.trim, [GX, 5.7, -0.3], undefined, 0).sign(8.3, 1, [GX, 5, -0.09], [0, 0, 0], 0x7d2f2c, board('Kurnool Medical College', '#ffffff', '#7d2f2c'));
wear.put('drip2', GX, 5.35, -0.08, 8.4, 0.5).put('rust', GX + 3.4, 4.85, -0.075, 0.9, 0.8);
for (const q of SIDES) wear.put('damp', GX + q * 4.7, 0.9, 0.24, 1, 0.8).put('drip', GX + q * 4.7, 4.9, 0.21, 0.95, 1.5).put(q > 0 ? 'flakes' : 'bare', GX + q * 4.7, 2.6, 0.215, 0.7, 1.1);
lay(p, 9.5, 23.5, -11, -1.6, GRASS); lay(p, -24.5, -9.5, -11, -1.6, GRASS);
round(p, 0, -8, 5.2, PATH, 0.1); round(p, 0, -8, 4.2, GRASS, 0.15); round(p, 0, -8, 2.3, PATH, 0.2);
/** The stone doctor, as in the game's college today. */
function doctor(x: number, z: number): void {
  const m = 0xf6f5f0, b = 1.75;
  y.box(2.6, 1, 2.6, 0xb9b1a2, [x, 0, z], undefined, 0).box(1.7, 1.3, 1.7, 0xe7e2d6, [x, 1.1, z]).box(1.95, 0.14, 1.95, m, [x, b, z], undefined, 0);
  for (const s of SIDES) y.box(0.24, 0.9, 0.28, m, [x + s * 0.17, b + 0.5, z]).box(0.24, 0.12, 0.42, m, [x + s * 0.17, b + 0.13, z + 0.08], undefined, 0);
  y.drum(0.3, 1.25, m, [x, b + 1.25, z], 'y', 0.42, 12).ball([0.86, 0.5, 0.5], m, [x, b + 1.85, z], undefined, 10).ball([0.38, 0.46, 0.4], m, [x, b + 2.35, z], undefined, 12).ball([0.42, 0.26, 0.44], 0xe4e0d6, [x, b + 2.52, z - 0.03], undefined, 10);
  y.bar([x + 0.4, b + 1.82, z], [x + 0.5, b + 1.3, z + 0.12], 0.11, m, 8).bar([x + 0.5, b + 1.3, z + 0.12], [x + 0.16, b + 1.32, z + 0.44], 0.1, m, 8).box(0.36, 0.46, 0.1, 0xe4e0d6, [x + 0.12, b + 1.42, z + 0.48], [-0.2, 0, 0], 0);
  y.bar([x - 0.4, b + 1.82, z], [x - 0.72, b + 1.6, z + 0.3], 0.11, m, 8).bar([x - 0.72, b + 1.6, z + 0.3], [x - 0.78, b + 1.95, z + 0.66], 0.09, m, 8);
  y.add(new THREE.TorusGeometry(0.2, 0.028, 4, 12).scale(1, 1.4, 1), 0x8d949c, [x, b + 1.72, z + 0.25], [-0.15, 0, 0]);
  wear.put('damp', x, 0.9, z + 0.87, 1.7, 0.7).put('drip', x, 1.4, z + 0.87, 1.7, 0.5);
}
doctor(0, -8);
for (let i = 0; i < 14; i++) y.ball([0.8, 0.6, 0.8], i % 3 ? 0x4a8038 : 0xe0607a, [Math.sin((i / 14) * 6.283) * 3.5, 0.3, -8 + Math.cos((i / 14) * 6.283) * 3.5], undefined, 7);
flowers(p, -22, -11, -2.3, [0xe4573d, 0xf2c230, 0xe58aa8], 9);
for (const [x, z] of [[-22.6, -8.6]]) plant(p, x, z, 5.5);
for (const x of [-9.3, 9.3]) lamp(p, x, -11.4);
cityFlag(p, 21, -9, 9); motorbikes(p, 11, 22.5, -4.6, 9); bench(p, -17.5, -7.6); bench(p, -13.4, -9.8);
// The notice board where everybody looks for the marks.
y.box(3, 1.5, 0.12, 0x6d4a2c, [-20.6, 1.75, -13], undefined, 0).sign(3, 0.42, [-20.6, 2.75, -12.93], [0, 0, 0], c.band, board('Exam results', '#ffffff', '#9c3f3a')).box(3.1, 0.5, 0.1, c.band, [-20.6, 2.75, -13.0], undefined, 0); for (let i = 0; i < 8; i++) y.box(0.5, 0.56, 0.02, 0xf7f5ec, [-21.65 + (i % 4) * 0.7, 2.08 - Math.floor(i / 4) * 0.66, -12.93], [0, 0, (i % 3 - 1) * 0.05], 0);
for (const x of [-22, -19.2]) y.bar([x, 0, -13], [x, 2.6, -13], 0.05, 0x6b5a48, 6);

// ---- the ground, the roads, the college office and the labs behind ----
const flat = (x0: number, x1: number, z0: number, z1: number, at: number, colour: number, kind: 'road' | 'ground' | 'wall'): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), surface(new THREE.MeshLambertMaterial({ color: colour }), kind));
  m.position.set((x0 + x1) / 2, at, (z0 + z1) / 2); m.receiveShadow = true; scene.add(m);
};
flat(-420, 420, -420, 200, -0.08, 0xa99672, 'ground'); flat(-109.6, 109.6, -123.6, -0.5, -0.04, 0xb9a888, 'ground');
flat(-420, 420, 6.5, 12.8, 0, 0x66615f, 'road'); flat(-420, 420, 15.2, 21.5, 0, 0x66615f, 'road'); flat(-420, 420, 12.8, 15.2, -0.01, 0x8b8577, 'road');
flat(GX - 3.5, GX + 3.5, -123, 6.6, 0.004, 0x716b66, 'road'); flat(29.5, 34.5, -123, -14, 0.004, 0x716b66, 'road'); flat(GX, 30, -18.6, -13.2, 0.006, 0x77716a, 'road');
for (let x = -140; x < 140; x += 6) { y.box(0.5, 0.5, 0.34, Math.round((x + 140) / 6) % 2 ? 0xf2c230 : 0x2a2b2f, [x, 0.22, 14], undefined, 0); if (Math.abs(x - GX) > 9) y.box(5.4, 0.26, 0.22, 0xcfc9bb, [x + 3, 0.12, 14], undefined, 0); }
// The office: one tiled house, its narrow end to the road.
o.mass(p, 49, 71, -64, -16, 7.6, o.REDS, { edge: 0 }); o.tiles(k, 48, 72, -65, -15, 7.75, 3.6, 10);
for (const f of [1.3, 4.9]) { o.windows(p, 50, 70, 5, -16, f, 1.7, 2, c.trim); o.windows(p, -63, -17, 9, 49, f, 1.7, 2, c.trim, { turn: -1 }); }
o.nameSign(k, 'College Office', 7.5, 0.85, [60, 4.05, -15.8], o.REDS); wear.put('drip', 60, 6.8, -15.96, 21, 1.3).put('damp', 60, 0.5, -15.9, 21, 1).put('crack2', 56, 5, -15.95, 1.4, 2.6);
hall(p, c, [-96, -50, -112, -96], 3, [9, 2, 0, 2]);
for (const [x, z, a, b] of [[-41, -7, 9, 3.8], [-54, -12, 10, 4.2], [-43, -30, 9, 3.6], [-40, -58, 10, 4], [-58, -70, 11, 4.4], [-72, -8, 9.5, 4], [-96, -20, 10, 4.2], [-104, -50, 11, 4.4], [40, -6, 9, 3.6], [41, -40, 10, 4], [84, -12, 10, 4.2], [92, -40, 11, 4.4], [78, -7, 8, 3.2]]) o.oldTree(p, x, z, a, b);
for (let x = -109; x < 109; x += 3.4) {
  const m = x + 1.7; if (Math.abs(m - GX) < 7) continue;
  wear.put('damp', m, 0.4, -0.2, 3.4, 0.75, flip());
  if (r() < 0.3) wear.put(some('bare', 'flakes', 'flakes'), m + between(-0.7, 0.7), 0.5, -0.2 + 0.005, between(0.8, 1.6), 0.62);
}
for (const [q, x] of [['posters', -4], ['posters', 5.5], ['notice', -52], ['posters', 30]] as const) wear.put(q, x, 0.55, -0.2 + 0.01, 2.3, 0.9);
const weed = (x: number, at: number, z: number, s: number): void => { for (let i = 0; i < 4; i++) y.add(new THREE.ConeGeometry(0.09 * s, 0.75 * s, 4).translate(0, 0.35 * s, 0).rotateZ((i - 1.5) * 0.38).rotateY(i * 1.9), i % 2 ? 0x6f8a3a : 0x59782f, [x + (i - 1.5) * 0.09, at, z]); };
for (let i = 0; i < 46; i++) { const x = between(-106, 106); if (Math.abs(x - GX) > 7) weed(x, 0, r() < 0.6 ? between(0.1, 0.35) : between(-1.5, -0.9), between(0.4, 1)); }
for (const [x, at, z] of [[-20, H3 + 0.95, sw], [13, H3 + 0.95, sw], [6.8, top + 0.95, FZ]]) weed(x, at, z, 1);
for (let i = 0; i < 24; i++) wear.put('litter', between(-95, 95), 0.03, between(0.6, 5.6), between(1.6, 3.2), between(1, 2), { face: 'up', turn: r() * 6 });
wear.put('hole', -17, 0.03, 9.6, 1.6, 1.1, { face: 'up' }).put('hole', -44, 0.03, 18, 1.3, 0.9, { face: 'up' });
for (let i = 0; i < 8; i++) wear.put('oil', between(-26, 24), 0.03, between(-18, -14), 1.3, 1, { face: 'up', turn: r() * 6 });

// ---- poles, tea and fruit beside the gate, and the anatomy skeleton that the students took out for tea ----
const poles = [-132, -98, -66, -38.5, 2, 36, 70, 106];
poles.forEach((x, i) => { y.bar([x, 0, 5.6], [x, 8.4, 5.6], 0.13, 0x9c978c, 8).box(0.1, 0.12, 2, 0x6d6a64, [x, 7.9, 5.6], undefined, 0); if (i) for (let j = 0; j < 6; j++) wire(y, [poles[i - 1], 7.95 - (j > 3 ? (j - 3) * 0.28 : 0), 4.8 + (j % 4) * 0.55], [x, 7.95 - (j > 3 ? (j - 3) * 0.28 : 0), 4.8 + (j % 4) * 0.55], j < 2 ? 0.35 : between(0.5, 1.4)); });
wire(y, [2, 7.5, 5.6], [8.1, 11.5, WZ + V], 1.6, 0.024); wire(y, [-38.5, 7.5, 5.6], [-L - 0.1, 9.9, -32], 1.9, 0.024);
for (let i = 0; i < 4; i++) y.ring(0.34 + i * 0.05, 0.022, 0x1d1d20, [-38.3 + i * 0.03, 6.7 - i * 0.04, 5.7], 14);
function roofed(x: number, z: number, w: number, a: number, b: number): void {
  for (const s of SIDES) y.bar([x + s * (w / 2), 0, z + 0.45], [x + s * (w / 2), 2.3, z + 0.45], 0.035, 0x5c4436, 6).bar([x + s * (w / 2), 0, z - 1.5], [x + s * (w / 2), 2.65, z - 1.5], 0.035, 0x5c4436, 6);
  for (let i = 0; i < 8; i++) y.box((w + 0.7) / 8, 0.05, 2.9, i % 2 ? a : b, [x - (w + 0.7) / 2 + ((i + 0.5) * (w + 0.7)) / 8, 2.5, z - 0.35], [0.14, 0, 0], 0);
}
const SX = -20.5, SZ = 2.4;
roofed(SX, SZ, 3.2, 0xb3202a, 0xf2efe4);
y.box(3.2, 0.95, 0.95, 0x5c7f9a, [SX, 0.5, SZ], undefined, 0).box(3.36, 0.08, 1.1, 0xc9ced4, [SX, 1, SZ], undefined, 0).sign(3.2, 0.5, [SX, 2.02, SZ + 0.5], [0, 0, 0], 0xb3202a, board('Doctor Chai', '#ffe9a8', '#b3202a'));
y.drum(0.2, 0.3, 0xc8ccd2, [SX - 1.1, 1.3, SZ], 'y', 0.24, 14).ball([0.1, 0.1, 0.1], 0x2a2b2f, [SX - 1.1, 1.5, SZ], undefined, 7).bar([SX - 0.9, 1.27, SZ + 0.05], [SX - 0.68, 1.44, SZ + 0.1], 0.035, 0xc8ccd2, 6);
for (let i = 0; i < 4; i++) y.drum(0.1, 0.26, [0xd9a441, 0xc2773a, 0xe3c27a, 0xb5582f][i], [SX + 0.35 + i * 0.28, 1.17, SZ - 0.2], 'y', undefined, 10).drum(0.1, 0.05, 0xb3202a, [SX + 0.35 + i * 0.28, 1.32, SZ - 0.2], 'y', undefined, 10);
// A fruit cart on the other side of the gate.
const CX = -41.5, CZ = 2.6;
y.box(2.3, 0.12, 1.2, 0x3d8fa8, [CX, 0.85, CZ], undefined, 0); for (const a of SIDES) for (const b of SIDES) y.wheel(CX + a * 0.8, 0.32, CZ + b * 0.52, 0.32, 0.06, { rim: 0xb9bfc4, spokes: 6, hub: 0x6b5a48 });
for (let i = 0; i < 27; i++) y.ball([0.17, 0.17, 0.17], [0xf08a24, 0xd1342f, 0xf2c230][Math.floor(i / 9)], [CX - 0.9 + (i % 9) * 0.06 + Math.floor(i / 9) * 0.66, 0.98 + (i % 3) * 0.06, CZ - 0.35 + Math.floor((i % 9) / 3) * 0.3], undefined, 8);
for (const a of SIDES) y.bar([CX + a * 1.05, 0.9, CZ - 0.5], [CX + a * 1.05, 2.3, CZ - 0.5], 0.025, 0x5c4436, 5); y.box(2.7, 0.04, 1.7, 0xf2b632, [CX, 2.3, CZ - 0.1], [0.1, 0, 0], 0);
/** Sitting, looking to +z, with a glass of tea. */
function bones(x: number, z: number): void {
  const b = 0xece5cf, d = 0x24201c, s0 = 0.5;
  y.ball([0.23, 0.25, 0.26], b, [x, s0 + 0.93, z + 0.03], undefined, 16).box(0.14, 0.08, 0.13, b, [x, s0 + 0.79, z + 0.08]);
  for (const s of SIDES) y.ball([0.07, 0.075, 0.05], d, [x + s * 0.052, s0 + 0.93, z + 0.145], undefined, 10);
  y.box(0.025, 0.04, 0.02, d, [x, s0 + 0.87, z + 0.152], undefined, 0).box(0.1, 0.012, 0.012, d, [x, s0 + 0.8, z + 0.147], undefined, 0);
  for (let i = -2; i <= 2; i++) y.box(0.006, 0.035, 0.012, d, [x + i * 0.02, s0 + 0.8, z + 0.147], undefined, 0);
  y.bar([x, s0 + 0.05, z - 0.03], [x, s0 + 0.8, z], 0.026, b, 7).bar([x - 0.19, s0 + 0.67, z], [x + 0.19, s0 + 0.67, z], 0.02, b, 6);
  for (let i = 0; i < 5; i++) y.add(new THREE.TorusGeometry(0.135 - Math.abs(i - 1.6) * 0.012, 0.011, 5, 16).scale(1, 0.72, 1).rotateX(Math.PI / 2 + 0.16), b, [x, s0 + 0.33 + i * 0.07, z + 0.02]);
  y.ball([0.3, 0.13, 0.16], b, [x, s0 + 0.08, z], undefined, 10);
  for (const s of SIDES) {
    y.bar([x + s * 0.1, s0 + 0.06, z + 0.03], [x + s * 0.13, s0 + 0.05, z + 0.45], 0.024, b, 6).ball([0.08, 0.08, 0.08], b, [x + s * 0.13, s0 + 0.05, z + 0.46], undefined, 8).bar([x + s * 0.13, s0 + 0.03, z + 0.46], [x + s * 0.13, 0.06, z + 0.42], 0.02, b, 6).box(0.07, 0.04, 0.22, b, [x + s * 0.13, 0.03, z + 0.5]);
  }
  y.bar([x + 0.19, s0 + 0.66, z], [x + 0.27, s0 + 0.36, z + 0.05], 0.018, b, 6).bar([x + 0.27, s0 + 0.36, z + 0.05], [x + 0.17, s0 + 0.52, z + 0.28], 0.016, b, 6).drum(0.035, 0.1, 0xb5652a, [x + 0.16, s0 + 0.57, z + 0.3], 'y', 0.042, 10).ball([0.06, 0.07, 0.05], b, [x + 0.19, s0 + 0.55, z + 0.28], undefined, 7);
  y.bar([x - 0.19, s0 + 0.66, z], [x - 0.27, s0 + 0.36, z + 0.04], 0.018, b, 6).bar([x - 0.27, s0 + 0.36, z + 0.04], [x - 0.14, s0 + 0.12, z + 0.3], 0.016, b, 6);
  // Its student card.
  y.bar([x - 0.06, s0 + 0.68, z + 0.06], [x, s0 + 0.44, z + 0.17], 0.006, 0x1f4694, 4).bar([x + 0.06, s0 + 0.68, z + 0.06], [x, s0 + 0.44, z + 0.17], 0.006, 0x1f4694, 4).box(0.1, 0.13, 0.01, 0xffffff, [x, s0 + 0.38, z + 0.175], undefined, 0);
}
const BX = -16.6, BZ = 2.9;
bench(p, BX, BZ, 0, 0x8a5a36, 2.1); bones(BX - 0.45, BZ);
const slateSheet = new Sheet(1024, 512), slate = new Kit(slateSheet, true, 400, true);
slate.sign(1.44, 0.66, [0, 0, 0.03], [0, 0, 0], 0x2b3a33, text('BEST STUDENT 1987', '#f4efe2', { back: '#2b3a33', fill: 0.6, round: 0 }));
const board2 = new THREE.Group(); board2.add(new THREE.Mesh(slate.boards()!, new THREE.MeshBasicMaterial({ vertexColors: true, map: slateSheet.texture(), color: 0xcfcfcf })), new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.74, 0.05), new THREE.MeshLambertMaterial({ color: 0x8a5a36 })));
board2.position.set(BX + 0.5, 0.39, BZ + 0.38); board2.rotation.x = -0.18; scene.add(board2);

// ---- vehicles and people ----
const add = <O extends THREE.Object3D>(q: O, x: number, z: number, turn: number): O => { q.position.set(x, 0, z); q.rotation.y = turn; q.traverse((m) => { m.castShadow = true; }); scene.add(q); return q; };
const car = (type: VehicleType, tint: number, x: number, z: number, turn: number, who?: Look | number, model?: BodyId): THREE.Object3D => { const m = buildVehicleMesh(type, tint, false, model); if (who !== undefined) setRider(m, who); return add(m, x, z, turn); };
const bus = car('bus', 0xf2c230, -45, -15.5, E), size = new THREE.Box3().setFromObject(bus), bs = new Sheet(1024, 256), bk = new Kit(bs, true, 120, true);
bk.signs(5.2, 0.5, (size.max.z - size.min.z) / 2 + 0.02, 1.15, -0.6, 0x7d2f2c, text('KURNOOL MEDICAL COLLEGE', '#ffffff', { back: '#7d2f2c', round: 0, fill: 0.72 }));
bus.add(new THREE.Mesh(bk.boards()!, new THREE.MeshBasicMaterial({ vertexColors: true, map: bs.texture() })));
const DRIVER: Look = { who: 'driver' }, DOCTOR: Look = { who: 'doctor' }, STUDENT: Look = { who: 'student' };
for (const [x, z, t, d] of [[-9.5, 3.2, 0.5, 1], [-6.6, 3.3, 0.45, 0], [-46.5, 3.2, -0.4, 1], [-50, 3.3, -0.35, 0]]) car('auto', x === -6.6 ? 0x2f9e5b : 0xf2c230, x, z, t, d ? DRIVER : undefined);
car('car', 0xe8e4da, 18, 8.4, -E); car('bike', 0xd13b32, -4, 17.2, E, 0x3d8fd6); car('car', 0x3d8fd6, -66, 18.4, E); car('car', 0xe4573d, 26, -15.2, E); car('ambulance', 0xffffff, 58, 9.4, -E);
const pose = (q: Person): void => { for (let i = 0; i < 40 + Math.floor(r() * 20); i++) q.motion.update(1 / 30, { speed: 0, plain: false }); };
const man = (look: Look, x: number, z: number, turn: number, speed = 0): void => { const q = new Person(look, true); if (speed) for (let i = 0; i < 40 + Math.floor(r() * 20); i++) q.motion.update(1 / 30, { speed, plain: true }); else pose(q); add(q.mesh, x, z, turn); };
man({ who: 'teaSeller' }, SX - 0.3, SZ - 0.95, 0); man(STUDENT, SX - 0.9, SZ + 1.4, 2.6); man(DOCTOR, SX + 0.7, SZ + 1.5, 3.6);
man(DOCTOR, BX - 1.9, BZ + 0.5, 1.1); man(STUDENT, BX + 1.75, BZ + 0.5, -1.5);
man({ who: 'shopkeeper' }, CX, CZ - 1.1, 0); man({ who: 'aunty' }, CX + 0.4, CZ + 1.3, 3.1); man({ who: 'constable' }, GX + 3.3, -1.6, 0.3);
([[-20.9, -11.6, 3.1], [-19.9, -11.7, 3.3], [-21.9, -11.5, 2.9]] as const).forEach(([x, z, t], i) => man(i === 1 ? DOCTOR : STUDENT, x, z, t));
man(DOCTOR, -2.4, -14.6, 0.9, 1); man(STUDENT, -3.4, -14.4, 0.9, 1); man(DOCTOR, 4.6, -18.6, 3); man(STUDENT, 5.6, -18.2, -2.2); man(STUDENT, GX + 1, -7, Math.PI, 1); man(STUDENT, GX + 1.9, -7.4, Math.PI, 1); man(DOCTOR, GX - 1.4, -4, 0, 1);
for (const [x, f] of [[-20, 1], [-12.4, 2], [11, 2]]) { const q = new Person(x === 11 ? DOCTOR : STUDENT, true); pose(q); add(q.mesh, x, WZ + V - 0.75, 0).position.y = F + f * ST; }

// ---- the town around, plainly ----
const far = dice(9), off = (a: number, b: number): number => a + (b - a) * far(), town: Record<number, Box[]> = { 0xe3d2b2: [], 0xd6bfa6: [], 0xcfd4cf: [], 0xe2c9b4: [] };
for (let i = 0; i < 150; i++) { const x = off(-300, 300), z = off(-320, -150), w = off(8, 15); Object.values(town)[i % 4].push([x, x + w, -1, off(4, 11), z, z + 10]); }
for (const [t, list] of Object.entries(town)) many(k, Number(t), list, 'flrt');
for (let i = 0; i < 20; i++) o.oldTree(p, -190 + i * 20 + off(-4, 4), off(-140, -128), off(8, 12), off(3.4, 4.8), 8);

// ---- draw ----
const faded = (g: THREE.BufferGeometry): THREE.BufferGeometry => fade(g, 0.16, 0.95);
const paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall'), glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x4f6d7a });
const libAt = new THREE.Group(); libAt.position.set(-79, 0, -40); libAt.rotation.y = 0.56; scene.add(libAt);
for (const [pl, sh, to] of [[lib.plan, lib.sheet, libAt], [p, sheet, scene]] as const) for (const q of [pl.house, pl.yard]) {
  const signs = new THREE.MeshBasicMaterial({ vertexColors: true, map: sh.texture(), color: 0xe6dfd2 });
  for (const [g, m] of [[faded(q.body()), paint], [q.boards(), signs], [q.panes(), glass]] as const) if (g) { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; to.add(mesh); }
}
scene.add(wear.mesh()!);

const VIEWS: Record<string, { eye: V3; look: V3; fov: number; size: number }> = {
  street: { eye: [-35, 7.5, 40], look: [-4.5, 7, -25], fov: 50, size: 90 },
  gate: { eye: [-38, 2.5, 18.5], look: [-22, 5.6, -16], fov: 54, size: 62 },
  porch: { eye: [-9.5, 2.3, 1.6], look: [2.6, 5.5, -22], fov: 58, size: 40 },
  tea: { eye: [-16.3, 1.6, 7.6], look: [-17.5, 1.3, 2], fov: 50, size: 26 },
  wall: { eye: [-40, 4, -25], look: [-23, 5.5, -41], fov: 54, size: 40 },
};
const v = VIEWS[VIEW]; if (!v) throw new Error(`No view called ${VIEW}`);
scene.background = new THREE.Color(0xbfdcec); scene.fog = new THREE.Fog(0xcfdde2, 130, 420);
scene.add(new THREE.HemisphereLight(0xf4f8ff, 0xb8a68e, 1.7));
const sun = new THREE.DirectionalLight(0xffeccb, 2.7), at = new THREE.Vector3(v.look[0], 0, VIEW === 'street' ? -25 : v.look[2]);
sun.position.copy(at).add(new THREE.Vector3(-0.75, 0.95, 0.85).multiplyScalar(120)); sun.target.position.copy(at); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.normalBias = 0.06;
Object.assign(sun.shadow.camera, { left: -v.size, right: v.size, top: v.size, bottom: -v.size, near: 1, far: 330 }); scene.add(sun, sun.target);
const cam = new THREE.PerspectiveCamera(v.fov, W / H, 0.1, 900); cam.position.set(...v.eye); cam.lookAt(...v.look);
renderer.render(scene, cam);
console.log(`READY marks ${wear.count}`);
