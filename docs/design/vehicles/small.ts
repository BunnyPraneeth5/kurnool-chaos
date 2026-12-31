// Sample auto, bike, scooter, bicycle and bullock cart.
import * as THREE from 'three';
import { Kit, plate, text } from '../police/kit';
import { CHAR, CREAM, FLAT, RUBBER, STEEL, band, both, guard, limb, line, nose, ring, shell } from './body';

const SEAT = 0x4a3326, yellowPlate = (s: string) => text(s, '#14171a', { back: '#f4c22a', edge: '#1e2228', fill: 0.6 });
const seats = (g: THREE.Group, at: number[][]): THREE.Group => { g.userData.seats = at; return g; };

/** The Kurnool auto: yellow below, black hood above, open sides. */
export function auto(paint = 0xf7c21e, stripe = 0x1d8a4a): THREE.Group {
  const k = new Kit(), r = 0.27, bz = -0.92, HOOD = 0x23252b, arch = [{ z: bz, y: r, r: 0.36 }];
  k.box(1.12, 0.09, 1.9, CHAR, [0, 0.33, -0.1]).box(1.06, 0.03, 0.95, 0x6f757d, [0, 0.4, 0.28]);
  // The back half, with the wheel openings, and the low side under the door.
  const back = { z0: -1.42, z1: -0.12, low: (z: number) => Math.max(0.3, Math.abs(z - bz) < 0.36 ? r + Math.sqrt(0.36 ** 2 - (z - bz) ** 2) : 0), top: line([[-1.42, 0.92], [-1.2, 0.98], [-0.35, 0.98], [-0.12, 0.55]], 0.07), wide: (z: number, y: number) => 0.7 - nose(z, -1.42, 9, 0.2) - 0.05 * Math.max(0, 0.45 - y), arches: arch, round: 0.07, fine: 0.08 };
  shell(k, back, paint);
  k.box(1.0, 0.5, 1.2, 0x17181c, [0, 0.55, -0.78], undefined, 0.02);
  // The nose: a wide cowl that narrows to a snout over the front wheel.
  const cowl = { z0: 0.62, z1: 1.38, low: line([[0.62, 0.34], [0.95, 0.36], [1.38, 0.5]], 0.1), top: line([[0.62, 1.05], [0.86, 1.04], [1.2, 0.93], [1.38, 0.72]], 0.1), wide: (z: number, y: number) => 0.66 - 0.36 * Math.max(0, (z - 0.62) / 0.76) ** 1.9 - 0.1 * Math.max(0, y - 0.6) - nose(z, -9, 1.38, 0.14), round: 0.13, fine: 0.06, crown: 0.03 };
  shell(k, cowl, paint);
  band(k, { ...cowl, z1: 1.3 }, 0.62, 0.67, stripe, 0.006);
  band(k, back, 0.74, 0.79, stripe, 0.006);
  both((s) => {
    k.box(0.07, 0.17, 0.95, paint, [s * 0.655, 0.4, 0.26], undefined, 0.03, 2);
    k.wheel(s * 0.6, r, bz, r, 0.16, { rim: 0xe6e8ea, spokes: 5, hub: 0xc9cdd2 });
    // Posts from the cowl and the back up to the hood.
    k.bar([s * 0.6, 1.0, 0.86], [s * 0.58, 1.76, 0.6], 0.024, HOOD).bar([s * 0.665, 0.42, -0.2], [s * 0.64, 1.72, -0.22], 0.02, HOOD);
    k.bar([s * 0.6, 1.25, 0.8], [s * 0.8, 1.32, 0.86], 0.009, HOOD, 5).box(0.12, 0.17, 0.035, HOOD, [s * 0.82, 1.4, 0.86], undefined, 0.02).box(0.095, 0.14, 0.008, 0x9db4bf, [s * 0.82, 1.4, 0.838]);
    k.lamp('amber', 0.09, 0.07, 0.05, [s * 0.43, 0.88, 1.17], false).lamp('tail', 0.1, 0.16, 0.04, [s * 0.52, 0.76, -1.43]).lamp('amber', 0.1, 0.06, 0.04, [s * 0.52, 0.63, -1.43], false);
    // Hand rail behind the driver, and a tassel at the hood.
    k.bar([s * 0.02, 1.02, -0.02], [s * 0.6, 1.02, -0.02], 0.014, STEEL, 6).bar([s * 0.6, 1.02, -0.02], [s * 0.6, 0.42, -0.02], 0.014, STEEL, 6);
  });
  // The hood: black cloth, closed behind with a small window.
  const hood = { z0: -1.4, z1: 0.72, low: line([[-1.4, 0.95], [-1.05, 0.95], [-0.72, 1.55], [0.72, 1.66]], 0.12), top: line([[-1.4, 1.72], [-1.15, 1.86], [-0.3, 1.94], [0.4, 1.88], [0.72, 1.78]], 0.12), wide: (z: number, y: number) => 0.71 - 0.07 * Math.max(0, y - 1) - nose(z, -1.4, 0.72, 0.18, 0.12), round: 0.16, fine: 0.07, crown: 0.03 };
  shell(k, hood, HOOD);
  band(k, { ...hood, z0: -1.3, z1: 0.7 }, (z) => Math.max(1.55, hood.low(z)), (z) => Math.max(1.6, hood.low(z) + 0.045), paint, 0.006, 'front');
  k.box(0.62, 0.3, 0.02, 0x7d97a3, [0, 1.42, -1.405], undefined, 0.05).box(0.98, 0.05, 0.03, CHAR, [0, 0.99, -1.42]);
  // Windscreen and wiper.
  k.glass([[0.58, 1.03, 0.86], [0.55, 1.72, 0.62], [-0.55, 1.72, 0.62], [-0.58, 1.03, 0.86]]).bar([-0.57, 1.735, 0.61], [0.57, 1.735, 0.61], 0.022, HOOD).bar([0.05, 1.04, 0.88], [-0.18, 1.42, 0.745], 0.007, HOOD, 4);
  k.sign(0.86, 0.13, [0, 1.71, 0.737], [-0.05, 0, 0], text('MANA KURNOOL', '#f7d23c', { fill: 1.1 }));
  // One round headlight, horn, front wheel and its mudguard.
  k.drum(0.12, 0.12, STEEL, [0, 0.79, 1.34], 'z', 0.09).round('head', 0.105, 0.03, [0, 0.79, 1.41]).add(new THREE.TorusGeometry(0.112, 0.014, 6, 22), STEEL, [0, 0.79, 1.405]);
  k.wheel(0.001, r, 1.08, r, 0.14, { rim: 0xe6e8ea, spokes: 5 });
  guard(k, 1.08, r, -0.2, 2.6, 0.2, paint, 0.045);
  k.bar([0.1, r, 1.08], [0.07, 0.6, 1.02], 0.02, CHAR).bar([-0.1, r, 1.08], [-0.07, 0.6, 1.02], 0.02, CHAR);
  k.drum(0.055, 0.1, 0xc8232c, [0.35, 1.06, 1.0], 'z', 0.03).ball([0.07, 0.07, 0.09], RUBBER, [0.35, 1.06, 0.92]);
  // Seats, handlebar, meter.
  k.box(0.56, 0.13, 0.36, SEAT, [0, 0.68, 0.28], undefined, 0.05, 2).box(0.4, 0.26, 0.3, CHAR, [0, 0.5, 0.26]).box(0.44, 0.24, 0.07, SEAT, [0, 0.95, 0.05], undefined, 0.03, 2);
  k.box(1.2, 0.14, 0.5, SEAT, [0, 0.72, -0.72], undefined, 0.05, 2).box(1.16, 0.5, 0.12, SEAT, [0, 1.04, -1.04], [-0.12, 0, 0], 0.05, 2).box(1.14, 0.34, 0.1, paint, [0, 0.5, -0.5], undefined, 0.03);
  k.bar([0, 0.45, 0.9], [0, 0.98, 0.84], 0.026, CHAR).bar([-0.3, 1.0, 0.82], [0.3, 1.0, 0.82], 0.018, STEEL).bar([-0.32, 1.0, 0.82], [-0.2, 1.0, 0.82], 0.026, RUBBER).bar([0.32, 1.0, 0.82], [0.2, 1.0, 0.82], 0.026, RUBBER).box(0.13, 0.17, 0.09, 0xf1f3f5, [0.4, 1.17, 0.72], undefined, 0.02).box(0.1, 0.05, 0.01, 0xc8232c, [0.4, 1.2, 0.672]);
  k.sign(0.36, 0.1, [0, 0.545, 1.4], [0.06, 0, 0], yellowPlate('AP 21 CHAOS')).sign(0.4, 0.11, [0, 0.62, -1.428], [0, Math.PI, 0], yellowPlate('AP 21 CHAOS')).sign(0.8, 0.1, [0, 0.84, -1.428], [0, Math.PI, 0], text('KEEP DISTANCE', '#1a5c34', { fill: 1.1 }));
  return seats(k.done('Auto'), [[0, 0.74, 0.27], [-0.32, 0.78, -0.72], [0.32, 0.78, -0.72]]);
}

/** A sporty everyday bike. */
export function bike(paint = 0xd62f2a): THREE.Group {
  const k = new Kit(), r = 0.32, fz = 0.7, bz = -0.66, DARK = 0x24272d;
  ring(k, fz, r, { fat: 0.062, arms: 5, rim: 0x3a3e46, disc: true });
  ring(k, bz, r, { fat: 0.075, arms: 5, rim: 0x3a3e46, disc: true });
  guard(k, fz, r, 0.35, 2.5, 0.13, paint, 0.028);
  guard(k, bz, r, 1.1, 2.7, 0.14, DARK, 0.035);
  both((s) => {
    k.bar([s * 0.095, r, fz], [s * 0.095, 0.66, fz - 0.13], 0.034, 0xd2a53c, 10).bar([s * 0.095, 0.6, fz - 0.11], [s * 0.095, 0.99, fz - 0.27], 0.026, STEEL, 10);
    k.bar([s * 0.1, r, bz], [s * 0.1, 0.42, -0.12], 0.028, DARK).bar([s * 0.13, 0.42, 0.02], [s * 0.24, 0.36, 0.04], 0.012, STEEL, 6).box(0.13, 0.03, 0.06, RUBBER, [s * 0.24, 0.35, 0.05]).box(0.11, 0.025, 0.05, RUBBER, [s * 0.2, 0.46, -0.42]);
    // Bars, grips, mirrors, indicators.
    k.bar([0, 1.02, 0.42], [s * 0.18, 1.1, 0.46], 0.015, DARK).bar([s * 0.18, 1.1, 0.46], [s * 0.38, 1.09, 0.43], 0.015, DARK).bar([s * 0.22, 1.098, 0.455], [s * 0.39, 1.088, 0.428], 0.024, RUBBER);
    k.bar([s * 0.2, 1.1, 0.46], [s * 0.32, 1.24, 0.46], 0.008, DARK, 5).ball([0.14, 0.09, 0.035], DARK, [s * 0.34, 1.27, 0.44]).ball([0.115, 0.07, 0.02], 0x9db4bf, [s * 0.34, 1.27, 0.428]);
    k.lamp('amber', 0.09, 0.035, 0.035, [s * 0.17, 0.86, 0.56], false).lamp('amber', 0.09, 0.035, 0.035, [s * 0.14, 0.74, -0.9], false);
    // Side panels that sweep from the tank down past the engine.
    limb(k, [[s * 0.15, 0.86, 0.36, 0.05, 0.16], [s * 0.18, 0.72, 0.33, 0.05, 0.24], [s * 0.13, 0.54, 0.24, 0.04, 0.1]], paint, 9, 9, [1, 0, 0]);
  });
  // Tank, seat, tail: one flowing line.
  limb(k, [[0, 0.86, 0.42, 0.13, 0.12], [0, 0.92, 0.3, 0.27, 0.24], [0, 0.92, 0.12, 0.31, 0.27], [0, 0.85, -0.06, 0.23, 0.2], [0, 0.8, -0.16, 0.16, 0.14]], paint, 18, 14);
  limb(k, [[0, 0.82, -0.08, 0.17, 0.09], [0, 0.8, -0.24, 0.27, 0.11], [0, 0.82, -0.42, 0.24, 0.1], [0, 0.89, -0.52, 0.23, 0.1], [0, 0.92, -0.72, 0.17, 0.08]], 0x1f2024, 14, 14);
  limb(k, [[0, 0.7, -0.12, 0.2, 0.18], [0, 0.72, -0.4, 0.21, 0.16], [0, 0.8, -0.7, 0.16, 0.13], [0, 0.87, -0.92, 0.09, 0.07]], paint, 14, 12);
  k.drum(0.045, 0.02, STEEL, [0, 1.055, 0.18], 'y');
  // Engine, frame, silencer.
  k.box(0.27, 0.26, 0.4, 0x3a3e46, [0, 0.42, 0.04], undefined, 0.08, 2).drum(0.1, 0.31, STEEL, [0, 0.4, 0.1]).drum(0.07, 0.32, 0x8c949d, [0, 0.42, -0.1]);
  for (let i = 0; i < 5; i++) k.box(0.2, 0.018, 0.2, i % 2 ? STEEL : 0x80878f, [0, 0.55 + i * 0.034, 0.17 + i * 0.012], [0.35, 0, 0], 0.006);
  k.bar([0, 0.97, 0.42], [0, 0.45, 0.3], 0.03, DARK).bar([0, 0.8, 0.3], [0, 0.55, -0.2], 0.03, DARK);
  limb(k, [[0.05, 0.6, 0.3, 0.045], [0.08, 0.38, 0.33, 0.045], [-0.08, 0.24, 0.15, 0.05], [-0.15, 0.3, -0.25, 0.055], [-0.17, 0.42, -0.5, 0.1], [-0.18, 0.55, -0.86, 0.11]], STEEL, 10, 18);
  k.drum(0.042, 0.02, RUBBER, [-0.18, 0.557, -0.88], 'z');
  // Headlight in a small mask, screen, clocks.
  limb(k, [[0, 0.8, 0.52, 0.16, 0.12], [0, 0.88, 0.57, 0.25, 0.2], [0, 1.0, 0.52, 0.2, 0.15], [0, 1.1, 0.46, 0.13, 0.05]], paint, 14, 10);
  k.ball([0.19, 0.13, 0.08], 'head', [0, 0.88, 0.645], [-0.15, 0, 0]).box(0.16, 0.07, 0.03, 0x17323c, [0, 1.09, 0.42], [-0.6, 0, 0], 0.015);
  k.glows.push({ at: new THREE.Vector3(0, 0.88, 0.68), kind: 'head' });
  k.lamp('tail', 0.14, 0.045, 0.05, [0, 0.86, -0.97]).bar([0, 0.8, -0.8], [0, 0.62, -0.96], 0.02, DARK).sign(0.2, 0.11, [0, 0.63, -0.985], [0.3, Math.PI, 0], plate('AP 21 RIDE'));
  k.signs(0.3, 0.09, 0.1575, 0.93, 0.15, text('SEEMA', '#ffffff', { fill: 1 }), 0.1);
  return seats(k.done('Bike'), [[0, 0.84, -0.24], [0, 0.94, -0.58]]);
}

/** A round-bodied scooter with a delivery box. */
export function scooter(paint = 0x1f9d57, box = true): THREE.Group {
  const k = new Kit(), r = 0.235, fz = 0.66, bz = -0.55, TRIM = 0xe9ecee;
  ring(k, fz, r, { fat: 0.055, arms: 5, rim: 0xc8cdd3 });
  ring(k, bz, r, { fat: 0.058, arms: 5, rim: 0xc8cdd3 });
  guard(k, fz, r, 0.05, 2.75, 0.17, paint, 0.03);
  // Leg shield: a tall curved sheet; floor; the round back.
  limb(k, [[0, 0.3, 0.42, 0.34, 0.09], [0, 0.45, 0.46, 0.5, 0.1], [0, 0.72, 0.46, 0.54, 0.11], [0, 0.92, 0.4, 0.4, 0.12], [0, 1.02, 0.36, 0.28, 0.11]], paint, 20, 14);
  limb(k, [[0, 0.5, 0.52, 0.2, 0.1], [0, 0.72, 0.53, 0.22, 0.12], [0, 0.92, 0.47, 0.18, 0.09]], TRIM, 14, 10);
  k.box(0.36, 0.07, 0.62, 0x4a4f57, [0, 0.3, 0.16], undefined, 0.03, 2).box(0.4, 0.05, 0.62, paint, [0, 0.27, 0.16], undefined, 0.02);
  limb(k, [[0, 0.42, 0.02, 0.24, 0.32], [0, 0.5, -0.12, 0.38, 0.46], [0, 0.53, -0.38, 0.47, 0.46], [0, 0.57, -0.66, 0.38, 0.33], [0, 0.62, -0.86, 0.2, 0.17]], paint, 20, 16);
  limb(k, [[0, 0.76, 0.1, 0.18, 0.08], [0, 0.77, -0.06, 0.3, 0.11], [0, 0.78, -0.3, 0.32, 0.12], [0, 0.82, -0.55, 0.26, 0.11], [0, 0.83, -0.68, 0.16, 0.07]], 0x2b2320, 16, 14);
  both((s) => {
    // Chrome strip along the side, footrests, bars, mirrors.
    limb(k, [[s * 0.2, 0.5, -0.08, 0.02, 0.03], [s * 0.232, 0.53, -0.36, 0.02, 0.035], [s * 0.18, 0.58, -0.68, 0.02, 0.03]], TRIM, 6, 10);
    k.bar([0, 1.06, 0.38], [s * 0.36, 1.08, 0.42], 0.018, CHAR).bar([s * 0.2, 1.07, 0.4], [s * 0.37, 1.08, 0.42], 0.026, RUBBER).bar([s * 0.18, 1.07, 0.4], [s * 0.3, 1.27, 0.36], 0.007, STEEL, 5).drum(0.062, 0.022, paint, [s * 0.31, 1.29, 0.34], 'z').drum(0.052, 0.004, 0x9db4bf, [s * 0.31, 1.29, 0.327], 'z');
    k.bar([s * 0.075, r, fz], [s * 0.075, 0.5, 0.56], 0.022, STEEL).lamp('amber', 0.07, 0.05, 0.04, [s * 0.19, 0.76, 0.5], false).lamp('amber', 0.06, 0.05, 0.04, [s * 0.13, 0.6, -0.84], false);
  });
  limb(k, [[0, 0.95, 0.33, 0.2, 0.14], [0, 1.03, 0.38, 0.3, 0.17], [0, 1.1, 0.34, 0.18, 0.1]], paint, 16, 10);
  k.round('head', 0.075, 0.05, [0, 1.03, 0.47]).add(new THREE.TorusGeometry(0.08, 0.012, 6, 20), STEEL, [0, 1.03, 0.485]).lamp('tail', 0.14, 0.07, 0.05, [0, 0.66, -0.93]);
  limb(k, [[-0.14, 0.3, -0.25, 0.05], [-0.19, 0.28, -0.45, 0.1], [-0.2, 0.33, -0.8, 0.1]], CHAR, 10, 10);
  k.box(0.13, 0.24, 0.4, 0x5d636b, [0.13, 0.27, -0.45], undefined, 0.05, 2);
  k.sign(0.2, 0.11, [0, 0.47, -0.89], [0.25, Math.PI, 0], plate('AP 21 ZIPS')).sign(0.24, 0.09, [0, 0.74, 0.596], [-0.04, 0, 0], text('SEEMA', '#14542f', { fill: 1.1 }));
  if (box) {
    k.box(0.5, 0.46, 0.48, 0x167a43, [0, 1.15, -0.8], undefined, 0.05, 2).box(0.52, 0.06, 0.5, 0xf4c22a, [0, 1.39, -0.8], undefined, 0.025).box(0.4, 0.04, 0.4, STEEL, [0, 0.9, -0.76]);
    const draw = text(['SEEMA ZIP', 'HOT PARCELS'], '#fff6d8', { fill: 0.85 });
    k.signs(0.42, 0.24, 0.253, 1.15, -0.8, draw).sign(0.44, 0.25, [0, 1.15, -1.043], [0, Math.PI, 0], draw);
  }
  return seats(k.done('Scooter'), [[0, 0.83, -0.24], [0, 0.85, -0.55]]);
}

/** The old steel roadster everybody's grandfather has. */
export function bicycle(paint = 0x2b7a86): THREE.Group {
  const k = new Kit(), r = 0.345, fz = 0.6, bz = -0.55, T = 0.017;
  for (const z of [fz, bz]) { ring(k, z, r, { fat: 0.022, wires: 24 }); guard(k, z, r, z > 0 ? 0.35 : 0.75, z > 0 ? 2.7 : 3.3, 0.06, paint, 0.03); }
  const seat: [number, number, number] = [0, 0.84, -0.26], head: [number, number, number] = [0, 0.86, 0.36], pedal: [number, number, number] = [0, 0.33, -0.08];
  k.bar(seat, head, T, paint).bar(pedal, [0, 0.74, 0.385], T, paint).bar(pedal, seat, T, paint).bar([0, 0.7, 0.4], [0, 1.0, 0.32], 0.02, paint);
  both((s) => {
    k.bar([s * 0.045, r, bz], [s * 0.012, 0.8, -0.25], 0.01, paint, 6).bar([s * 0.045, r, bz], [s * 0.02, 0.33, -0.08], 0.01, paint, 6).bar([s * 0.045, r, fz], [s * 0.035, 0.72, 0.41], 0.012, paint, 7);
    limb(k, [[0, 1.02, 0.32, 0.022], [s * 0.1, 1.07, 0.42, 0.022], [s * 0.22, 1.08, 0.42, 0.022], [s * 0.27, 1.07, 0.24, 0.022]], STEEL, 7, 12);
    k.bar([s * 0.262, 1.078, 0.36], [s * 0.272, 1.068, 0.22], 0.021, 0x7a3a22);
    // Carrier and its stays, pedals.
    k.bar([s * 0.075, 0.78, -0.3], [s * 0.075, 0.78, -0.86], 0.008, CHAR, 5).bar([s * 0.075, 0.78, -0.8], [s * 0.05, r, bz], 0.006, CHAR, 5);
    k.bar([s * 0.05, 0.33, -0.08], [s * 0.08, 0.33 - s * 0.155, -0.08 - s * 0.02], 0.011, STEEL, 6).box(0.1, 0.025, 0.09, RUBBER, [s * 0.13, 0.33 - s * 0.16, -0.08 - s * 0.02]);
  });
  for (let i = 0; i < 4; i++) k.bar([-0.075, 0.785, -0.36 - i * 0.15], [0.075, 0.785, -0.36 - i * 0.15], 0.006, CHAR, 5);
  k.drum(0.095, 0.01, STEEL, [-0.045, 0.33, -0.08], 'x', undefined, 20).box(0.012, 0.11, 0.6, paint, [-0.06, 0.345, -0.31], undefined, 0.03, 2);
  k.bar(seat, [0, 0.9, -0.275], 0.013, STEEL);
  limb(k, [[0, 0.925, -0.12, 0.05, 0.04], [0, 0.93, -0.22, 0.1, 0.06], [0, 0.94, -0.33, 0.21, 0.08], [0, 0.94, -0.39, 0.16, 0.06]], 0x6b3a20, 12, 10);
  k.drum(0.05, 0.07, STEEL, [0, 0.9, 0.42], 'z', 0.03).round('head', 0.045, 0.015, [0, 0.9, 0.462]).ball([0.05, 0.035, 0.05], STEEL, [-0.1, 1.1, 0.41]).lamp('tail', 0.035, 0.035, 0.02, [0, 0.62, -0.9], false);
  // Milk cans, one each side of the carrier.
  both((s) => k.drum(0.115, 0.28, 0xc9ced4, [s * 0.2, 0.62, -0.62], 'y').drum(0.065, 0.06, 0xc9ced4, [s * 0.2, 0.79, -0.62], 'y', 0.115).drum(0.075, 0.05, 0xaeb4bb, [s * 0.2, 0.84, -0.62], 'y').add(new THREE.TorusGeometry(0.117, 0.008, 5, 22).rotateX(FLAT), 0x9aa1a9, [s * 0.2, 0.7, -0.62]));
  return seats(k.done('Bicycle'), [[0, 0.95, -0.3]]);
}

function bullock(k: Kit, x: number, hide: number, shade: number, step: number, bell: number): void {
  const at = (y: number, z: number, w: number, d?: number, dx = 0): [number, number, number, number, number?] => [x + dx, y, z, w, d], s0 = 1.42;
  // Barrel of a body with the hump over the shoulders, neck, head, muzzle.
  limb(k, [at(0.98, s0 - 0.98, 0.16, 0.2), at(0.95, s0 - 0.88, 0.4, 0.46), at(0.9, s0 - 0.45, 0.5, 0.58), at(0.92, s0 + 0.05, 0.48, 0.58), at(1.0, s0 + 0.38, 0.34, 0.46), at(1.06, s0 + 0.5, 0.2, 0.3)], hide, 18, 18);
  k.ball([0.2, 0.3, 0.42], shade, [x, 1.24, s0 + 0.13], [-0.2, 0, 0]);
  limb(k, [at(1.02, s0 + 0.3, 0.28, 0.42), at(1.14, s0 + 0.52, 0.23, 0.34), at(1.25, s0 + 0.7, 0.2, 0.25)], hide, 14, 10);
  limb(k, [at(0.8, s0 + 0.3, 0.05, 0.14), at(0.84, s0 + 0.46, 0.05, 0.2), at(1.0, s0 + 0.62, 0.05, 0.12)], shade, 8, 8);
  limb(k, [at(1.36, s0 + 0.66, 0.15, 0.13), at(1.3, s0 + 0.77, 0.235, 0.24), at(1.2, s0 + 0.93, 0.18, 0.19), at(1.12, s0 + 1.06, 0.165, 0.15), at(1.09, s0 + 1.12, 0.09, 0.08)], hide, 14, 14);
  k.ball([0.17, 0.12, 0.1], 0x4a3b38, [x, 1.115, s0 + 1.09], [0.5, 0, 0]);
  both((s) => {
    k.ball([0.055, 0.07, 0.05], 0xf7f4ee, [x + s * 0.1, 1.325, s0 + 0.83]).ball([0.035, 0.05, 0.03], 0x17130f, [x + s * 0.112, 1.322, s0 + 0.853]);
    limb(k, [[x + s * 0.1, 1.36, s0 + 0.69, 0.05, 0.03], [x + s * 0.2, 1.36, s0 + 0.65, 0.05, 0.1], [x + s * 0.3, 1.31, s0 + 0.63, 0.02, 0.03]], shade, 8, 8, [0, 0, 1]);
    // Long horns, painted at the tips, with a brass cap.
    limb(k, [[x + s * 0.06, 1.41, s0 + 0.7, 0.06], [x + s * 0.13, 1.55, s0 + 0.66, 0.052], [x + s * 0.17, 1.72, s0 + 0.7, 0.036]], s * x > 0 ? 0x2d63b8 : 0xc8322c, 9, 10);
    limb(k, [[x + s * 0.17, 1.72, s0 + 0.7, 0.036], [x + s * 0.165, 1.82, s0 + 0.75, 0.016]], 0xf0c030, 8, 5);
    // Legs: thick above, thin below, dark hooves; two of them a step ahead.
    for (const [z, up, lead] of [[s0 + 0.27, 0.86, s], [s0 - 0.78, 0.9, -s]] as const) {
      const d = lead * 0.13 * step;
      limb(k, [[x + s * 0.13, up, z, 0.17, 0.27], [x + s * 0.14, 0.62, z + d * 0.4, 0.12, 0.17], [x + s * 0.14, 0.42, z + d * 0.75 - 0.01, 0.085, 0.1], [x + s * 0.14, 0.2, z + d, 0.075, 0.08], [x + s * 0.14, 0.09, z + d + 0.01, 0.09, 0.1]], hide, 10, 12);
      k.box(0.1, 0.09, 0.13, 0x2f2622, [x + s * 0.14, 0.045, z + d + 0.02], undefined, 0.03, 2);
    }
  });
  // Tail, coloured neck rope and bell.
  limb(k, [at(1.02, s0 - 0.98, 0.05), at(0.8, s0 - 1.06, 0.035), at(0.5, s0 - 1.05, 0.03)], hide, 7, 8);
  k.ball([0.07, 0.17, 0.07], 0x2f2622, [x, 0.43, s0 - 1.05]).add(new THREE.TorusGeometry(0.2, 0.022, 7, 24).scale(0.68, 1.08, 1), bell, [x, 1.1, s0 + 0.5], [-0.55, 0, 0]).drum(0.055, 0.09, 0xe0a92c, [x, 0.86, s0 + 0.63], 'y', 0.03);
}
/** A wooden cart behind two bullocks. */
export function bullockCart(): THREE.Group {
  const k = new Kit(), WOOD = 0x9c6236, DARK = 0x6f4224, LIGHT = 0xb97b45, r = 0.72, wz = -1.05;
  bullock(k, 0.42, 0xf0e7d8, 0xd9ccb8, 1, 0xc8322c);
  bullock(k, -0.42, 0xd9cdbd, 0xb9aa98, -1, 0x2d63b8);
  // Yoke and the two shafts back to the cart.
  k.bar([-0.78, 1.33, 1.74], [0.78, 1.33, 1.74], 0.045, DARK, 10).bar([0, 1.3, 1.76], [0, 0.9, 0.1], 0.05, WOOD, 10);
  both((s) => {
    for (const d of [0.22, 0.62]) k.bar([s * d, 1.36, 1.74], [s * d, 1.0, 1.72], 0.016, LIGHT, 6);
    k.bar([s * 0.06, 1.2, 1.4], [s * 0.5, 0.86, 0.1], 0.03, WOOD, 8);
    // Tall wooden wheel with twelve spokes and an iron tyre.
    k.add(new THREE.TorusGeometry(r - 0.045, 0.045, 8, 40).rotateY(FLAT).scale(1.25, 1, 1), DARK, [s * 0.93, r, wz]).add(new THREE.TorusGeometry(r - 0.008, 0.014, 6, 40).rotateY(FLAT).scale(3, 1, 1), 0x4a4d52, [s * 0.93, r, wz]).drum(0.13, 0.24, WOOD, [s * 0.95, r, wz], 'x', 0.1).drum(0.06, 0.3, 0x4a4d52, [s * 0.97, r, wz]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.bar([s * 0.93, r + Math.sin(a) * 0.1, wz + Math.cos(a) * 0.1], [s * 0.93, r + Math.sin(a) * (r - 0.06), wz + Math.cos(a) * (r - 0.06)], 0.026, i % 2 ? 0xd8a13a : 0xc24a2c, 7); }
    // Slatted sides on posts.
    for (const y of [1.14, 1.32, 1.5]) k.box(0.035, 0.1, 2.2, y === 1.32 ? WOOD : LIGHT, [s * (0.72 + (y - 1.1) * 0.12), y, -1.2], [0, 0, -s * 0.12], 0.02);
    for (const z of [-2.2, -1.55, -0.85, -0.18]) k.bar([s * 0.71, 0.9, z], [s * 0.79, 1.6, z], 0.03, DARK, 8);
  });
  k.bar([-0.95, r, wz], [0.95, r, wz], 0.05, 0x4a4d52).box(0.9, 0.12, 0.3, DARK, [0, 0.8, wz]);
  for (let i = 0; i < 7; i++) k.box(0.2, 0.06, 2.35, i % 2 ? WOOD : LIGHT, [-0.6 + i * 0.2, 0.9, -1.2], undefined, 0.02);
  k.box(1.36, 0.3, 0.05, WOOD, [0, 1.1, -2.32], undefined, 0.02).box(1.1, 0.07, 0.32, LIGHT, [0, 1.17, -0.4], undefined, 0.03).box(0.08, 0.26, 0.28, DARK, [0.45, 1.03, -0.4]).box(0.08, 0.26, 0.28, DARK, [-0.45, 1.03, -0.4]);
  // Sacks and hay.
  k.ball([0.62, 0.42, 0.62], 0xd9c090, [-0.34, 1.1, -1.95], [0, 0.3, 0]).ball([0.6, 0.4, 0.6], 0xcfb27c, [0.34, 1.1, -1.92], [0, -0.2, 0]).ball([0.6, 0.4, 0.55], 0xe2cb9d, [0.0, 1.4, -1.95]);
  both((s) => k.bar([s * 0.02, 0.96, -2.1], [s * 0.02, 0.72, -2.4], 0.025, DARK, 6));
  k.sign(0.9, 0.2, [0, 1.12, -2.35], [0, Math.PI, 0], text('MANA BANDI', '#fff1c9', { fill: 1.1 }));
  return seats(k.done('Bullock cart'), [[0, 1.2, -0.42], [-0.38, 0.93, -1.2], [0.38, 0.93, -1.2]]);
}
export { CREAM };
