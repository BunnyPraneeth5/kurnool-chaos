// Sample cars: a small hatchback, a family car, the big SUV, the sports car and the ambulance.
import * as THREE from 'three';
import { Kit, plate, text } from '../police/kit';
import { CHAR, GLASS, RUBBER, STEEL, band, both, line, limb, nose, over, shell, type Arch } from './body';

type P = readonly (readonly [number, number])[];
interface Car {
  z: [number, number]; half: number; belt: P; soft?: number; base: number; corner: [back: number, front: number]; tuck?: number; round?: number;
  roof: P; roofFrom: number; roofTo: number; glassHalf: number; lean: number; post: number[]; glassLow: number;
  r: number; wheel: [back: number, front: number]; tyre?: number; gap?: number; rim?: number; spokes?: number; paint: number; trim?: number; doors: number[]; roofPaint?: number;
}
interface Body { k: Kit; at: (z: number, y: number) => number; top: (z: number) => number; glass: (z: number, y: number) => number; roof: (z: number) => number; arches: Arch[]; skin: { z0: number; z1: number; wide: (z: number, y: number) => number; arches: Arch[]; fine: number } }
/** Everything the cars share: skin with wheel openings, dark windows, posts, roof, door lines, wheels. */
function car(c: Car): Body {
  const k = new Kit(), gap = c.gap ?? 0.07, arches = c.wheel.map((z) => ({ z, y: c.r, r: c.r + gap })), TRIM = c.trim ?? CHAR, [z0, z1] = c.z;
  const top = line(c.belt, c.soft ?? 0.1), yb = c.glassLow;
  const at = (z: number, y: number): number => c.half - nose(z, z0, z1, c.corner[0], c.corner[1]) - 0.05 * Math.max(0, (z - z1 + 1) / 1) ** 2 - (c.tuck ?? 0.12) * Math.max(0, (0.62 - y) / 0.4) ** 2 - 0.05 * Math.max(0, y - 0.72);
  const skin = { z0, z1, wide: at, arches, fine: 0.1 };
  k.box((c.half - (c.tyre ?? 0.2) - 0.06) * 2, 0.3, z1 - z0 - 0.5, 0x141518, [0, c.base + 0.17, (z0 + z1) / 2], undefined, 0.02);
  shell(k, { ...skin, low: over(c.base, arches), top, round: c.round ?? 0.13, crown: 0.035 }, c.paint);
  band(k, skin, over(c.base - 0.02, arches), (z) => Math.max(over(c.base, arches)(z), c.base + 0.1), TRIM, 0.012, 'both');
  // Lips round the wheel openings.
  both((s) => { for (const a of arches) { const p: [number, number, number, number, number][] = []; for (let i = 0; i <= 10; i++) { const t = 0.12 + (i / 10) * (Math.PI - 0.24), y = a.y + Math.sin(t) * (a.r + 0.012), z = a.z + Math.cos(t) * (a.r + 0.012); p.push([s * (at(z, y) - 0.004), y, z, 0.045, 0.035]); } limb(k, p, c.trim ?? c.paint, 7, 16); } });
  // Windows: one dark dome, with the posts and the roof laid over it.
  const roof = line(c.roof, 0.07), ends = [c.roof[0][0], c.roof[c.roof.length - 1][0]], glass = (z: number, y: number): number => c.glassHalf - c.lean * Math.max(0, y - yb) - nose(z, ends[0], ends[1], 0.14, 0.14) * 0.6;
  const dome = { z0: ends[0], z1: ends[1], low: () => yb - 0.07, top: roof, wide: glass, round: 0.1, crown: 0.03, fine: 0.06 };
  shell(k, dome, GLASS);
  shell(k, { ...dome, z0: c.roofFrom, z1: c.roofTo, low: (z) => roof(z) - 0.075, top: (z) => roof(z) + 0.018, wide: (z, y) => glass(z, y) + 0.018, round: 0.09 }, c.roofPaint ?? c.paint);
  both((s) => {
    const post = (za: number, zb: number, wide: number): void => { const p: [number, number, number, number, number][] = []; for (let i = 0; i <= 5; i++) { const z = za + ((zb - za) * i) / 5, y = roof(z) - 0.03; p.push([s * (glass(z, y) - 0.02), y, z, 0.05, wide]); } limb(k, p, c.paint, 7, 10); };
    post(ends[1] - 0.06, c.roofTo - 0.04, 0.05);
    post(ends[0] + 0.05, c.roofFrom + 0.06, 0.1);
    for (const z of c.post) { const y = roof(z) - 0.04; k.bar([s * (glass(z, yb) + 0.001), yb - 0.02, z], [s * (glass(z, y) - 0.001), y, z], 0.026, 0x15171b, 7); }
    // A bright line under the windows, door edges, handles.
    for (const z of c.doors) limb(k, [0, 1, 2, 3, 4].map((i) => { const lo = over(c.base + 0.1, arches)(z) + 0.02, y = lo + ((top(z) - 0.06 - lo) * i) / 4; return [s * (at(z, y) + 0.001), y, z, 0.012, 0.012] as [number, number, number, number, number]; }), 0x17181b, 5, 5);
    for (const z of c.doors.slice(0, -1)) { const y = Math.min(top(z), yb) - 0.13; k.box(0.03, 0.03, 0.15, c.trim ? TRIM : STEEL, [s * (at(z + 0.14, y) + 0.008), y, z + 0.14], undefined, 0.012); }
    k.wheel(s * (c.half - (c.tyre ?? 0.2) / 2 - 0.005), c.r, c.wheel[1], c.r, c.tyre ?? 0.2, { rim: c.rim ?? 0xd5dade, spokes: c.spokes ?? 5 }).wheel(s * (c.half - (c.tyre ?? 0.2) / 2 - 0.005), c.r, c.wheel[0], c.r, c.tyre ?? 0.2, { rim: c.rim ?? 0xd5dade, spokes: c.spokes ?? 5 });
    // Mirror.
    const mz = ends[1] - 0.32, mx = glass(mz, yb) + 0.1;
    k.bar([s * (mx - 0.12), yb + 0.02, mz], [s * mx, yb + 0.07, mz], 0.016, CHAR, 6).ball([0.18, 0.13, 0.1], c.paint, [s * (mx + 0.05), yb + 0.1, mz]).ball([0.14, 0.095, 0.02], 0x9db4bf, [s * (mx + 0.05), yb + 0.1, mz - 0.05]);
  });
  // Wipers.
  const w = ends[1] - 0.09; for (const x of [0.12, -0.42]) k.bar([x, roof(w) + 0.035, w], [x + 0.36, roof(w - 0.1) + 0.045, w - 0.1], 0.007, RUBBER, 4);
  return { k, at, top, glass, roof, arches, skin };
}
const plates = (k: Kit, s: string, y: number, z1: number, z0: number, yb = y): void => { k.sign(0.46, 0.12, [0, y, z1], [0, 0, 0], plate(s)).sign(0.46, 0.12, [0, yb, z0], [0, Math.PI, 0], plate(s)); };
const lamp = (k: Kit, kind: 'head' | 'tail' | 'amber', size: [number, number, number], at: [number, number, number], turn: [number, number, number] = [0, 0, 0]): void => { k.ball(size, kind, at, turn, 14); if (kind !== 'amber') k.glows.push({ at: new THREE.Vector3(...at), kind }); };

/** The small car on every Kurnool street. */
export function hatch(paint = 0xe4573d): THREE.Group {
  const { k, at } = car({ z: [-1.82, 1.86], half: 0.83, base: 0.25, corner: [0.26, 0.42], belt: [[-1.82, 0.9], [-1.65, 0.97], [0.7, 0.95], [1.05, 0.93], [1.62, 0.8], [1.86, 0.62]], roof: [[-1.76, 0.9], [-1.5, 1.38], [-1.2, 1.49], [-0.2, 1.54], [0.3, 1.48], [1.1, 0.92]], roofFrom: -1.5, roofTo: 0.32, glassHalf: 0.76, lean: 0.24, post: [-0.95, -0.12], glassLow: 0.94, r: 0.3, wheel: [-1.18, 1.16], tyre: 0.18, paint, doors: [-0.98, -0.1, 0.78] });
  both((s) => {
    lamp(k, 'head', [0.34, 0.2, 0.24], [s * 0.53, 0.68, 1.68], [-0.35, s * 0.55, 0]); lamp(k, 'amber', [0.12, 0.08, 0.1], [s * 0.67, 0.6, 1.62]); lamp(k, 'tail', [0.24, 0.32, 0.1], [s * 0.62, 0.8, -1.775], [0, -s * 0.5, 0]);
    k.drum(0.05, 0.03, 0xf0ead8, [s * 0.52, 0.37, 1.83], 'z');
  });
  k.box(0.7, 0.13, 0.04, 0x16181c, [0, 0.42, 1.87], undefined, 0.03, 2).box(0.5, 0.05, 0.03, STEEL, [0, 0.64, 1.865], undefined, 0.02).bar([0.62, 1.47, -1.15], [0.66, 1.72, -1.4], 0.006, CHAR, 4);
  limb(k, [[-0.5, 1.46, -1.5, 0.05, 0.12], [0, 1.5, -1.54, 0.05, 0.14], [0.5, 1.46, -1.5, 0.05, 0.12]], paint, 8, 8, [0, 1, 0]);
  plates(k, 'AP 21 CITY', 0.535, 1.875, -1.835, 0.62);
  void at;
  return k.done('Small car');
}
/** The family car with a boot. */
export function sedan(paint = 0x3d8fd6): THREE.Group {
  const { k } = car({ z: [-2.15, 2.15], half: 0.88, base: 0.25, corner: [0.3, 0.45], belt: [[-2.15, 0.84], [-2.0, 0.98], [-1.3, 0.98], [0.7, 0.93], [1.05, 0.9], [1.9, 0.76], [2.15, 0.6]], roof: [[-1.72, 0.93], [-0.98, 1.4], [-0.6, 1.46], [0, 1.46], [0.32, 1.41], [1.18, 0.88]], roofFrom: -1.02, roofTo: 0.34, glassHalf: 0.8, lean: 0.28, post: [-0.86, -0.12], glassLow: 0.93, r: 0.32, wheel: [-1.36, 1.36], tyre: 0.2, paint, doors: [-0.94, -0.08, 0.84] });
  both((s) => {
    lamp(k, 'head', [0.44, 0.15, 0.3], [s * 0.55, 0.65, 1.93], [-0.3, s * 0.6, 0]); lamp(k, 'amber', [0.1, 0.07, 0.12], [s * 0.74, 0.62, 1.82]); lamp(k, 'tail', [0.42, 0.16, 0.1], [s * 0.6, 0.8, -2.12], [0, -s * 0.45, 0]);
    k.box(0.02, 0.02, 1.9, STEEL, [s * 0.865, 0.62, -0.05], undefined, 0.008);
  });
  for (let i = 0; i < 4; i++) k.box(0.62 - i * 0.03, 0.022, 0.03, STEEL, [0, 0.64 - i * 0.045, 2.15 + i * 0.004], undefined, 0.008);
  k.box(0.66, 0.2, 0.03, 0x16181c, [0, 0.575, 2.14], undefined, 0.02).box(0.8, 0.035, 0.03, STEEL, [0, 0.92, -2.12], undefined, 0.01);
  plates(k, 'AP 21 CITY', 0.4, 2.18, -2.165, 0.66);
  return k.done('Family car');
}
/** The gang's big car (white only for the boss's own convoy). */
export function suv(paint = 0xf4f5f3): THREE.Group {
  const { k, at } = car({ z: [-2.2, 2.2], half: 0.97, base: 0.44, corner: [0.16, 0.24], tuck: 0.02, round: 0.12, belt: [[-2.2, 1.14], [-2.1, 1.22], [0.8, 1.22], [1.05, 1.21], [2.05, 1.12], [2.2, 1.02]], soft: 0.07, roof: [[-2.16, 1.2], [-2.06, 1.82], [-1.9, 1.9], [0.45, 1.92], [0.66, 1.86], [1.08, 1.18]], roofFrom: -2.08, roofTo: 0.66, glassHalf: 0.9, lean: 0.16, post: [-1.18, -0.28], glassLow: 1.2, r: 0.42, gap: 0.09, wheel: [-1.32, 1.36], tyre: 0.27, rim: 0x3c4048, spokes: 6, paint, trim: 0x33373f, doors: [-1.2, -0.26, 0.72] });
  both((s) => {
    k.box(0.2, 0.05, 1.75, 0x33373f, [s * 1.0, 0.42, 0.02], undefined, 0.02).bar([s * 0.68, 1.99, 0.4], [s * 0.68, 1.99, -1.8], 0.022, 0x33373f);
    k.box(0.36, 0.3, 0.06, 0x16181c, [s * 0.67, 0.93, 2.19], undefined, 0.05, 2); lamp(k, 'head', [0.24, 0.24, 0.1], [s * 0.66, 0.95, 2.22]);
    k.lamp('amber', 0.3, 0.045, 0.04, [s * 0.67, 0.75, 2.215], false).lamp('tail', 0.13, 0.36, 0.05, [s * 0.83, 1.0, -2.2]).lamp('amber', 0.13, 0.08, 0.05, [s * 0.83, 0.76, -2.2], false);
    k.box(0.02, 0.05, 2.3, 0xc8a24a, [s * (at(0, 0.82) + 0.004), 0.82, -0.1], undefined, 0.008);
    k.bar([s * 0.68, 1.96, -1.7], [s * 0.68, 1.96, -1.6], 0.03, 0x33373f);
  });
  // Grille, bull bar, snorkel, roof lamps, spare wheel.
  k.box(0.92, 0.3, 0.05, 0x16181c, [0, 0.95, 2.195], undefined, 0.03, 2);
  for (let i = 0; i < 6; i++) k.box(0.075, 0.25, 0.03, 0xc3c8ce, [-0.375 + i * 0.15, 0.95, 2.225], undefined, 0.014);
  k.box(1.9, 0.2, 0.2, 0x33373f, [0, 0.56, 2.2], undefined, 0.08, 2).box(1.88, 0.2, 0.18, 0x33373f, [0, 0.56, -2.2], undefined, 0.07, 2);
  limb(k, [[-0.62, 0.6, 2.3, 0.06], [-0.6, 1.08, 2.34, 0.06], [-0.44, 1.2, 2.34, 0.06], [0, 1.22, 2.34, 0.06], [0.44, 1.2, 2.34, 0.06], [0.6, 1.08, 2.34, 0.06], [0.62, 0.6, 2.3, 0.06]], STEEL, 9, 22, [0, 0, 1]);
  k.bar([-0.6, 0.86, 2.33], [0.6, 0.86, 2.33], 0.022, STEEL).box(1.3, 0.05, 0.08, 0x33373f, [0, 1.985, 0.42]);
  for (const x of [-0.48, -0.16, 0.16, 0.48]) k.drum(0.085, 0.09, 0x33373f, [x, 2.06, 0.42], 'z', 0.07).drum(0.07, 0.02, 0xfdf6dc, [x, 2.06, 0.47], 'z');
  for (const z of [-0.4, -1.0, -1.6]) k.bar([-0.68, 1.985, z], [0.68, 1.985, z], 0.015, 0x33373f, 6);
  k.box(0.6, 0.05, 0.5, paint, [0, 1.19, 1.55], [0.09, 0, 0], 0.024, 2).box(0.5, 0.03, 0.03, 0x16181c, [0, 1.19, 1.79]);
  k.wheel(0.05, 1.08, -2.3, 0.36, 0.2, { rim: 0x3c4048, spokes: 6, axis: 'z' }).drum(0.35, 0.04, paint, [0.05, 1.08, -2.41], 'z', undefined, 26).drum(0.27, 0.02, 0xc8a24a, [0.05, 1.08, -2.435], 'z', undefined, 26).drum(0.25, 0.022, paint, [0.05, 1.08, -2.437], 'z', undefined, 26);
  if (paint === 0xf4f5f3) k.sign(0.44, 0.24, [0.05, 1.08, -2.451], [0, Math.PI, 0], text('BOSS', '#8a1f28'));
  k.sign(0.46, 0.13, [0, 0.62, 2.352], [0, 0, 0], text('AP 21 BOSS', '#14171a', { back: '#f4f6f8', edge: '#1e2228', fill: 0.6 })).sign(0.46, 0.13, [-0.52, 0.72, -2.215], [0, Math.PI, 0], plate('AP 21 BOSS'));
  return k.done('SUV');
}
/** Low, wide and loud. */
export function sports(paint = 0xf2b33d): THREE.Group {
  const { k, at } = car({ z: [-2.2, 2.25], half: 1.0, base: 0.2, corner: [0.3, 0.62], tuck: 0.12, round: 0.17, belt: [[-2.2, 0.8], [-2.02, 0.94], [-1.4, 0.93], [-0.6, 0.8], [0.6, 0.79], [1.3, 0.8], [1.8, 0.66], [2.25, 0.42]], soft: 0.2, roof: [[-1.75, 0.86], [-0.85, 1.17], [-0.45, 1.22], [-0.1, 1.2], [1.0, 0.76]], roofFrom: -0.95, roofTo: -0.06, glassHalf: 0.79, lean: 0.36, post: [-0.5], glassLow: 0.82, r: 0.34, gap: 0.05, wheel: [-1.36, 1.38], tyre: 0.28, rim: 0x2b2e35, spokes: 10, paint, doors: [-0.52, 0.66], roofPaint: 0x1c1d22 });
  const TRIM = 0x1c1d22;
  both((s) => {
    lamp(k, 'head', [0.44, 0.075, 0.3], [s * 0.62, 0.6, 1.84], [0.3, s * 0.7, 0]);
    k.box(0.36, 0.14, 0.1, TRIM, [s * 0.6, 0.35, 2.1], [0, s * 0.5, 0], 0.04, 2).drum(0.05, 0.12, STEEL, [s * 0.32, 0.31, -2.2], 'z').drum(0.038, 0.13, 0x0e0f11, [s * 0.32, 0.31, -2.2], 'z');
    // Air scoop behind the door, side skirt, wing posts.
    limb(k, [[s * at(-0.5, 0.6), 0.62, -0.55, 0.03, 0.05], [s * at(-0.75, 0.6), 0.62, -0.78, 0.05, 0.2], [s * at(-0.95, 0.6), 0.63, -0.95, 0.03, 0.24]], TRIM, 8, 8);
    k.box(0.09, 0.07, 1.8, TRIM, [s * 0.94, 0.22, 0], undefined, 0.03).box(0.05, 0.3, 0.18, TRIM, [s * 0.6, 1.06, -1.9], [0.25, 0, 0], 0.02).box(0.05, 0.16, 0.36, TRIM, [s * 0.92, 1.24, -1.98], undefined, 0.02, 2);
    k.lamp('tail', 0.6, 0.055, 0.04, [s * 0.4, 0.76, -2.19]).lamp('amber', 0.09, 0.05, 0.05, [s * 0.76, 0.76, -2.15], false);
  });
  k.box(1.86, 0.045, 0.34, TRIM, [0, 1.24, -1.98], [0.12, 0, 0], 0.02, 2).box(1.3, 0.16, 0.06, TRIM, [0, 0.34, -2.19], undefined, 0.03).box(1.5, 0.035, 0.24, TRIM, [0, 0.19, 2.14], undefined, 0.015).box(0.7, 0.11, 0.1, TRIM, [0, 0.31, 2.21], undefined, 0.04, 2);
  // Two broad stripes over the bonnet, following it, and vents.
  for (const x of [-0.17, 0.17]) limb(k, [[x, 0.845, 1.06, 0.2, 0.012], [x, 0.83, 1.35, 0.2, 0.012], [x, 0.74, 1.72, 0.19, 0.012], [x, 0.585, 2.03, 0.17, 0.012]], TRIM, 8, 10);
  plates(k, 'AP 21 DRFT', 0.44, 2.262, -2.21, 0.56);
  return k.done('Sports car');
}
/** Tall white van with a bright band; the name in front is written backwards for the mirrors of cars ahead. */
export function ambulance(): THREE.Group {
  const WHITE = 0xf5f7f9, RED = 0xd4252c, BLUE = 0x1f56b8, k = new Kit(), r = 0.36, z0 = -2.6, z1 = 2.5, arches: Arch[] = [{ z: -1.55, y: r, r: 0.44 }, { z: 1.62, y: r, r: 0.44 }];
  const wide = (z: number, y: number): number => 1.0 - nose(z, z0, z1, 0.14, 0.32) - 0.085 * Math.max(0, y - 1.1) - 0.05 * Math.max(0, (0.6 - y) / 0.3) ** 2, skin = { z0, z1, wide, arches, fine: 0.1 };
  const top = line([[-2.6, 2.4], [-2.4, 2.46], [0.75, 2.46], [0.98, 2.36], [1.85, 1.28], [2.3, 1.12], [2.5, 0.92]], 0.12);
  k.box(1.5, 0.3, 4.5, 0x141518, [0, 0.45, 0], undefined, 0.02);
  shell(k, { ...skin, low: over(0.32, arches), top, round: 0.16, crown: 0.03 }, WHITE);
  band(k, skin, over(0.3, arches), (z) => Math.max(over(0.32, arches)(z), 0.46), 0x3a3e45, 0.014, 'both');
  band(k, { ...skin, z1: 2.42 }, (z) => Math.max(0.86, over(0.3, arches)(z)), 1.06, RED, 0.008, 'back');
  band(k, { ...skin, z1: 1.9 }, 1.09, 1.15, BLUE, 0.008, 'back');
  // Cab windows and windscreen, laid on the skin.
  const cab = { z0: 0.62, z1: 1.66, wide, fine: 0.06 };
  band(k, cab, 1.22, (z) => Math.min(1.92, top(z) - 0.13), GLASS, 0.008);
  shell(k, { z0: 0.98, z1: 1.8, low: (z) => top(z) - 0.02, top: (z) => top(z) + 0.016, wide: (z, y) => wide(z, y) - 0.13, round: 0.03, crown: 0.03, fine: 0.06 }, GLASS);
  both((s) => {
    k.wheel(s * 0.88, r, 1.62, r, 0.22, { rim: 0xc3c9cf, spokes: 8 }).wheel(s * 0.88, r, -1.55, r, 0.22, { rim: 0xc3c9cf, spokes: 8 });
    for (const [z, y0, y1] of [[0.58, 0.5, 1.95], [1.5, 0.84, 1.24]] as const) limb(k, [0, 1, 2, 3].map((i) => { const y = y0 + ((y1 - y0) * i) / 3; return [s * wide(z, y), y, z, 0.01, 0.012] as [number, number, number, number, number]; }), 0x4a4f57, 5, 5);
    k.box(0.03, 0.035, 0.17, CHAR, [s * (wide(0.8, 1.14) + 0.012), 1.18, 0.78], undefined, 0.012).box(0.03, 0.32, 0.8, 0x9fc4d2, [s * (wide(-0.6, 1.75) + 0.0), 1.75, -0.35], [0, 0, s * 0.085], 0.014, 2);
    k.bar([s * 0.95, 1.4, 1.4], [s * 1.12, 1.42, 1.5], 0.016, CHAR, 6).box(0.13, 0.28, 0.08, CHAR, [s * 1.15, 1.44, 1.5], undefined, 0.035, 2).box(0.1, 0.23, 0.01, 0x9db4bf, [s * 1.15, 1.44, 1.457]);
    k.box(0.4, 0.3, 0.1, 0x16181c, [s * 0.64, 0.79, 2.44], [-0.05, s * 0.42, 0], 0.09, 3); lamp(k, 'head', [0.31, 0.23, 0.12], [s * 0.645, 0.8, 2.475], [-0.05, s * 0.42, 0]); k.lamp('amber', 0.1, 0.13, 0.06, [s * 0.85, 0.62, 2.28], false).lamp('tail', 0.12, 0.3, 0.05, [s * 0.8, 0.72, -2.6]).lamp('amber', 0.12, 0.09, 0.05, [s * 0.8, 0.5, -2.6], false);
    // Red lamp at each back corner, back door windows and handles.
    k.round('red', 0.075, 0.08, [s * 0.6, 2.5, -2.4], 'y').box(0.58, 0.5, 0.02, 0x9fc4d2, [s * 0.36, 1.78, -2.602], undefined, 0.01).box(0.03, 0.2, 0.03, CHAR, [s * 0.07, 1.25, -2.625], undefined, 0.012);
    // A plus on the side in the band's colours, on a white disc.
    k.box(0.02, 0.36, 0.12, RED, [s * (wide(-1.75, 1.72) + 0.006), 1.72, -1.65], [0, 0, s * 0.085], 0.008).box(0.02, 0.12, 0.36, RED, [s * (wide(-1.75, 1.72) + 0.006), 1.72, -1.65], [0, 0, s * 0.085], 0.008);
  });
  k.box(0.012, 1.8, 0.012, 0x4a4f57, [0, 1.35, -2.606], undefined, 0).box(1.7, 0.16, 0.24, 0x3a3e45, [0, 0.4, -2.66], undefined, 0.05, 2).box(0.72, 0.13, 0.05, 0x16181c, [0, 0.74, 2.49], undefined, 0.03, 2);
  // Beacon bar.
  k.box(1.24, 0.05, 0.3, CHAR, [0, 2.5, 0.6], undefined, 0.02).lamp('red', 0.5, 0.14, 0.24, [0.34, 2.59, 0.6]).lamp('blue', 0.5, 0.14, 0.24, [-0.34, 2.59, 0.6]).box(0.18, 0.12, 0.24, WHITE, [0, 2.58, 0.6]);
  k.signs(1.95, 0.24, wide(-0.5, 1.4) + 0.006, 1.4, -0.72, text('AMBULANCE', '#d4252c', { fill: 1.2 }), 0.085).signs(1.5, 0.11, wide(-0.3, 0.76) + 0.006, 0.76, -0.25, text('KURNOOL GOVERNMENT HOSPITAL', '#1f56b8', { fill: 1.1 }));
  k.sign(1.05, 0.2, [0, 1.245, 2.1], [-1.2, 0, 0], (g, w, h) => { g.translate(w, 0); g.scale(-1, 1); text('AMBULANCE', '#d4252c', { fill: 1.2 })(g, w, h); });
  k.sign(1.2, 0.19, [0, 2.24, -2.607], [0, Math.PI, 0], text('AMBULANCE', '#d4252c', { fill: 1.2 }));
  plates(k, 'AP 21 MEDS', 0.55, 2.52, -2.61, 0.62);
  return k.done('Ambulance');
}
