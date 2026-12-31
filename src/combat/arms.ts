// The 14 weapons in the smooth style of the people and vehicles (A.15c): in the hand, lying around and in the air.
// One mesh each. The hand is at the origin, +z is where the weapon points, y up.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, PART_NEON, Sheet, text, type Tint, type V } from '../police/kit';
import { solid } from '../world/surfaces';
import { hdrUniform } from '../world/hdr';
import { WEAPONS, type WeaponId } from './weapons';

export type ArmId = Exclude<WeaponId, 'fists'>;
/** What the rocket launcher fires is a shape of its own. */
export type ShapeId = ArmId | 'missile';
const sheet = new Sheet(1024, 512);
const WOOD = 0xc98d4f, STEEL = 0x8f98a5, GUN = 0x343a46, BLACK = 0x1d1e24, GOLD = 0xf0b32e, RED = 0xd8322a, CREAM = 0xf5e6c2, ROPE = 0xd9b67c, GREEN = 0x3f9a3c;
const UP: V = [-Math.PI / 2, 0, 0];

/** Turned on a lathe along z: [how thick, how far along], from back to front. */
function turned(k: Kit, pts: readonly (readonly [number, number])[], tint: Tint, o: { seg?: number; at?: V; turn?: V; sharp?: number } = {}): void {
  // The lathe's faces look outward when the points go forward.
  const way = pts[pts.length - 1][1] < pts[0][1] ? [...pts].reverse() : pts, g = new THREE.LatheGeometry(way.map(([r, z]) => new THREE.Vector2(r, z)), o.seg ?? 10).rotateX(Math.PI / 2);
  g.deleteAttribute('normal');
  k.add(toCreasedNormals(g, o.sharp ?? 0.7), tint, o.at, o.turn);
}
/** A flat outline (z, y) with cut edges, `wide` across x. */
function cut(k: Kit, pts: readonly (readonly [number, number])[], wide: number, tint: Tint, o: { bevel?: number; at?: V; turn?: V; round?: boolean } = {}): void {
  const b = o.bevel ?? 0.008, s = new THREE.Shape();
  if (o.round) s.setFromPoints(new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(z, y, 0)), true).getPoints(18).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y)));
  else s.setFromPoints(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0001, wide - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, b - wide / 2).rotateY(-Math.PI / 2);
  g.deleteAttribute('normal');
  k.add(toCreasedNormals(g, 0.75), tint, o.at, o.turn);
}
/** A round cord through points. */
function cord(k: Kit, pts: readonly V[], r: number, tint: Tint, steps = 8, seg = 5, closed = false): void {
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), steps, r, seg, closed), tint);
}
/** A spot of colour on something round standing up at z 0.05: `a` round it (0 looks forward), `skin` how thick it is there. */
function dab(k: Kit, skin: (y: number, a: number) => number, a: number, y: number, wide: number, high: number, tint: Tint): void {
  const g = new THREE.CircleGeometry(0.5, 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const h = y + p.getY(i) * high, b = a + (p.getX(i) * wide) / skin(y, a), r = skin(h, b) + 0.0025; p.setXYZ(i, Math.sin(b) * r, h, 0.05 + Math.cos(b) * r); }
  g.computeVertexNormals();
  k.add(g, tint);
}
const word = (s: string, ink: string, fill = 0.9): ReturnType<typeof text> => text(s, ink, { fill });

/** The festival rocket: in the launcher's mouth, and on its way. */
function warhead(k: Kit, at: V): void {
  turned(k, [[0.05, 0.56], [0.052, 0.66], [0.088, 0.7], [0.09, 0.8]], RED, { seg: 11, at });
  turned(k, [[0.09, 0.8], [0.09, 0.835]], 0xffffff, { seg: 11, at });
  turned(k, [[0.09, 0.835], [0.075, 0.9], [0.045, 0.96], [0.012, 0.995], [0, 0.998]], 0xffc62e, { seg: 11, at, sharp: 1 });
}

const MAKE: Record<ShapeId, (k: Kit) => void> = {
  // A street cricket bat: taped where it cracked, with a loud sticker.
  bat(k) {
    turned(k, [[0, -0.155], [0.03, -0.15], [0.032, -0.135], [0.024, -0.125], [0.024, 0.2], [0.02, 0.22]], 0x1f9aa8, { seg: 8 });
    for (const z of [-0.09, -0.02, 0.05, 0.12]) turned(k, [[0.024, z - 0.012], [0.028, z], [0.024, z + 0.012]], 0xf6f1e4, { seg: 8 });
    // The blade lies on its side here: its outline is (z, x), turned so the flat faces look up and down.
    cut(k, [[0.17, -0.022], [0.17, 0.022], [0.25, 0.072], [0.78, 0.078], [0.83, 0.05], [0.83, -0.05], [0.78, -0.078], [0.25, -0.072]], 0.052, 0xe2b878, { bevel: 0.013, turn: [0, 0, Math.PI / 2] });
    k.add(new THREE.ConeGeometry(0.05, 0.44, 4).rotateX(Math.PI / 2).scale(1, 0.55, 1), 0xd2a263, [0, -0.024, 0.52]);
    for (const [z, t] of [[0.68, 0xd8322a], [0.725, 0xd8322a]] as const) k.box(0.164, 0.06, 0.03, t, [0, 0, z], [0, 0.1, 0], 0);
    k.sign(0.32, 0.105, [0, 0.0265, 0.45], [-Math.PI / 2, -Math.PI / 2, 0], 0xe4402f, (g, w, h) => { g.fillStyle = '#ffd23a'; g.fillRect(0, h * 0.84, w, h * 0.16); text('SIXER', '#ffffff', { fill: 0.78 })(g, w, h * 0.9); });
    turned(k, [[0.027, -0.128], [0.0335, -0.121], [0.027, -0.114]], 'cyan', { seg: 8 });
  },
  // Bamboo with knots, a red grip and a brass end.
  lathi(k) {
    const p: [number, number][] = [[0, -0.36], [0.026, -0.355]];
    for (const z of [0.22, 0.48, 0.74, 0.93]) p.push([0.0245, z - 0.022], [0.031, z], [0.0245, z + 0.022]);
    p.push([0.024, 1.1], [0, 1.105]);
    turned(k, p, 0xe0ac5a, { seg: 7, sharp: 1.2 });
    turned(k, [[0.026, -0.09], [0.034, -0.085], [0.034, 0.12], [0.026, 0.125]], 0xb3282a, { seg: 8 });
    for (const z of [-0.05, 0.0175, 0.085]) turned(k, [[0.034, z - 0.01], [0.037, z], [0.034, z + 0.01]], GOLD, { seg: 8 });
    turned(k, [[0.026, 1.0], [0.036, 1.005], [0.038, 1.1], [0.024, 1.13], [0, 1.135]], GOLD, { seg: 8 });
    turned(k, [[0.026, -0.39], [0.036, -0.385], [0.036, -0.31], [0.026, -0.305]], GOLD, { seg: 8 });
    turned(k, [[0.03, 0.965], [0.0365, 0.98], [0.03, 0.995]], 'orange', { seg: 8 });
    cord(k, [[0, -0.03, -0.33], [0.03, -0.1, -0.36], [0, -0.17, -0.38], [-0.03, -0.1, -0.36]], 0.008, 0xb3282a, 8, 3, true);
  },
  // The film hero's pistol.
  pistol(k) {
    cut(k, [[-0.085, 0.05], [-0.085, 0.115], [-0.06, 0.13], [0.24, 0.13], [0.262, 0.112], [0.262, 0.05]], 0.062, GOLD, { bevel: 0.01 });
    cut(k, [[-0.07, 0.055], [0.235, 0.055], [0.235, 0.028], [0.05, 0.02], [0.028, -0.115], [-0.062, -0.115], [-0.045, 0]], 0.052, GUN, { bevel: 0.009 });
    cut(k, [[-0.034, 0.012], [0.024, 0.012], [0.008, -0.09], [-0.046, -0.09]], 0.062, 0xb5532c, { bevel: 0.008 });
    cord(k, [[0, 0.02, 0.125], [0, -0.035, 0.115], [0, -0.045, 0.07], [0, -0.03, 0.045]], 0.008, GUN, 6, 4);
    k.box(0.012, 0.045, 0.014, BLACK, [0, 0.0, 0.075], [0.3, 0, 0], 0);
    turned(k, [[0.014, 0.276], [0.028, 0.27], [0.028, 0.255]], GUN, { seg: 8, at: [0, 0.092, 0] });
    k.add(new THREE.CircleGeometry(0.0155, 8), BLACK, [0, 0.092, 0.2765]);
    k.box(0.014, 0.022, 0.02, 'orange', [0, 0.138, 0.235], undefined, 0).box(0.04, 0.02, 0.02, GUN, [0, 0.138, -0.06], undefined, 0);
    for (const z of [-0.055, -0.03, -0.005]) k.box(0.067, 0.05, 0.009, 0xb67d18, [0, 0.092, z], [-0.25, 0, 0], 0);
    k.signs(0.165, 0.046, 0.0275, 0.095, 0.1, 0xf0b32e, word('DISHYUM', '#7a2410', 0.95));
    for (const s of [1, -1]) k.box(0.004, 0.008, 0.2, 'cyan', [s * 0.028, 0.045, 0.13], undefined, 0);
  },
  // Two short barrels, a fat wooden stock and cloth tied round it.
  shotgun(k) {
    for (const s of [1, -1]) {
      turned(k, [[0.024, 0.78], [0.034, 0.775], [0.034, 0.74], [0.029, 0.735], [0.029, 0.1]], 0x4a5262, { seg: 9, at: [s * 0.03, 0.055, 0] });
      k.add(new THREE.CircleGeometry(0.0245, 9), 0x121318, [s * 0.03, 0.055, 0.777]);
    }
    cut(k, [[0.15, 0.09], [0.15, 0.005], [0.02, -0.005], [-0.04, -0.035], [-0.09, 0.02], [-0.07, 0.09]], 0.095, STEEL, { bevel: 0.014 });
    cut(k, [[-0.05, 0.075], [-0.03, -0.02], [-0.09, -0.075], [-0.34, -0.12], [-0.37, -0.1], [-0.36, 0.045], [-0.33, 0.058], [-0.14, 0.05]], 0.07, 0xa85f2e, { bevel: 0.017 });
    cut(k, [[0.24, 0.045], [0.26, -0.005], [0.52, 0.005], [0.55, 0.045]], 0.088, 0xa85f2e, { bevel: 0.014 });
    k.box(0.076, 0.18, 0.03, BLACK, [0, -0.03, -0.372], undefined, 0.01);
    for (const z of [0.2, 0.62]) k.box(0.132, 0.075, 0.03, GOLD, [0, 0.055, z], undefined, 0.012);
    cord(k, [[0, 0, 0.1], [0, -0.058, 0.09], [0, -0.062, 0.03], [0, -0.03, 0]], 0.008, GUN, 6, 4);
    for (const s of [1, -1]) k.box(0.01, 0.045, 0.018, GUN, [s * 0.02, 0.105, -0.055], [-0.6, 0, 0], 0);
    k.ball([0.018, 0.018, 0.018], 'orange', [0, 0.09, 0.755], undefined, 6);
    // A red cloth on the stock, its ends flying.
    k.box(0.084, 0.145, 0.05, RED, [0, -0.018, -0.21], [0.08, 0, 0], 0.018);
    cut(k, [[0, 0], [-0.05, -0.12], [-0.02, -0.11], [0.02, -0.13], [0.035, -0.01]], 0.012, RED, { bevel: 0.003, at: [0.044, -0.04, -0.2], turn: [0, 0, 0.35] });
    k.signs(0.17, 0.05, 0.0485, 0.045, 0.04, STEEL, word('TAPPUKO', '#20242c', 0.95));
  },
  // Olive body, wooden grips, a banana magazine with a light in it.
  rifle(k) {
    cut(k, [[-0.13, 0.1], [0.3, 0.1], [0.32, 0.08], [0.32, 0.02], [0.05, 0], [-0.13, 0.015]], 0.07, 0x55703a, { bevel: 0.012 });
    cut(k, [[0.02, 0.02], [0.0, -0.13], [-0.06, -0.12], [-0.05, 0.02]], 0.05, 0xa85f2e, { bevel: 0.012 });
    cut(k, [[0.14, 0.02], [0.23, 0.02], [0.26, -0.1], [0.315, -0.19], [0.235, -0.225], [0.17, -0.12]], 0.048, GUN, { bevel: 0.01 });
    for (const s of [1, -1]) cut(k, [[0.2, -0.02], [0.215, -0.02], [0.232, -0.105], [0.272, -0.185], [0.258, -0.192], [0.216, -0.108]], 0.004, 'orange', { bevel: 0, at: [s * 0.0245, 0, 0] });
    cut(k, [[-0.12, 0.085], [-0.12, 0.025], [-0.3, -0.05], [-0.36, -0.05], [-0.37, 0.07], [-0.34, 0.085]], 0.052, 0xa85f2e, { bevel: 0.013 });
    k.box(0.056, 0.14, 0.024, BLACK, [0, 0.012, -0.372], undefined, 0.008);
    cut(k, [[0.32, 0.09], [0.32, 0.015], [0.54, 0.028], [0.56, 0.05], [0.56, 0.08], [0.54, 0.09]], 0.066, 0xa85f2e, { bevel: 0.014 });
    for (const z of [0.38, 0.435, 0.49]) k.box(0.069, 0.02, 0.028, 0x5b3118, [0, 0.062, z], undefined, 0);
    turned(k, [[0.012, 0.9], [0.026, 0.895], [0.026, 0.82], [0.0155, 0.81], [0.0155, 0.5]], GUN, { seg: 8, at: [0, 0.06, 0] });
    k.add(new THREE.CircleGeometry(0.013, 8), BLACK, [0, 0.06, 0.9]);
    k.box(0.014, 0.07, 0.03, GUN, [0, 0.1, 0.74], undefined, 0).box(0.012, 0.016, 0.012, 'orange', [0, 0.142, 0.74], undefined, 0);
    k.box(0.03, 0.03, 0.1, GUN, [0, 0.11, 0.2], undefined, 0.008).box(0.03, 0.018, 0.018, BLACK, [0.045, 0.075, 0.12], undefined, 0);
    cord(k, [[0, 0, 0.13], [0, -0.05, 0.12], [0, -0.055, 0.06], [0, -0.02, 0.03]], 0.0075, GUN, 6, 4);
    k.signs(0.17, 0.036, 0.0355, 0.058, 0.0, 0x55703a, word('TAKA TAKA', '#f3e6b4', 0.95));
  },
  // A pipe with a giant festival rocket in it.
  rocket(k) {
    turned(k, [[0.055, -0.5], [0.12, -0.5], [0.118, -0.48], [0.078, -0.36], [0.074, -0.3], [0.074, 0.55], [0.086, 0.555], [0.086, 0.61], [0.066, 0.612]], 0x5d7a45, { seg: 11, at: [0, 0.1, 0] });
    k.add(new THREE.CircleGeometry(0.105, 12).rotateY(Math.PI), 0x17181c, [0, 0.1, -0.496]);
    for (const z of [-0.22, 0.16, 0.42]) turned(k, [[0.0795, z - 0.02], [0.0795, z + 0.02]], GOLD, { seg: 11, at: [0, 0.1, 0] });
    warhead(k, [0, 0.1, 0]);
    cut(k, [[0.045, 0.05], [0.03, -0.1], [-0.035, -0.095], [-0.02, 0.05]], 0.046, GUN, { bevel: 0.01 });
    cut(k, [[0.32, 0.05], [0.31, -0.06], [0.265, -0.06], [0.265, 0.05]], 0.042, GUN, { bevel: 0.01 });
    k.box(0.1, 0.05, 0.2, 0x8c3a22, [0, 0.02, -0.19], undefined, 0.018);
    k.box(0.02, 0.07, 0.03, GUN, [-0.075, 0.18, 0.24], undefined, 0).box(0.05, 0.05, 0.06, GUN, [-0.075, 0.225, 0.24], undefined, 0.012);
    k.add(new THREE.CircleGeometry(0.02, 8).rotateY(Math.PI), 'cyan', [-0.075, 0.225, 0.2085]);
    turned(k, [[0.078, 0.53], [0.0895, 0.54], [0.078, 0.55]], 'pink', { seg: 11, at: [0, 0.1, 0] });
    k.signs(0.26, 0.07, 0.078, 0.1, 0.0, 0x5d7a45, word('BYE BYE', '#ffe08a', 0.95));
  },
  // Out of the pipe: the same rocket with its stick, four fins and fire behind. Its middle is at the origin.
  missile(k) {
    const at: V = [0, 0, -0.7];
    warhead(k, at);
    turned(k, [[0, 0.3], [0.05, 0.3], [0.05, 0.57]], 0xf6f1e4, { seg: 9, at });
    for (let i = 0; i < 4; i++) cut(k, [[-0.42, 0.05], [-0.36, 0.15], [-0.28, 0.15], [-0.2, 0.05]], 0.012, 0x2f7fd6, { bevel: 0, turn: [0, 0, (i / 4) * Math.PI * 2] });
    turned(k, [[0, 0.02], [0.03, 0.14], [0.045, 0.3]], 'orange', { seg: 7, at });
    turned(k, [[0.0505, 0.44], [0.054, 0.455], [0.0505, 0.47]], 'pink', { seg: 9, at });
  },
  // The one every mother throws.
  slipper(k) {
    const sole: [number, number][] = [[-0.1, 0], [-0.085, 0.045], [-0.02, 0.05], [0.07, 0.055], [0.16, 0.07], [0.225, 0.052], [0.245, 0], [0.22, -0.045], [0.15, -0.056], [0.05, -0.042], [-0.02, -0.044], [-0.085, -0.042]];
    const flat: V = [0, 0, Math.PI / 2];
    cut(k, sole, 0.026, 0x2f7fd6, { round: true, bevel: 0.006, turn: flat, at: [0, -0.012, 0] });
    cut(k, sole.map(([z, x]) => [z * 0.985 + 0.001, x * 0.97]), 0.016, 0xfaf6ea, { round: true, bevel: 0.004, turn: flat, at: [0, 0.007, 0] });
    for (const s of [1, -1]) cord(k, [[0, 0.012, 0.185], [s * 0.022, 0.052, 0.15], [s * 0.05, 0.06, 0.09], [s * 0.056, 0.004, 0.035]], 0.0105, 0x2f7fd6, 6, 5);
    k.ball([0.03, 0.02, 0.03], 0x1d5ba3, [0, 0.022, 0.186], undefined, 7);
    k.sign(0.1, 0.05, [0, 0.0095, -0.03], [-Math.PI / 2, Math.PI / 2, 0], 0xfaf6ea, word('DEBBA', '#d8322a', 0.95));
    k.box(0.03, 0.008, 0.012, 'cyan', [0, -0.01, -0.1], undefined, 0);
  },
  // Full of water, about to burst.
  balloon(k) {
    turned(k, [[0, 0.155], [0.05, 0.15], [0.09, 0.122], [0.113, 0.075], [0.11, 0.02], [0.083, -0.035], [0.045, -0.078], [0.016, -0.102], [0.012, -0.11]].map(([r, y]) => [r, -y] as const), 0x35a4ee, { seg: 14, sharp: 2, turn: UP, at: [0, 0.02, 0.05] });
    turned(k, [[0.012, 0], [0.034, 0.03], [0.026, 0.034], [0, 0.02]], 0x1f7fc4, { seg: 7, turn: UP, at: [0, 0.128, 0.05] });
    // Light on the rubber, and dots.
    const skin = (y: number): number => { const q = [[-0.135, 0], [-0.13, 0.05], [-0.102, 0.09], [-0.055, 0.113], [0, 0.11], [0.055, 0.083], [0.098, 0.045], [0.122, 0.016]], i = Math.max(1, q.findIndex((e) => e[0] >= y)), [y0, r0] = q[i - 1], [y1, r1] = q[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); };
    dab(k, skin, 0.75, 0.035, 0.034, 0.062, 0xf4fbff);
    dab(k, skin, 0.95, -0.03, 0.018, 0.02, 0xf4fbff);
    for (const [a, y] of [[-0.3, -0.05], [0.25, 0.05], [-1.3, 0.02], [1.7, -0.05], [2.6, 0.04], [-2.4, -0.055], [3.5, -0.05]] as const) dab(k, skin, a, y, 0.042, 0.042, 0xffe14a);
  },
  tomato(k) {
    const n = 10, g = new THREE.SphereGeometry(0.105, n * 2 - 6, 9), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), s = 1 + 0.05 * Math.cos(a * 5); p.setXYZ(i, x * s, y * 0.8 - 0.02 * Math.exp(-(x * x + z * z) / 0.0012) * Math.sign(y), z * s); }
    g.computeVertexNormals();
    k.add(g, 0xe2331f, [0, 0.01, 0.05]);
    for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.018, 0.075, 4).translate(0, 0.036, 0).rotateZ(-1.82).scale(1, 0.55, 1).rotateY((i / 5) * Math.PI * 2 + 0.3), GREEN, [0, 0.082, 0.05]);
    cord(k, [[0, 0.075, 0.05], [0.004, 0.105, 0.052], [0.02, 0.128, 0.056]], 0.0085, 0x2f7a2a, 3, 5);
    const skin = (y: number, a: number): number => Math.sqrt(Math.max(0, 1 - ((y - 0.01) / 0.084) ** 2)) * 0.105 * (1 + 0.05 * Math.cos((Math.PI / 2 - a) * 5));
    dab(k, skin, 0.7, 0.055, 0.042, 0.026, 0xffd9cc);
    // A bad spot: nobody throws good ones.
    dab(k, skin, 3.9, -0.005, 0.055, 0.045, 0x8f2415);
  },
  // Its three dark spots look surprised.
  coconut(k) {
    k.ball([0.215, 0.215, 0.235], 0x7d5430, [0, 0.01, 0.06], undefined, 17);
    for (const [a, r] of [[0.5, 0.1], [1.7, 0.103], [3, 0.1], [4.2, 0.103], [5.3, 0.1]] as const) k.add(new THREE.TorusGeometry(r + 0.004, 0.0045, 3, 7, 1.9), 0xa9794a, [0, 0.01, 0.06], [0, a, 0.3]);
    for (const [x, y, s] of [[0.036, 0.045, 0.036], [-0.036, 0.045, 0.036], [0, -0.012, 0.044]] as const) k.ball([s, s * (y > 0 ? 1.1 : 1.25), 0.02], 0x2a170c, [x, y, 0.171 - (y > 0 ? 0.008 : 0)], [y > 0 ? -0.35 : 0.1, x * 8, 0], 8);
    for (const [x, y] of [[0.036, 0.055], [-0.036, 0.055]] as const) k.ball([0.012, 0.012, 0.008], 0xffffff, [x + 0.005, y, 0.176], undefined, 5);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.add(new THREE.ConeGeometry(0.016, 0.1, 4).translate(0, 0.045, 0).rotateZ(-0.35 - (i % 2) * 0.25).rotateY(a), i % 2 ? 0xb98a55 : 0x99683a, [0, 0.1, 0.05]); }
  },
  // The cart wheel grease of the title: an old tin, much too full.
  grease(k) {
    const at: V = [0, -0.07, 0.06];
    turned(k, [[0, 0], [0.082, 0], [0.087, 0.008], [0.082, 0.016], [0.082, 0.144], [0.089, 0.152], [0.086, 0.162]], 0xf3b61f, { seg: 14, turn: UP, at });
    turned(k, [[0.0835, 0.03], [0.0835, 0.034]], GUN, { seg: 14, turn: UP, at });
    turned(k, [[0.09, 0.156], [0.082, 0.176], [0.05, 0.196], [0.02, 0.222], [0, 0.226]], 0x15161b, { seg: 12, turn: UP, at, sharp: 2 });
    for (const [a, l] of [[0.95, 0.075], [1.45, 0.045], [2.7, 0.09], [4.1, 0.06], [5.4, 0.08]] as const) k.add(new THREE.SphereGeometry(0.5, 6, 5).scale(0.032, l, 0.026).translate(0, -l / 2 + 0.012, 0.084).rotateY(a), 0x15161b, [at[0], at[1] + 0.155, at[2]]);
    k.box(0.022, 0.19, 0.008, WOOD, [0.025, 0.17, 0.045], [0.25, 0.5, -0.35], 0);
    k.ball([0.014, 0.036, 0.02], 0xc9d2e4, [0.03, 0.108, 0.095], [0.9, 0, -0.5], 6);
    // The name goes round the tin.
    for (const turn of [0, Math.PI]) label(k, 'KANDANA', 0.0845, 0.052, 1.9, turn, [0, at[1] + 0.07, at[2]], 0xc62b20, '#fff3c4');
  },
  // Chilli powder in a cloth, tied up, with its chillies looking out.
  karam(k) {
    const at: V = [0, 0.0, 0.05];
    turned(k, [[0, -0.09], [0.06, -0.088], [0.1, -0.055], [0.108, -0.005], [0.085, 0.045], [0.04, 0.075], [0.03, 0.088], [0.05, 0.112], [0.072, 0.128], [0.045, 0.116], [0, 0.1]], 0xc8261c, { seg: 12, turn: UP, at, sharp: 1.1 });
    turned(k, [[0.032, 0.07], [0.045, 0.078], [0.045, 0.092], [0.032, 0.1]], ROPE, { seg: 8, turn: UP, at });
    cord(k, [[0.04, 0.085, 0.07], [0.075, 0.08, 0.1], [0.085, 0.03, 0.118]], 0.007, ROPE, 4, 4);
    const chilli = (tint: number, turn: V): void => {
      const c = new THREE.CatmullRomCurve3([[0, 0.08, 0], [0, 0.13, 0], [0.012, 0.18, 0], [0.045, 0.215, 0]].map((q) => new THREE.Vector3(...q))), g = new THREE.TubeGeometry(c, 5, 0.019, 6), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const row = Math.floor(i / 7), m = c.getPointAt(row / 5), f = [1, 1, 0.92, 0.72, 0.42, 0.06][row]; p.setXYZ(i, m.x + (p.getX(i) - m.x) * f, m.y + (p.getY(i) - m.y) * f, m.z + (p.getZ(i) - m.z) * f); }
      g.computeVertexNormals();
      k.add(g, tint, at, turn);
    };
    chilli(0xe8371f, [0, 0.4, 0.12]);
    chilli(0x46a336, [0, 2.6, 0.18]);
    chilli(0xe8371f, [0, 4.6, 0.2]);
    for (const turn of [0, Math.PI]) label(k, 'KARAM', 0.111, 0.055, 1.35, turn, [0, -0.02, 0.05], 0xffd23a, '#a3160e');
  },
  // Three sticks and a burning wick.
  cracker(k) {
    const sticks: [number, number][] = [[0.031, -0.012], [-0.031, -0.012], [0, 0.04]];
    sticks.forEach(([x, y], i) => {
      turned(k, [[0, -0.09], [0.031, -0.088], [0.031, 0.168], [0.022, 0.178], [0, 0.178]], i === 2 ? 0xe8432f : RED, { seg: 9, at: [x, y, 0] });
      for (const z of [-0.07, 0.15]) turned(k, [[0.0325, z - 0.012], [0.0325, z + 0.012]], GOLD, { seg: 9, at: [x, y, 0] });
    });
    for (const z of [-0.035, 0.11]) cord(k, [[0.066, -0.02, z], [0.03, 0.055, z], [0, 0.076, z], [-0.03, 0.055, z], [-0.066, -0.02, z], [0, -0.048, z]], 0.0075, ROPE, 10, 4, true);
    cord(k, [[0, 0.04, 0.17], [0, 0.055, 0.21], [0.015, 0.095, 0.235], [0.005, 0.13, 0.262]], 0.007, CREAM, 6, 4);
    k.add(new THREE.OctahedronGeometry(0.03).scale(0.45, 1.2, 0.45), 'gold', [0.005, 0.137, 0.265]);
    k.add(new THREE.OctahedronGeometry(0.03).scale(1.2, 0.45, 0.45), 'orange', [0.005, 0.137, 0.265], [0, 0.6, 0]);
    k.add(new THREE.OctahedronGeometry(0.03).scale(0.45, 0.45, 1.2), 'orange', [0.005, 0.137, 0.265], [0, 0.6, 0]);
    k.signs(0.12, 0.05, 0.0645, 0.0, 0.04, 0xffe9a8, word('DHAAM!', '#c0241a', 0.95), 0.2);
  },
  grenade(k) {
    const at: V = [0, -0.02, 0.05];
    turned(k, [[0, -0.1], [0.045, -0.096], [0.076, -0.066], [0.071, -0.058], [0.09, -0.028], [0.084, -0.02], [0.092, 0.012], [0.084, 0.02], [0.075, 0.052], [0.066, 0.058], [0.036, 0.084], [0, 0.088]], 0x5f8a3e, { seg: 9, turn: UP, at, sharp: 0.45 });
    turned(k, [[0.036, 0.075], [0.036, 0.104], [0.026, 0.118], [0, 0.12]], STEEL, { seg: 8, turn: UP, at });
    turned(k, [[0.0875, -0.027], [0.0925, -0.022], [0.0875, -0.017]], 'orange', { seg: 9, turn: UP, at });
    cut(k, [[-0.03, 0.11], [0.03, 0.125], [0.085, 0.085], [0.112, 0.0], [0.1, -0.004], [0.072, 0.07], [0.026, 0.105], [-0.03, 0.096]], 0.032, 0xc9ced6, { bevel: 0.004, at });
    k.add(new THREE.TorusGeometry(0.036, 0.006, 4, 12), GOLD, [0.052, 0.085, 0.03], [0.2, 0.5, 0]);
    // A tag for whoever finds it.
    k.box(0.004, 0.05, 0.085, CREAM, [0.096, 0.02, 0.02], [0, 0.35, 0.12], 0);
    k.sign(0.075, 0.034, [0.0965, 0.02, 0.02], [-0.12, Math.PI / 2 + 0.35, 0], 0xf5e6c2, word('OOPS', '#c0241a', 0.95));
  },
};
/** A paper label bent round something standing up; `turn` 0 looks forward. */
function label(k: Kit, s: string, r: number, high: number, wide: number, turn: number, at: V, back: number, ink: string): void {
  const [u0, v0, u1, v1] = k.room(r * wide, high, back, word(s, ink, 0.86)), g = new THREE.CylinderGeometry(r, r, high, 6, 1, true, -wide / 2 + turn, wide).toNonIndexed(), uv = g.attributes.uv, out: number[] = [];
  for (let i = 0; i < uv.count; i++) out.push(u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  k.add(g, 0xffffff, at, undefined, out);
}

export const SHAPES = Object.keys(MAKE) as ShapeId[];
export const ARMS = SHAPES.filter((id): id is ArmId => id !== 'missile');

/** The street lamps: the thin light lines are a little bright by day, more at night. */
const lamps = { value: 0 };
export function setWeaponLamps(k: number): void {
  lamps.value = k;
}

/** `self`: how much of its own colour it shows in the dark. */
function material(self: number): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), uSelf = { value: self };
  mat.onBeforeCompile = (s) => {
    s.uniforms.uLamps = lamps;
    s.uniforms.uHdr = hdrUniform;
    s.uniforms.uSelf = uSelf;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;\nvarying float vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPart;\nuniform float uLamps, uHdr, uSelf;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * uSelf * uLamps;
if (abs(vPart - ${PART_NEON}.0) < 0.5) totalEmissiveRadiance += vColor.rgb * (0.35 + uLamps * mix(0.7, 2.0, uHdr));`);
  };
  mat.customProgramCacheKey = () => 'weapon';
  return mat;
}
const held = material(0.05), loose = material(0.45), red = material(0.05);
/** F.6 natukodi pulusu: the weapon goes red with whoever holds it. */
red.color.setHex(0xff5a46);
red.emissive.setHex(0x3a0800);
export const heldMaterial = (isRed: boolean): THREE.Material => (isRed ? red : held);

const shapes = new Map<ShapeId, THREE.BufferGeometry>();
export function shapeOf(id: ShapeId): THREE.BufferGeometry {
  if (!shapes.size) {
    // All at once: their writing shares one picture.
    for (const a of SHAPES) {
      const k = new Kit(sheet, false, 760);
      MAKE[a](k);
      const g = k.body();
      g.computeBoundingBox();
      g.computeBoundingSphere();
      shapes.set(a, g);
    }
    for (const m of [held, loose, red]) m.map = sheet.texture();
  }
  return shapes.get(id)!;
}

/** Small things are drawn bigger in the hand, so you see what you are about to throw (P.1). */
const HAND: Partial<Record<ArmId, number>> = { slipper: 1.25, balloon: 1.35, tomato: 1.35, coconut: 1.15, grease: 1.15, karam: 1.25, cracker: 1.25, grenade: 1.25 };
/** The weapon in the right hand (null for fists). */
export function heldArm(id: WeaponId, isRed: boolean): THREE.Mesh | null {
  if (id === 'fists') return null;
  const m = solid(new THREE.Mesh(shapeOf(id), heldMaterial(isRed)));
  m.scale.setScalar(HAND[id] ?? 1);
  return m;
}

/** Lying around or in the air: any shape, changed from frame to frame. */
export function looseArm(): THREE.Mesh {
  const m = solid(new THREE.Mesh(shapeOf('bat'), loose));
  m.visible = false;
  return m;
}

/** Lying around: everything about as big as an arm is long, so a tomato is not lost on the road. */
const GROUND: Record<ArmId, number> = { bat: 1.35, lathi: 1.15, pistol: 2.6, shotgun: 1.3, rifle: 1.2, rocket: 1.05, slipper: 2.6, balloon: 3, tomato: 3.2, coconut: 2.9, grease: 2.7, karam: 2.7, cracker: 2.6, grenade: 3 };
const poses = new Map<ArmId, THREE.Matrix4>();
/** How it floats over its spot, its middle at the origin: long ones lean, the bat shows its face, the slipper its top. */
export function lyingPose(id: ArmId): THREE.Matrix4 {
  let pose = poses.get(id);
  if (!pose) {
    const long = WEAPONS[id].kind !== 'throw';
    const e = long ? new THREE.Euler(-0.42, 0, id === 'bat' ? 1.35 : 0, 'YXZ') : new THREE.Euler(id === 'slipper' ? -1 : id === 'cracker' ? -0.5 : 0, 0, 0, 'YXZ');
    pose = new THREE.Matrix4().makeRotationFromEuler(e).scale(new THREE.Vector3().setScalar(GROUND[id]));
    const mid = shapeOf(id).boundingBox!.clone().applyMatrix4(pose).getCenter(new THREE.Vector3());
    pose.premultiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z));
    poses.set(id, pose);
  }
  return pose;
}

/** Every weapon under the ground for two frames, so taking one out never stutters. */
export function weaponWarmup(): THREE.Object3D {
  const group = new THREE.Group();
  group.name = 'weapon warm-up';
  group.position.y = -200;
  for (const id of SHAPES) group.add(solid(new THREE.Mesh(shapeOf(id), id === 'bat' ? red : id === 'missile' ? loose : held)));
  for (const o of group.children) o.frustumCulled = false;
  let frames = 0;
  group.children[0].onAfterRender = () => { if (++frames >= 2) group.removeFromParent(); };
  return group;
}
export const triangles = (id: ShapeId): number => shapeOf(id).attributes.position.count / 3;
