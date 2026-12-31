import * as THREE from 'three';
import { plate, text, type Kit } from '../../police/kit';
import { both, CHAR, DARK, guard, limb, line, mirrors, nose, ring, RUBBER, shell, STEEL, wheels } from './body';

// The auto, bike, scooter, bicycle and bullock cart (A.15f), light versions of docs/design/vehicles.

const SEAT = 0x4a3326;
export const yellowPlate = (s: string): ReturnType<typeof text> => text(s, '#14171a', { back: '#f4c22a', edge: '#1e2228', fill: 0.6 });

/** Behind the autos: each one shows one of these. */
export const AUTO_LINES = [
  ['ROCKET SERVICE LO UNDI', 'ANDUKE AUTO'],
  ['JEALOUSY VADHU', 'EMI UNDI'],
  ['HORN KOTTAKU', 'NENE TENSION LO UNNA'],
  ['CHUSINDI CHAALU', 'OVERTAKE CHEYI'],
  ['LOVE FAILURE', 'AUTO PASS'],
] as const;

/** The Kurnool auto: paint below, black hood above, open sides. */
export function auto(k: Kit): void {
  const r = 0.27, bz = -0.92, HOOD = 0x23252b, GREEN = 0x1d8a4a, arches = [{ z: bz, y: r, r: 0.36 }];
  k.box(1.12, 0.09, 1.9, CHAR, [0, 0.33, -0.1], undefined, 0).box(1.06, 0.03, 0.95, 0x6f757d, [0, 0.4, 0.28]);
  // The back half, with the wheel openings, and the low side under the door.
  shell(k, { z0: -1.42, z1: -0.12, low: (z) => Math.max(0.3, Math.abs(z - bz) < 0.36 ? r + Math.sqrt(0.36 ** 2 - (z - bz) ** 2) : 0), top: line([[-1.42, 0.92], [-1.2, 0.98], [-0.35, 0.98], [-0.12, 0.55]], 0.07), wide: (z, y) => 0.7 - nose(z, -1.42, 9, 0.2) - 0.05 * Math.max(0, 0.45 - y), side: [[0.74, 'paint'], [0.79, GREEN], [9, 'paint']], corner: 'paint', over: 'paint', arches, round: 0.07, soft: 0.16, step: 0.3 });
  // The nose: a wide cowl that narrows to a snout over the front wheel.
  shell(k, { z0: 0.62, z1: 1.38, low: line([[0.62, 0.34], [0.95, 0.36], [1.38, 0.5]], 0.1), top: line([[0.62, 1.05], [0.86, 1.04], [1.2, 0.93], [1.38, 0.72]], 0.1), wide: (z, y) => 0.66 - 0.36 * Math.max(0, (z - 0.62) / 0.76) ** 1.9 - 0.1 * Math.max(0, y - 0.6) - nose(z, -9, 1.38, 0.14), side: [[0.62, 'paint'], [0.67, GREEN], [9, 'paint']], corner: 'paint', over: 'paint', round: 0.13, crown: 0.03, step: 0.13, soft: 0.1 });
  both((s) => {
    k.box(0.07, 0.17, 0.95, 'paint', [s * 0.655, 0.4, 0.26]);
    // Posts from the cowl and the back up to the hood, a rail behind the driver.
    k.bar([s * 0.6, 1.0, 0.86], [s * 0.58, 1.76, 0.6], 0.024, HOOD, 7).bar([s * 0.665, 0.42, -0.2], [s * 0.64, 1.72, -0.22], 0.02, HOOD, 7);
    k.bar([s * 0.02, 1.02, -0.02], [s * 0.6, 1.02, -0.02], 0.014, STEEL).bar([s * 0.6, 1.02, -0.02], [s * 0.6, 0.42, -0.02], 0.014, STEEL);
    k.lamp('amber', 0.09, 0.07, 0.05, [s * 0.43, 0.88, 1.17]).lamp('tail', 0.12, 0.16, 0.05, [s * 0.5, 0.74, -1.41]).lamp('amber', 0.12, 0.06, 0.05, [s * 0.5, 0.61, -1.41]);
    // Inside of the hood, seen through the open sides.
    k.box(0.02, 0.6, 0.56, DARK, [s * 0.6, 1.25, -1.02]);
  });
  mirrors(k, [0.6, 1.25, 0.8], [0.82, 1.4, 0.86], [0.12, 0.17, 0.035], HOOD);
  wheels(k, [[0.6, bz], [-0.6, bz], [0.001, 1.08], [-0.001, 1.08]], r, 0.16, 'alloy', 'cyan');
  // The hood: black cloth, closed behind with a small window, a line of paint along its edge.
  const low = line([[-1.4, 0.95], [-1.05, 0.95], [-0.72, 1.55], [0.72, 1.66]], 0.12);
  shell(k, { z0: -1.4, z1: 0.72, low, top: line([[-1.4, 1.72], [-1.15, 1.86], [-0.3, 1.94], [0.4, 1.88], [0.72, 1.78]], 0.12), wide: (z, y) => 0.71 - 0.07 * Math.max(0, y - 1) - nose(z, -1.4, 0.72, 0.18, 0.12), side: [[1.56, HOOD], [1.62, (z) => (z > -0.72 ? 'paint' : HOOD)], [9, HOOD]], corner: HOOD, over: HOOD, round: 0.16, crown: 0.03, step: 0.26, soft: 0.14, cuts: [-1.05, -0.88, -0.72] });
  k.box(1.2, 0.02, 1.4, DARK, [0, 1.67, -0.05]).box(1.2, 0.6, 0.02, DARK, [0, 1.25, -1.3]);
  // Its line of the day, under a slim window.
  k.words(1.08, 0.27, [0, 1.19, -1.415], [0, Math.PI, 0], HOOD, AUTO_LINES.map((l) => text([...l], '#ffd23a', { fill: 1.05 })));
  // A spoiler, two pipes, thin light lines along the roof and the floor.
  both((s) => {
    k.box(0.05, 0.2, 0.13, CHAR, [s * 0.4, 1.95, -1.17], [0.22, 0, 0]).box(0.03, 0.14, 0.3, 'paint', [s * 0.655, 2.06, -1.25], [0.15, 0, 0]);
    k.drum(0.035, 0.24, STEEL, [s * 0.36, 0.33, -1.42], 'z', undefined, 8).drum(0.026, 0.25, DARK, [s * 0.36, 0.33, -1.42], 'z', undefined, 7);
    k.box(0.022, 0.022, 1.28, 'cyan', [s * 0.672, 1.655, -0.04]).box(0.022, 0.024, 0.9, 'cyan', [s * 0.695, 0.35, 0.26]);
  });
  k.box(1.28, 0.045, 0.27, 'paint', [0, 2.06, -1.25], [0.15, 0, 0]).box(1.2, 0.02, 0.022, 'pink', [0, 2.045, -1.392]);
  k.box(0.62, 0.2, 0.03, 0x7d97a3, [0, 1.47, -1.4], undefined, 0).box(0.98, 0.05, 0.03, CHAR, [0, 0.99, -1.42]);
  k.bar([-0.57, 1.735, 0.61], [0.57, 1.735, 0.61], 0.022, HOOD, 6).bar([0.05, 1.04, 0.88], [-0.18, 1.42, 0.745], 0.007, HOOD);
  k.sign(0.86, 0.13, [0, 1.71, 0.74], [-0.05, 0, 0], HOOD, text('MANA KURNOOL', '#f7d23c', { fill: 1.1 }));
  // One round headlight, horn, the mudguard over the front wheel.
  k.drum(0.13, 0.12, STEEL, [0, 0.79, 1.34], 'z', 0.09, 14).round('head', 0.105, 0.03, [0, 0.79, 1.41]);
  guard(k, 1.08, r, -0.2, 2.6, 0.2, 'paint', 0.045);
  k.drum(0.055, 0.1, 0xc8232c, [0.35, 1.06, 1.0], 'z', 0.03, 8).ball([0.07, 0.07, 0.09], RUBBER, [0.35, 1.06, 0.92], undefined, 6);
  // Seats, handlebar, meter.
  k.box(0.56, 0.13, 0.36, SEAT, [0, 0.68, 0.28], undefined, 0.05).box(0.4, 0.26, 0.3, CHAR, [0, 0.5, 0.26], undefined, 0).box(0.44, 0.24, 0.07, SEAT, [0, 0.95, 0.05]);
  k.box(1.2, 0.14, 0.5, SEAT, [0, 0.72, -0.72], undefined, 0.05).box(1.16, 0.5, 0.12, SEAT, [0, 1.04, -1.04], [-0.12, 0, 0], 0.05).box(1.14, 0.34, 0.1, 'paint', [0, 0.5, -0.5], undefined, 0);
  k.bar([0, 0.45, 0.9], [0, 0.98, 0.84], 0.026, CHAR, 6).bar([-0.32, 1.0, 0.82], [0.32, 1.0, 0.82], 0.02, STEEL, 6);
  both((s) => k.bar([s * 0.33, 1.0, 0.82], [s * 0.2, 1.0, 0.82], 0.027, RUBBER, 6));
  k.box(0.13, 0.17, 0.09, 0xf1f3f5, [0.4, 1.17, 0.72], undefined, 0).box(0.1, 0.05, 0.02, 0xc8232c, [0.4, 1.2, 0.67]);
  k.sign(0.36, 0.1, [0, 0.545, 1.385], [0.06, 0, 0], 0x1e2228, yellowPlate('AP 21 CHAOS')).sign(0.4, 0.11, [0, 0.62, -1.42], [0, Math.PI, 0], 0x1e2228, yellowPlate('AP 21 CHAOS')).sign(0.8, 0.1, [0, 0.86, -1.42], [0, Math.PI, 0], 0xffffff, text('KEEP DISTANCE', '#123f24', { fill: 1.1 }), 'paint');
}

/** A sporty everyday bike. */
export function bike(k: Kit): void {
  const r = 0.32, fz = 0.7, bz = -0.66, INK = 0x24272d;
  ring(k, fz, r, { fat: 0.062, arms: 5, rim: 0x3a3e46, glow: 'orange' });
  ring(k, bz, r, { fat: 0.075, arms: 5, rim: 0x3a3e46, glow: 'orange' });
  k.drum(0.12, 0.012, STEEL, [0.07, r, fz], 'x', undefined, 12);
  guard(k, fz, r, 0.35, 2.5, 0.13, 'paint', 0.028);
  guard(k, bz, r, 1.1, 2.7, 0.14, INK, 0.035);
  both((s) => {
    k.bar([s * 0.095, r, fz], [s * 0.095, 0.66, fz - 0.13], 0.034, 0xd2a53c, 8).bar([s * 0.095, 0.6, fz - 0.11], [s * 0.095, 0.99, fz - 0.27], 0.026, STEEL, 6);
    k.bar([s * 0.1, r, bz], [s * 0.1, 0.42, -0.12], 0.028, INK, 6).bar([s * 0.13, 0.42, 0.02], [s * 0.24, 0.36, 0.04], 0.012, STEEL).box(0.13, 0.03, 0.06, RUBBER, [s * 0.24, 0.35, 0.05]).box(0.11, 0.025, 0.05, RUBBER, [s * 0.2, 0.46, -0.42]);
    k.bar([0, 1.02, 0.42], [s * 0.18, 1.1, 0.46], 0.015, INK).bar([s * 0.18, 1.1, 0.46], [s * 0.38, 1.09, 0.43], 0.015, INK).bar([s * 0.22, 1.098, 0.455], [s * 0.39, 1.088, 0.428], 0.024, RUBBER, 7);
    k.lamp('amber', 0.09, 0.035, 0.035, [s * 0.17, 0.86, 0.56]).lamp('amber', 0.09, 0.035, 0.035, [s * 0.14, 0.74, -0.9]);
    // Side panels that sweep from the tank down past the engine.
    limb(k, [[s * 0.15, 0.86, 0.36, 0.05, 0.16], [s * 0.18, 0.72, 0.33, 0.05, 0.24], [s * 0.13, 0.54, 0.24, 0.04, 0.1]], 'paint', 7, 5);
  });
  mirrors(k, [0.2, 1.1, 0.46], [0.34, 1.27, 0.44], [0.14, 0.09, 0.035], INK, true);
  // Tank, seat, tail: one flowing line.
  limb(k, [[0, 0.86, 0.42, 0.13, 0.12], [0, 0.92, 0.3, 0.27, 0.24], [0, 0.92, 0.12, 0.31, 0.27], [0, 0.85, -0.06, 0.23, 0.2], [0, 0.8, -0.16, 0.16, 0.14]], 'paint', 12, 9);
  limb(k, [[0, 0.82, -0.08, 0.17, 0.09], [0, 0.8, -0.24, 0.27, 0.11], [0, 0.82, -0.42, 0.24, 0.1], [0, 0.89, -0.52, 0.23, 0.1], [0, 0.92, -0.72, 0.17, 0.08]], 0x1f2024, 9, 8);
  limb(k, [[0, 0.7, -0.12, 0.2, 0.18], [0, 0.72, -0.4, 0.21, 0.16], [0, 0.8, -0.7, 0.16, 0.13], [0, 0.87, -0.92, 0.09, 0.07]], 'paint', 9, 7);
  both((s) => k.bar([s * 0.05, 0.87, -0.93], [s * 0.115, 0.8, -0.62], 0.011, 'orange'));
  k.drum(0.045, 0.02, STEEL, [0, 1.055, 0.18], 'y', undefined, 8);
  // Engine, frame, silencer.
  k.box(0.27, 0.26, 0.4, 0x3a3e46, [0, 0.42, 0.04], undefined, 0.08).drum(0.1, 0.31, STEEL, [0, 0.4, 0.1], 'x', undefined, 12);
  for (let i = 0; i < 4; i++) k.box(0.2, 0.022, 0.2, i % 2 ? STEEL : 0x80878f, [0, 0.56 + i * 0.044, 0.17 + i * 0.014], [0.35, 0, 0]);
  k.bar([0, 0.97, 0.42], [0, 0.45, 0.3], 0.03, INK, 6).bar([0, 0.8, 0.3], [0, 0.55, -0.2], 0.03, INK, 6);
  limb(k, [[0.05, 0.6, 0.3, 0.045], [0.08, 0.38, 0.33, 0.045], [-0.08, 0.24, 0.15, 0.05], [-0.15, 0.3, -0.25, 0.055], [-0.17, 0.42, -0.5, 0.1], [-0.18, 0.55, -0.86, 0.11]], STEEL, 7, 11);
  k.drum(0.042, 0.02, RUBBER, [-0.18, 0.557, -0.875], 'z', undefined, 8);
  // Headlight in a small mask, clocks.
  limb(k, [[0, 0.8, 0.52, 0.16, 0.12], [0, 0.88, 0.57, 0.25, 0.2], [0, 1.0, 0.52, 0.2, 0.15], [0, 1.1, 0.46, 0.13, 0.05]], 'paint', 10, 7);
  k.ball([0.19, 0.13, 0.08], 'head', [0, 0.88, 0.645], [-0.15, 0, 0], 11).box(0.16, 0.07, 0.03, 0x17323c, [0, 1.09, 0.42], [-0.6, 0, 0]);
  k.lamp('tail', 0.14, 0.05, 0.05, [0, 0.86, -0.97]).bar([0, 0.8, -0.8], [0, 0.62, -0.96], 0.02, INK).sign(0.2, 0.11, [0, 0.63, -0.985], [0.3, Math.PI, 0], 0x1e2228, plate('AP 21 RIDE'));
}

/** A round-bodied scooter with a delivery box. */
export function scooter(k: Kit): void {
  const r = 0.235, fz = 0.66, bz = -0.55, TRIM = 0xe9ecee, BOX = 0x167a43;
  ring(k, fz, r, { fat: 0.055, arms: 5, rim: 0xc8cdd3 });
  ring(k, bz, r, { fat: 0.058, arms: 5, rim: 0xc8cdd3 });
  guard(k, fz, r, 0.05, 2.75, 0.17, 'paint', 0.03);
  // Leg shield: a tall curved sheet; floor; the round back.
  limb(k, [[0, 0.3, 0.42, 0.34, 0.09], [0, 0.45, 0.46, 0.5, 0.1], [0, 0.72, 0.46, 0.54, 0.11], [0, 0.92, 0.4, 0.4, 0.12], [0, 1.02, 0.36, 0.28, 0.11]], 'paint', 12, 8);
  limb(k, [[0, 0.5, 0.52, 0.2, 0.1], [0, 0.72, 0.53, 0.22, 0.12], [0, 0.92, 0.47, 0.18, 0.09]], TRIM, 9, 5);
  k.box(0.36, 0.07, 0.62, 0x4a4f57, [0, 0.3, 0.16], undefined, 0).box(0.4, 0.05, 0.62, 'paint', [0, 0.27, 0.16], undefined, 0);
  limb(k, [[0, 0.42, 0.02, 0.24, 0.32], [0, 0.5, -0.12, 0.38, 0.46], [0, 0.53, -0.38, 0.47, 0.46], [0, 0.57, -0.66, 0.38, 0.33], [0, 0.62, -0.86, 0.2, 0.17]], 'paint', 13, 10);
  limb(k, [[0, 0.76, 0.1, 0.18, 0.08], [0, 0.77, -0.06, 0.3, 0.11], [0, 0.78, -0.3, 0.32, 0.12], [0, 0.82, -0.55, 0.26, 0.11], [0, 0.83, -0.68, 0.16, 0.07]], 0x2b2320, 10, 8);
  both((s) => {
    limb(k, [[s * 0.2, 0.5, -0.08, 0.02, 0.03], [s * 0.232, 0.53, -0.36, 0.02, 0.035], [s * 0.18, 0.58, -0.68, 0.02, 0.03]], TRIM, 4, 5);
    k.bar([0, 1.06, 0.38], [s * 0.36, 1.08, 0.42], 0.018, CHAR).bar([s * 0.2, 1.07, 0.4], [s * 0.37, 1.08, 0.42], 0.026, RUBBER, 7);
    k.bar([s * 0.075, r, fz], [s * 0.075, 0.5, 0.56], 0.022, STEEL, 6).lamp('amber', 0.07, 0.05, 0.04, [s * 0.19, 0.76, 0.5]).lamp('amber', 0.06, 0.05, 0.04, [s * 0.13, 0.6, -0.84]);
  });
  both((s) => k.box(0.015, 0.02, 0.6, 'cyan', [s * 0.203, 0.27, 0.16]));
  mirrors(k, [0.18, 1.07, 0.4], [0.31, 1.29, 0.34], [0.13, 0.13, 0.04], 'paint', true);
  limb(k, [[0, 0.95, 0.33, 0.2, 0.14], [0, 1.03, 0.38, 0.3, 0.17], [0, 1.1, 0.34, 0.18, 0.1]], 'paint', 10, 6);
  k.drum(0.088, 0.05, STEEL, [0, 1.03, 0.46], 'z', undefined, 12).round('head', 0.075, 0.05, [0, 1.03, 0.475]).lamp('tail', 0.14, 0.07, 0.05, [0, 0.66, -0.93]);
  limb(k, [[-0.14, 0.3, -0.25, 0.05], [-0.19, 0.28, -0.45, 0.1], [-0.2, 0.33, -0.8, 0.1]], CHAR, 7, 5);
  k.box(0.13, 0.24, 0.4, 0x5d636b, [0.13, 0.27, -0.45], undefined, 0.05);
  k.sign(0.2, 0.11, [0, 0.47, -0.89], [0.25, Math.PI, 0], 0x1e2228, plate('AP 21 ZIPS'));
  k.box(0.5, 0.46, 0.48, BOX, [0, 1.15, -0.8], undefined, 0.05).box(0.52, 0.06, 0.5, 0xf4c22a, [0, 1.39, -0.8], undefined, 0.025).box(0.4, 0.04, 0.4, STEEL, [0, 0.9, -0.76]);
  k.signs(0.42, 0.24, 0.252, 1.15, -0.8, BOX, text(['SEEMA ZIP', 'HOT PARCELS'], '#fff6d8', { fill: 0.85 })).sign(0.42, 0.24, [0, 1.15, -1.042], [0, Math.PI, 0], BOX, text(['SEEMA ZIP', 'HOT PARCELS'], '#fff6d8', { fill: 0.85 }));
}

/** The old steel roadster everybody's grandfather has. */
export function bicycle(k: Kit): void {
  const r = 0.345, fz = 0.6, bz = -0.55, T = 0.021, seat = [0, 0.84, -0.26] as const, pedal = [0, 0.33, -0.08] as const;
  for (const z of [fz, bz]) { ring(k, z, r, { fat: 0.022, wires: 20, glow: 'cyan' }); guard(k, z, r, z > 0 ? 0.35 : 0.75, z > 0 ? 2.7 : 3.3, 0.06, 'paint', 0.03, 0, 0.02); }
  k.bar(seat, [0, 0.86, 0.36], T, 'paint', 7).bar(pedal, [0, 0.74, 0.385], T, 'paint', 7).bar(pedal, seat, T, 'paint', 7).bar([0, 0.7, 0.4], [0, 1.0, 0.32], 0.023, 'paint', 7);
  both((s) => {
    k.bar([s * 0.045, r, bz], [s * 0.012, 0.8, -0.25], 0.012, 'paint').bar([s * 0.045, r, bz], [s * 0.02, 0.33, -0.08], 0.012, 'paint').bar([s * 0.045, r, fz], [s * 0.035, 0.72, 0.41], 0.014, 'paint');
    limb(k, [[0, 1.02, 0.32, 0.024], [s * 0.1, 1.07, 0.42, 0.024], [s * 0.22, 1.08, 0.42, 0.024], [s * 0.27, 1.07, 0.24, 0.024]], STEEL, 5, 8);
    k.bar([s * 0.262, 1.078, 0.36], [s * 0.272, 1.068, 0.22], 0.022, 0x7a3a22, 6);
    // Carrier and its stays, pedals.
    k.bar([s * 0.075, 0.78, -0.3], [s * 0.075, 0.78, -0.86], 0.009, CHAR).bar([s * 0.075, 0.78, -0.8], [s * 0.05, r, bz], 0.007, CHAR);
    k.bar([s * 0.05, 0.33, -0.08], [s * 0.08, 0.33 - s * 0.155, -0.08 - s * 0.02], 0.012, STEEL).box(0.1, 0.025, 0.09, RUBBER, [s * 0.13, 0.33 - s * 0.16, -0.08 - s * 0.02]);
    // Milk cans, one each side of the carrier.
    k.drum(0.115, 0.28, 0xc9ced4, [s * 0.2, 0.62, -0.62], 'y', undefined, 14).drum(0.065, 0.06, 0xc9ced4, [s * 0.2, 0.79, -0.62], 'y', 0.115, 14).drum(0.075, 0.05, 0xaeb4bb, [s * 0.2, 0.84, -0.62], 'y', undefined, 12).drum(0.12, 0.018, 0x9aa1a9, [s * 0.2, 0.7, -0.62], 'y', undefined, 14);
  });
  for (let i = 0; i < 4; i++) k.bar([-0.075, 0.785, -0.36 - i * 0.15], [0.075, 0.785, -0.36 - i * 0.15], 0.007, CHAR);
  k.drum(0.095, 0.012, STEEL, [-0.045, 0.33, -0.08], 'x', undefined, 16).box(0.014, 0.11, 0.6, 'paint', [-0.06, 0.345, -0.31]);
  k.bar(seat, [0, 0.9, -0.275], 0.013, STEEL);
  limb(k, [[0, 0.925, -0.12, 0.05, 0.04], [0, 0.93, -0.22, 0.1, 0.06], [0, 0.94, -0.33, 0.21, 0.08], [0, 0.94, -0.39, 0.16, 0.06]], 0x6b3a20, 8, 6);
  k.drum(0.05, 0.07, STEEL, [0, 0.9, 0.42], 'z', 0.03, 10).round('head', 0.045, 0.02, [0, 0.9, 0.462]).lamp('tail', 0.04, 0.04, 0.02, [0, 0.62, -0.9]);
}

function bullock(k: Kit, x: number, hide: number, shade: number, step: number, bell: number): void {
  const at = (y: number, z: number, w: number, d?: number): [number, number, number, number, number?] => [x, y, z, w, d], s0 = 1.42;
  // Barrel of a body with the hump over the shoulders, neck, head, muzzle.
  limb(k, [at(0.98, s0 - 0.98, 0.16, 0.2), at(0.95, s0 - 0.88, 0.4, 0.46), at(0.9, s0 - 0.45, 0.5, 0.58), at(0.92, s0 + 0.05, 0.48, 0.58), at(1.0, s0 + 0.38, 0.34, 0.46), at(1.06, s0 + 0.5, 0.2, 0.3)], hide, 11, 10);
  k.ball([0.2, 0.3, 0.42], shade, [x, 1.24, s0 + 0.13], [-0.2, 0, 0], 9);
  limb(k, [at(1.02, s0 + 0.3, 0.28, 0.42), at(1.14, s0 + 0.52, 0.23, 0.34), at(1.25, s0 + 0.7, 0.2, 0.25)], hide, 9, 5);
  limb(k, [at(0.8, s0 + 0.3, 0.05, 0.14), at(0.84, s0 + 0.46, 0.05, 0.2), at(1.0, s0 + 0.62, 0.05, 0.12)], shade, 5, 4);
  limb(k, [at(1.36, s0 + 0.66, 0.15, 0.13), at(1.3, s0 + 0.77, 0.235, 0.24), at(1.2, s0 + 0.93, 0.18, 0.19), at(1.12, s0 + 1.06, 0.165, 0.15), at(1.09, s0 + 1.12, 0.09, 0.08)], hide, 10, 9);
  k.ball([0.17, 0.12, 0.1], 0x4a3b38, [x, 1.115, s0 + 1.09], [0.5, 0, 0], 8);
  both((s) => {
    k.ball([0.05, 0.065, 0.05], 0x17130f, [x + s * 0.106, 1.323, s0 + 0.84], undefined, 6);
    limb(k, [[x + s * 0.1, 1.36, s0 + 0.69, 0.05, 0.03], [x + s * 0.2, 1.36, s0 + 0.65, 0.05, 0.1], [x + s * 0.3, 1.31, s0 + 0.63, 0.02, 0.03]], shade, 5, 4, [0, 0, 1]);
    // Long horns, painted, with a brass cap.
    limb(k, [[x + s * 0.06, 1.41, s0 + 0.7, 0.06], [x + s * 0.13, 1.55, s0 + 0.66, 0.052], [x + s * 0.17, 1.72, s0 + 0.7, 0.036]], s * x > 0 ? 0x2d63b8 : 0xc8322c, 6, 5);
    limb(k, [[x + s * 0.17, 1.72, s0 + 0.7, 0.036], [x + s * 0.165, 1.82, s0 + 0.75, 0.016]], 0xf0c030, 5, 3);
    // Legs: thick above, thin below, dark hooves; two of them a step ahead.
    for (const [z, up, lead] of [[s0 + 0.27, 0.86, s], [s0 - 0.78, 0.9, -s]] as const) {
      const d = lead * 0.13 * step;
      limb(k, [[x + s * 0.13, up, z, 0.17, 0.27], [x + s * 0.14, 0.62, z + d * 0.4, 0.12, 0.17], [x + s * 0.14, 0.42, z + d * 0.75 - 0.01, 0.085, 0.1], [x + s * 0.14, 0.2, z + d, 0.075, 0.08], [x + s * 0.14, 0.09, z + d + 0.01, 0.09, 0.1]], hide, 7, 6);
      k.box(0.1, 0.09, 0.13, 0x2f2622, [x + s * 0.14, 0.045, z + d + 0.02], undefined, 0);
    }
  });
  // Tail, coloured neck rope and bell.
  limb(k, [at(1.02, s0 - 0.98, 0.05), at(0.8, s0 - 1.06, 0.035), at(0.5, s0 - 1.05, 0.03)], hide, 4, 4);
  k.ball([0.07, 0.17, 0.07], 0x2f2622, [x, 0.43, s0 - 1.05], undefined, 6).add(new THREE.TorusGeometry(0.2, 0.024, 4, k.fine ? 14 : 9).scale(0.68, 1.08, 1), bell, [x, 1.1, s0 + 0.5], [-0.55, 0, 0]).drum(0.055, 0.09, 0xe0a92c, [x, 0.86, s0 + 0.63], 'y', 0.03, 8);
}

/** A wooden cart behind two bullocks. */
export function bullockCart(k: Kit): void {
  const WOOD = 0x9c6236, BARK = 0x6f4224, LIGHT = 0xb97b45, r = 0.72, wz = -1.05;
  bullock(k, 0.42, 0xf0e7d8, 0xd9ccb8, 1, 0xc8322c);
  bullock(k, -0.42, 0xd9cdbd, 0xb9aa98, -1, 0x2d63b8);
  // Yoke and the shafts back to the cart.
  k.bar([-0.78, 1.33, 1.74], [0.78, 1.33, 1.74], 0.045, BARK).bar([0, 1.3, 1.76], [0, 0.9, 0.1], 0.05, WOOD);
  both((s) => {
    for (const d of [0.22, 0.62]) k.bar([s * d, 1.36, 1.74], [s * d, 1.0, 1.72], 0.018, LIGHT);
    k.bar([s * 0.06, 1.2, 1.4], [s * 0.5, 0.86, 0.1], 0.03, WOOD, 6);
    // Tall wooden wheel with twelve spokes and an iron tyre.
    k.ring(r - 0.05, 0.05, BARK, [s * 0.93, r, wz], 34, 1.25).drum(0.13, 0.24, WOOD, [s * 0.95, r, wz], 'x', 0.1, 12).drum(0.06, 0.3, 0x4a4d52, [s * 0.97, r, wz], 'x', undefined, 8);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.bar([s * 0.93, r + Math.sin(a) * 0.1, wz + Math.cos(a) * 0.1], [s * 0.93, r + Math.sin(a) * (r - 0.06), wz + Math.cos(a) * (r - 0.06)], 0.026, i % 2 ? 0xd8a13a : 0xc24a2c, 5); }
    // Slatted sides on posts.
    for (const y of [1.14, 1.32, 1.5]) k.box(0.035, 0.1, 2.2, y === 1.32 ? WOOD : LIGHT, [s * (0.72 + (y - 1.1) * 0.12), y, -1.2], [0, 0, -s * 0.12]);
    for (const z of [-2.2, -1.55, -0.85, -0.18]) k.bar([s * 0.71, 0.9, z], [s * 0.79, 1.6, z], 0.03, BARK, 6);
  });
  k.bar([-0.95, r, wz], [0.95, r, wz], 0.05, 0x4a4d52, 6).box(0.9, 0.12, 0.3, BARK, [0, 0.8, wz], undefined, 0);
  for (let i = 0; i < 7; i++) k.box(0.2, 0.06, 2.35, i % 2 ? WOOD : LIGHT, [-0.6 + i * 0.2, 0.9, -1.2], undefined, 0);
  k.box(1.36, 0.3, 0.05, WOOD, [0, 1.1, -2.32], undefined, 0).box(1.1, 0.07, 0.32, LIGHT, [0, 1.17, -0.4], undefined, 0);
  both((s) => k.box(0.08, 0.26, 0.28, BARK, [s * 0.45, 1.03, -0.4], undefined, 0));
  // Sacks.
  k.ball([0.62, 0.42, 0.62], 0xd9c090, [-0.34, 1.1, -1.95], [0, 0.3, 0], 11).ball([0.6, 0.4, 0.6], 0xcfb27c, [0.34, 1.1, -1.92], [0, -0.2, 0], 11).ball([0.6, 0.4, 0.55], 0xe2cb9d, [0, 1.4, -1.95], undefined, 11);
  k.sign(0.9, 0.2, [0, 1.12, -2.346], [0, Math.PI, 0], WOOD, text('MANA BANDI', '#fff1c9', { fill: 1.1 }));
}
