// The sample police vehicles, one for each step of the stars.
import * as THREE from 'three';
import { Kit, plate, text } from './kit';

const WHITE = 0xf1f3f5, STEEL = 0xb9c0c8, CHAR = 0x26292f, RUBBER = 0x17181b, SEAT = 0x3a2f28, BLUE = 0x1b3f8f, RED = 0xc8232c;
const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };
const FLAT = Math.PI / 2;

/** 1 star and up: a big old-style motorbike with side boxes. Seat at `seat`. */
export function policeBike(): THREE.Group {
  const k = new Kit(), r = 0.345;
  // Wire wheels.
  for (const z of [0.76, -0.68]) {
    k.add(new THREE.TorusGeometry(r - 0.05, 0.052, 8, 30).rotateY(FLAT), RUBBER, [0, r, z]).add(new THREE.TorusGeometry(r - 0.1, 0.016, 6, 28).rotateY(FLAT).scale(3, 1, 1), STEEL, [0, r, z]).drum(0.055, 0.16, STEEL, [0, r, z]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.bar([i % 2 ? 0.05 : -0.05, r + Math.sin(a) * 0.05, z + Math.cos(a) * 0.05], [0, r + Math.sin(a) * 0.245, z + Math.cos(a) * 0.245], 0.006, STEEL, 4); }
    const mud = (from: number, to: number): THREE.BufferGeometry => { const s = new THREE.Shape(); s.absarc(0, 0, r + 0.052, from, to, false); s.absarc(0, 0, r + 0.03, to, from, true); return new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -0.055).rotateY(-FLAT); };
    k.add(z > 0 ? mud(0.35, 2.5) : mud(0.55, 3.35), WHITE, [0, r, z]);
  }
  both((s) => {
    k.bar([s * 0.085, r, 0.76], [s * 0.085, 0.98, 0.5], 0.026, STEEL).bar([s * 0.085, 0.62, 0.645], [s * 0.085, 0.94, 0.52], 0.036, CHAR);
    k.bar([s * 0.1, r, -0.68], [s * 0.1, 0.42, -0.08], 0.022, CHAR).bar([s * 0.12, r + 0.02, -0.66], [s * 0.12, 0.74, -0.5], 0.026, STEEL).bar([s * 0.12, 0.42, -0.62], [s * 0.12, 0.68, -0.52], 0.036, CHAR);
    // Leg guard, footrest, handlebar, mirror.
    k.bar([s * 0.06, 0.32, 0.33], [s * 0.34, 0.42, 0.36], 0.016, STEEL).bar([s * 0.34, 0.42, 0.36], [s * 0.34, 0.68, 0.33], 0.016, STEEL).bar([s * 0.34, 0.68, 0.33], [s * 0.06, 0.74, 0.31], 0.016, STEEL);
    k.box(0.16, 0.03, 0.07, RUBBER, [s * 0.24, 0.31, 0.06]).bar([0, 1.0, 0.45], [s * 0.2, 1.08, 0.44], 0.014, STEEL).bar([s * 0.2, 1.08, 0.44], [s * 0.36, 1.05, 0.33], 0.014, STEEL).bar([s * 0.25, 1.073, 0.41], [s * 0.37, 1.05, 0.33], 0.024, RUBBER);
    k.bar([s * 0.22, 1.08, 0.43], [s * 0.33, 1.24, 0.42], 0.007, STEEL).drum(0.058, 0.022, CHAR, [s * 0.34, 1.26, 0.42], 'z').drum(0.047, 0.004, 0x9db4bf, [s * 0.34, 1.26, 0.407], 'z');
    // Long silencer.
    k.bar([s * 0.11, 0.42, 0.2], [s * 0.17, 0.28, 0.0], 0.025, STEEL).bar([s * 0.17, 0.28, 0.0], [s * 0.18, 0.3, -0.35], 0.027, STEEL).bar([s * 0.18, 0.3, -0.3], [s * 0.19, 0.36, -1.02], 0.045, STEEL, 12);
    // Side box with the name.
    k.box(0.2, 0.34, 0.5, WHITE, [s * 0.29, 0.66, -0.66], undefined, 0.05, 2).box(0.21, 0.045, 0.51, BLUE, [s * 0.29, 0.545, -0.66], undefined, 0.01).box(0.21, 0.025, 0.51, RED, [s * 0.29, 0.59, -0.66], undefined, 0.01).box(0.04, 0.05, 0.07, STEEL, [s * 0.385, 0.8, -0.66], undefined, 0.01);
    // Indicators.
    k.lamp('amber', 0.05, 0.05, 0.05, [s * 0.18, 0.86, 0.62], false);
    // Red one side, blue the other, beside the headlight and on the pole.
    k.round(s > 0 ? 'red' : 'blue', 0.055, 0.06, [s * 0.2, 0.75, 0.6]);
  });
  k.signs(0.45, 0.13, 0.394, 0.705, -0.66, text(['KURNOOL', 'POLICE'], '#16367a', { fill: 1.05 }));
  // Engine: a crankcase and a leaning, finned cylinder.
  k.box(0.25, 0.24, 0.42, CHAR, [0, 0.4, 0.02], undefined, 0.07, 2).drum(0.11, 0.3, STEEL, [0, 0.4, 0.08]).drum(0.075, 0.31, STEEL, [0, 0.41, -0.12]);
  for (let i = 0; i < 6; i++) k.box(0.22 - (i === 5 ? 0.03 : 0), 0.017, 0.22, i % 2 ? STEEL : 0x8c949d, [0, 0.53 + i * 0.032, 0.12 + i * 0.006], [0.12, 0, 0], 0.006);
  k.bar([0, 0.98, 0.42], [0, 0.42, 0.3], 0.03, CHAR).bar([0, 0.9, 0.4], [0, 0.72, -0.5], 0.028, CHAR);
  // Tank, seats, side covers.
  k.ball([0.33, 0.3, 0.62], WHITE, [0, 0.87, 0.17], [0.1, 0, 0], 22).ball([0.336, 0.05, 0.56], BLUE, [0, 0.83, 0.165], [0.1, 0, 0], 22).drum(0.035, 0.03, STEEL, [0, 1.02, 0.2], 'y');
  k.box(0.27, 0.1, 0.42, SEAT, [0, 0.79, -0.22], [-0.04, 0, 0], 0.045, 2).box(0.24, 0.1, 0.34, SEAT, [0, 0.85, -0.58], [-0.03, 0, 0], 0.045, 2).box(0.24, 0.2, 0.28, WHITE, [0, 0.62, -0.22], undefined, 0.05, 2);
  // Round headlight, clocks, a small screen.
  k.drum(0.105, 0.13, CHAR, [0, 0.9, 0.6], 'z', 0.07).round('head', 0.092, 0.03, [0, 0.9, 0.68]).add(new THREE.TorusGeometry(0.1, 0.013, 6, 22), STEEL, [0, 0.9, 0.675]).drum(0.04, 0.03, CHAR, [0.05, 1.03, 0.5], 'y').drum(0.04, 0.03, CHAR, [-0.05, 1.03, 0.5], 'y');
  k.glass([[0.21, 1.02, 0.6], [0.17, 1.4, 0.47], [-0.17, 1.4, 0.47], [-0.21, 1.02, 0.6]]).bar([0.21, 1.02, 0.6], [0.17, 1.4, 0.47], 0.008, STEEL, 5).bar([-0.21, 1.02, 0.6], [-0.17, 1.4, 0.47], 0.008, STEEL, 5).bar([0.17, 1.4, 0.47], [-0.17, 1.4, 0.47], 0.008, STEEL, 5);
  k.sign(0.32, 0.07, [0, 1.085, 0.592], [-0.33, 0, 0], text('POLICE', '#ffffff', { back: '#16367a' }));
  // Tail, plate, and a lamp on a pole.
  k.lamp('tail', 0.12, 0.06, 0.04, [0, 0.76, -1.03]).bar([0, 0.8, -0.86], [0, 1.42, -0.9], 0.011, STEEL, 6).round('blue', 0.05, 0.05, [0, 1.49, -0.9], 'y').round('red', 0.05, 0.05, [0, 1.44, -0.9], 'y');
  k.sign(0.2, 0.09, [0, 0.62, -1.06], [0.2, Math.PI, 0], plate('AP 21 COP1'));
  const g = k.done('Police bike');
  g.userData.seats = [[0, 0.82, -0.27]];
  return g;
}

/** 2 and 3 stars: an open white jeep, so you see who is inside. */
export function policeJeep(): THREE.Group {
  const k = new Kit(), r = 0.4, fz = 1.22, bz = -1.16, y0 = 0.5;
  k.box(1.1, 0.14, 3.5, CHAR, [0, 0.47, 0]).box(1.5, 0.07, 2.3, 0x4a4f57, [0, 0.58, -0.65]);
  // The sides, low at the doors, with a round opening for the back wheel.
  both((s) => {
    k.side([[-1.82, y0], [0.62, y0], [0.66, 1.16], [0.5, 1.18], [0.42, 0.82], [-0.2, 0.8], [-0.34, 1.14], [-1.82, 1.14]], 0.09, WHITE, { x: s * 0.8, bevel: 0.025, arches: [{ z: bz, y: r, r: 0.5 }] });
    k.flare(s * 0.88, bz, r, 0.5, y0, CHAR, 0.12, 0.05);
    k.bar([s * 0.84, 1.14, -0.28], [s * 0.84, 1.14, -1.8], 0.022, CHAR, 6);
    // Front mudguard: up in front of the wheel, flat, down behind it.
    k.side([[0.5, 0.52], [0.62, 0.5], [0.8, 0.9], [1.58, 0.92], [1.72, 0.76], [1.78, 0.8], [1.64, 0.99], [0.74, 0.98]], 0.36, WHITE, { x: s * 0.73, bevel: 0.03 });
    k.box(0.22, 0.05, 0.75, CHAR, [s * 0.92, 0.42, 0.1]).bar([s * 0.74, 1.16, 0.6], [s * 0.72, 1.98, 0.38], 0.03, CHAR).bar([s * 0.76, 1.12, -0.32], [s * 0.74, 1.98, -0.36], 0.026, CHAR).bar([s * 0.76, 1.12, -1.74], [s * 0.74, 1.98, -1.72], 0.026, CHAR);
    k.bar([s * 0.8, 1.15, 0.58], [s * 0.98, 1.34, 0.62], 0.01, CHAR, 5).box(0.16, 0.12, 0.04, CHAR, [s * 1.02, 1.38, 0.62]).box(0.13, 0.09, 0.01, 0x9db4bf, [s * 1.02, 1.38, 0.596]);
    // Two round lights in front, indicators, tail lights.
    k.drum(0.14, 0.05, STEEL, [s * 0.41, 0.93, 1.74], 'z').round('head', 0.115, 0.05, [s * 0.41, 0.93, 1.76]).lamp('amber', 0.12, 0.06, 0.05, [s * 0.74, 0.93, 1.71], false).lamp('tail', 0.1, 0.16, 0.05, [s * 0.74, 0.8, -1.85]);
    k.wheel(s * 0.76, r, fz, r, 0.24, { rim: 0xe9ecef, spokes: 5, hub: RED, knobs: true }).wheel(s * 0.76, r, bz, r, 0.24, { rim: 0xe9ecef, spokes: 5, hub: RED, knobs: true });
    // The two front seats and a bench along each side behind.
    k.box(0.5, 0.14, 0.46, SEAT, [s * 0.4, 0.75, -0.02], undefined, 0.05, 2).box(0.5, 0.56, 0.12, SEAT, [s * 0.4, 1.06, -0.28], [-0.14, 0, 0], 0.05, 2).box(0.34, 0.12, 1.2, SEAT, [s * 0.56, 0.95, -1.12], undefined, 0.04).lamp('red', 0.09, 0.05, 0.04, [s * 0.2, 0.78, 1.77]);
    k.box(0.1, 0.03, 0.18, STEEL, [s * 0.45, 1.215, 0.95]);
  });
  // Bonnet, grille with five wide bars, bumper, tow hooks.
  k.side([[0.52, 0.62], [1.7, 0.62], [1.72, 1.1], [1.6, 1.17], [0.52, 1.2]], 1.16, WHITE, { bevel: 0.06 }).box(0.52, 0.3, 0.04, CHAR, [0, 0.93, 1.72]);
  for (let i = 0; i < 5; i++) k.box(0.48, 0.028, 0.03, STEEL, [0, 0.82 + i * 0.055, 1.745], undefined, 0.008);
  k.box(1.72, 0.17, 0.16, CHAR, [0, 0.55, 1.88], undefined, 0.05, 2).box(1.5, 0.16, 0.12, CHAR, [0, 0.55, -1.9], undefined, 0.04);
  k.bar([-0.5, 0.6, 1.94], [-0.5, 1.08, 1.92], 0.026, CHAR).bar([0.5, 0.6, 1.94], [0.5, 1.08, 1.92], 0.026, CHAR).bar([-0.5, 1.08, 1.92], [0.5, 1.08, 1.92], 0.026, CHAR);
  // Back door with the spare wheel, dashboard, steering wheel on the right.
  k.box(1.6, 0.62, 0.08, WHITE, [0, 0.84, -1.82]).wheel(0.02, 0.98, -1.98, 0.36, 0.22, { rim: 0xe9ecef, spokes: 5, hub: RED, axis: 'z' });
  k.box(1.5, 0.24, 0.24, CHAR, [0, 1.12, 0.5], undefined, 0.05).add(new THREE.TorusGeometry(0.17, 0.018, 6, 20), RUBBER, [-0.4, 1.2, 0.3], [-0.5, 0, 0]);
  // Windscreen and roof.
  k.bar([-0.74, 1.2, 0.59], [0.74, 1.2, 0.59], 0.026, CHAR).glass([[0.72, 1.2, 0.58], [0.7, 1.95, 0.39], [-0.7, 1.95, 0.39], [-0.72, 1.2, 0.58]]);
  k.box(1.66, 0.1, 2.34, WHITE, [0, 2.03, -0.7], undefined, 0.045, 2).box(1.5, 0.17, 0.05, BLUE, [0, 2.0, 0.47], undefined, 0.02);
  k.sign(1.42, 0.14, [0, 2.0, 0.497], [0, 0, 0], text('KURNOOL POLICE', '#ffffff', { fill: 1.1 }));
  k.signs(1.42, 0.17, 0.849, 1.03, -1.06, text('KURNOOL POLICE', '#16367a', { fill: 1.15 }));
  both((s) => k.box(0.012, 0.035, 0.6, BLUE, [s * 0.85, 0.7, 0.12], undefined, 0.005).box(0.012, 0.03, 0.6, RED, [s * 0.85, 0.655, 0.12], undefined, 0.005));
  // Light bar and the old loudspeaker.
  k.box(1.1, 0.05, 0.2, CHAR, [0, 2.1, 0.18]).lamp('red', 0.42, 0.13, 0.17, [0.29, 2.18, 0.18]).lamp('blue', 0.42, 0.13, 0.17, [-0.29, 2.18, 0.18]).box(0.14, 0.12, 0.17, WHITE, [0, 2.175, 0.18]);
  k.drum(0.12, 0.2, STEEL, [0.42, 2.22, -0.32], 'z', 0.04).drum(0.045, 0.14, CHAR, [0.42, 2.22, -0.47], 'z').box(0.05, 0.12, 0.05, CHAR, [0.42, 2.12, -0.4]).bar([-0.7, 2.06, -1.75], [-0.72, 3.0, -1.95], 0.008, CHAR, 5);
  k.sign(0.5, 0.15, [0, 0.55, 1.963], [0, 0, 0], plate('AP 21 COPS')).sign(0.42, 0.13, [-0.52, 0.56, -1.963], [0, Math.PI, 0], plate('AP 21 COPS')).sign(0.5, 0.1, [-0.5, 1.07, -1.864], [0, Math.PI, 0], text('POLICE', '#16367a', { fill: 1.1 }));
  const g = k.done('White jeep');
  g.userData.seats = [[-0.4, 0.84, -0.06], [0.4, 0.84, -0.06], [-0.4, 1.02, -0.95], [0.4, 1.02, -0.95]];
  return g;
}

/** 4 stars: the black team's big car. */
export function blackSuv(): THREE.Group {
  const k = new Kit(), r = 0.43, fz = 1.5, bz = -1.42, y0 = 0.52, INK = 0x2b2e36, TRIM = 0x4a505b, arches = [{ z: bz, y: r, r: 0.54 }, { z: fz, y: r, r: 0.54 }];
  k.box(1.6, 0.2, 4.4, CHAR, [0, 0.46, 0]).side([[-2.4, y0], [2.36, y0], [2.46, 0.72], [2.45, 1.12], [2.3, 1.24], [1.06, 1.33], [-2.36, 1.33], [-2.46, 1.1]], 1.98, INK, { bevel: 0.08, arches, lean: [1.0, 1.4, 0.03] });
  // Dark windows all round, with the roof and posts over them.
  const lean: [number, number, number] = [1.3, 1.98, 0.13];
  k.side([[1.1, 1.28], [0.42, 1.93], [-2.16, 1.93], [-2.36, 1.28]].reverse() as [number, number][], 1.84, 0x16222d, { bevel: 0.05, lean }).side([[0.52, 1.88], [0.34, 1.99], [-2.1, 1.99], [-2.24, 1.88]].reverse() as [number, number][], 1.88, INK, { bevel: 0.05, lean });
  both((s) => {
    for (const [a, b] of [[1.12, 0.45], [-0.12, -0.12], [-1.12, -1.12], [-2.3, -2.12]]) k.bar([s * 0.925, 1.3, a], [s * 0.812, 1.92, b], 0.034, INK, 6);
    k.flare(s * 0.98, fz, r, 0.54, y0, TRIM, 0.1).flare(s * 0.98, bz, r, 0.54, y0, TRIM, 0.1).box(0.2, 0.06, 1.75, TRIM, [s * 1.02, 0.44, 0.04], undefined, 0.02);
    k.wheel(s * 0.87, r, fz, r, 0.3, { rim: 0x5a616b, spokes: 6, hub: 0x8b929c }).wheel(s * 0.87, r, bz, r, 0.3, { rim: 0x5a616b, spokes: 6, hub: 0x8b929c });
    // Door edges and handles.
    for (const z of [0.86, -0.12, -0.98]) k.box(0.012, 0.66, 0.014, 0x08090b, [s * 0.988, 0.94, z], undefined, 0.004);
    for (const z of [0.02, -0.86]) k.box(0.03, 0.035, 0.17, TRIM, [s * 0.985, 1.2, z], undefined, 0.012);
    k.box(0.2, 0.15, 0.11, INK, [s * 1.06, 1.42, 0.82], undefined, 0.04, 2).box(0.17, 0.11, 0.01, 0x8ea6b2, [s * 1.06, 1.42, 0.763]).bar([s * 0.72, 2.03, 0.1], [s * 0.72, 2.03, -1.95], 0.02, TRIM);
    // Thin lights in front, tall ones behind.
    k.box(0.44, 0.17, 0.05, 0x08090b, [s * 0.7, 1.05, 2.435], undefined, 0.02).lamp('head', 0.36, 0.045, 0.03, [s * 0.7, 1.09, 2.462]).lamp('head', 0.1, 0.055, 0.03, [s * 0.6, 1.02, 2.462], false).lamp('head', 0.1, 0.055, 0.03, [s * 0.76, 1.02, 2.462], false).lamp('tail', 0.12, 0.42, 0.04, [s * 0.84, 1.02, -2.45]);
    k.lamp(s > 0 ? 'red' : 'blue', 0.16, 0.06, 0.03, [s * 0.27, 0.97, 2.475]).lamp(s > 0 ? 'red' : 'blue', 0.03, 0.05, 0.3, [s * 1.0, 0.62, 0.62], false);
    k.box(0.02, 0.028, 1.9, RED, [s * 0.99, 0.72, -0.05], undefined, 0.006).box(0.02, 0.028, 1.9, 0x2f62d8, [s * 0.99, 0.685, -0.05], undefined, 0.006);
  });
  // Grille, push bar, bonnet scoop.
  k.box(0.94, 0.3, 0.04, 0x08090b, [0, 1.02, 2.445], undefined, 0.02);
  for (let i = 0; i < 4; i++) k.box(0.9, 0.018, 0.02, TRIM, [0, 0.92 + i * 0.068, 2.468], undefined, 0.006);
  k.box(2.0, 0.22, 0.2, TRIM, [0, 0.62, 2.45], undefined, 0.07, 2).box(2.0, 0.22, 0.18, TRIM, [0, 0.62, -2.44], undefined, 0.07, 2);
  both((s) => k.box(0.08, 0.6, 0.09, CHAR, [s * 0.42, 0.88, 2.6], undefined, 0.025));
  k.bar([-0.72, 1.14, 2.6], [0.72, 1.14, 2.6], 0.035, CHAR).bar([-0.72, 0.8, 2.62], [0.72, 0.8, 2.62], 0.035, CHAR);
  k.box(0.7, 0.07, 0.62, INK, [0, 1.3, 1.62], [0.075, 0, 0], 0.03, 2).box(0.6, 0.04, 0.04, 0x08090b, [0, 1.3, 1.94]);
  // Low light bar, aerials.
  k.box(1.36, 0.045, 0.24, CHAR, [0, 2.02, 0.12]).lamp('red', 0.56, 0.085, 0.2, [0.37, 2.08, 0.12]).lamp('blue', 0.56, 0.085, 0.2, [-0.37, 2.08, 0.12]).lamp('head', 0.14, 0.07, 0.19, [0, 2.075, 0.12], false);
  k.bar([0.5, 2.0, -1.8], [0.5, 2.62, -1.95], 0.007, CHAR, 5).bar([-0.5, 2.0, -1.8], [-0.5, 2.36, -1.9], 0.007, CHAR, 5).box(0.18, 0.09, 0.3, INK, [0, 2.03, -1.6], undefined, 0.04);
  k.signs(1.86, 0.3, 0.996, 0.96, -0.06, text('KURNOOL POLICE', '#f4f5f2', { fill: 1.2 }), 0.02);
  k.sign(0.86, 0.13, [0, 1.17, -2.445], [0.0, Math.PI, 0], text('KURNOOL POLICE', '#f4f5f2', { fill: 1.1 })).sign(0.95, 0.24, [0, 1.262, 2.1], [-1.498, 0, 0], text('POLICE', '#f4f5f2', { fill: 1.0 }));
  k.sign(0.5, 0.15, [0, 0.62, 2.556], [0, 0, 0], plate('AP 21 BLK4')).sign(0.5, 0.15, [0, 0.86, -2.47], [0, Math.PI, 0], plate('AP 21 BLK4'));
  k.sign(0.75, 0.5, [0, 2.0, -0.85], [-FLAT, 0, 0], text('K4', '#f4f5f2'));
  return k.done('Black SUV');
}

/** 5 stars: slow and strong. Blocks the road; four officers get out at the back. */
export function armouredVan(open = true): THREE.Group {
  const k = new Kit(), r = 0.55, fz = 1.95, bz = -1.75, y0 = 0.72, SKIN = 0x2b313c, PLATE = 0x39414e, TRIM = 0x15181d, arches = [{ z: bz, y: r, r: 0.68 }, { z: fz, y: r, r: 0.68 }];
  const lean: [number, number, number] = [1.5, 2.75, 0.13];
  k.box(1.7, 0.3, 5.9, TRIM, [0, 0.62, -0.05]);
  k.side([[-3.05, y0], [2.95, y0], [3.1, 1.0], [3.02, 1.42], [2.35, 1.72], [1.72, 2.5], [1.42, 2.7], [-2.95, 2.7], [-3.1, 2.5]], 2.36, SKIN, { bevel: 0.09, arches, lean });
  both((s) => {
    const x = (y: number): number => 1.18 * (1 - 0.13 * THREE.MathUtils.clamp((y - 1.5) / 1.25, 0, 1)), tilt = Math.atan((1.18 * 0.13) / 1.25);
    k.flare(s * 1.17, fz, r, 0.68, y0, TRIM, 0.12, 0.09).flare(s * 1.17, bz, r, 0.68, y0, TRIM, 0.12, 0.09).box(0.26, 0.07, 1.9, TRIM, [s * 1.2, 0.56, 0.1], undefined, 0.02);
    k.wheel(s * 1.02, r, fz, r, 0.38, { rim: 0x59616e, spokes: 8, hub: 0x8b929c, knobs: true }).wheel(s * 1.02, r, bz, r, 0.38, { rim: 0x59616e, spokes: 8, hub: 0x8b929c, knobs: true });
    // Cab door with a small thick window, bolted plates and barred windows along the side.
    k.box(0.05, 0.92, 0.95, PLATE, [s * (x(1.45) + 0.005), 1.42, 1.02], undefined, 0.02).box(0.05, 0.4, 0.62, TRIM, [s * (x(2.12) + 0.006), 2.12, 1.02], [0, 0, s * tilt], 0.02).box(0.04, 0.27, 0.48, 0x5c7f90, [s * (x(2.12) + 0.022), 2.12, 1.02], [0, 0, s * tilt], 0.02).box(0.05, 0.05, 0.2, STEEL, [s * (x(1.45) + 0.045), 1.62, 0.7], undefined, 0.015);
    for (const z of [0.05, -0.85, -1.75, -2.6]) {
      k.box(0.05, 0.34, 0.5, TRIM, [s * (x(2.16) + 0.006), 2.16, z], [0, 0, s * tilt], 0.02).box(0.04, 0.2, 0.36, 0x5c7f90, [s * (x(2.16) + 0.02), 2.16, z], [0, 0, s * tilt], 0.02);
      for (const d of [-0.1, 0, 0.1]) k.box(0.03, 0.24, 0.022, STEEL, [s * (x(2.16) + 0.042), 2.16, z + d], [0, 0, s * tilt], 0.008);
    }
    for (let z = -2.9; z < 0.6; z += 0.29) k.drum(0.022, 0.03, 0x59616e, [s * (x(1.0) + 0.004), 1.24, z], 'x', undefined, 6).drum(0.022, 0.03, 0x59616e, [s * (x(1.86) + 0.004), 1.86, z], 'x', undefined, 6);
    k.box(0.016, 0.045, 3.5, RED, [s * (x(1) + 0.002), 1.33, -1.2], undefined, 0.006).box(0.016, 0.045, 3.5, 0x2f62d8, [s * (x(1) + 0.002), 1.275, -1.2], undefined, 0.006);
    // Mirrors, caged lights, corner lamps.
    k.bar([s * 1.12, 1.85, 1.75], [s * 1.36, 1.95, 1.95], 0.018, TRIM).box(0.15, 0.32, 0.07, TRIM, [s * 1.4, 1.95, 1.97], undefined, 0.02).box(0.12, 0.27, 0.01, 0x8ea6b2, [s * 1.4, 1.95, 1.932]);
    k.drum(0.17, 0.08, TRIM, [s * 0.82, 1.2, 3.06], 'z').round('head', 0.135, 0.05, [s * 0.82, 1.2, 3.1]);
    for (const d of [-0.06, 0.06]) k.box(0.02, 0.3, 0.02, TRIM, [s * 0.82 + d, 1.2, 3.14], undefined, 0.006);
    k.lamp(s > 0 ? 'red' : 'blue', 0.24, 0.09, 0.05, [s * 0.36, 1.27, 3.07]).lamp('tail', 0.12, 0.26, 0.05, [s * 0.98, 1.1, -3.1]).lamp(s > 0 ? 'red' : 'blue', 0.2, 0.08, 0.06, [s * 0.8, 2.6, -3.03]);
    // Windscreen in two thick panes.
    k.box(0.84, 0.62, 0.06, TRIM, [s * 0.47, 2.09, 2.06], [-0.68, 0, 0], 0.03).box(0.72, 0.48, 0.04, 0x5c7f90, [s * 0.47, 2.105, 2.085], [-0.68, 0, 0], 0.03);
  });
  // The ram, striped yellow.
  k.side([[3.05, 0.42], [3.42, 0.42], [3.5, 0.62], [3.3, 1.0], [3.05, 1.0]], 2.3, TRIM, { bevel: 0.04 });
  k.sign(2.2, 0.3, [0, 0.815, 3.418], [-0.485, 0, 0], (g, w, h) => { g.fillStyle = '#f2b920'; g.fillRect(0, 0, w, h); g.fillStyle = '#15181d'; for (let x = -h; x < w; x += h * 1.1) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h * 0.55, h); g.lineTo(x + h * 1.15, 0); g.lineTo(x + h * 0.6, 0); g.fill(); } });
  k.box(0.9, 0.2, 0.04, TRIM, [0, 1.12, 3.08], undefined, 0.02);
  for (let i = 0; i < 3; i++) k.box(0.84, 0.022, 0.03, 0x59616e, [0, 1.06 + i * 0.055, 3.1], undefined, 0.008);
  k.sign(1.5, 0.22, [0, 1.6, 2.68], [-1.16, 0, 0], text('KURNOOL POLICE', '#f4f5f2', { fill: 1.15 }));
  // Roof: light bar, searchlight, hatch, aerial.
  k.box(1.6, 0.07, 0.28, TRIM, [0, 2.74, 1.2]).lamp('red', 0.66, 0.16, 0.24, [0.42, 2.84, 1.2]).lamp('blue', 0.66, 0.16, 0.24, [-0.42, 2.84, 1.2]).drum(0.42, 0.09, PLATE, [0, 2.74, -0.2], 'y').box(0.3, 0.04, 0.06, STEEL, [0, 2.8, -0.2]);
  k.bar([0.6, 2.7, 0.55], [0.6, 2.95, 0.55], 0.03, TRIM).drum(0.15, 0.2, TRIM, [0.6, 3.02, 0.58], 'z', 0.1).round('head', 0.128, 0.02, [0.6, 3.02, 0.685]).bar([-0.75, 2.7, -2.5], [-0.75, 3.6, -2.7], 0.01, TRIM, 5);
  k.signs(3.1, 0.42, 1.187, 1.575, -1.25, text('KURNOOL POLICE', '#f4f5f2', { fill: 1.2 }), 0.02);
  k.sign(1.4, 0.9, [0, 2.705, -1.6], [-FLAT, 0, 0], text('K5', '#f4f5f2'));
  // The back: a doorway with red light inside, two doors swung out, a step.
  k.box(1.46, 1.5, 0.06, TRIM, [0, 1.75, -3.07], undefined, 0.02).box(1.72, 0.16, 0.34, TRIM, [0, 0.6, -3.22], undefined, 0.03);
  if (open) {
    k.box(1.3, 1.36, 0.02, 'inside', [0, 1.75, -3.1], undefined, 0.01).box(0.16, 0.1, 0.03, 'inside', [0, 2.38, -3.11]);
    k.glows.push({ at: new THREE.Vector3(0, 1.8, -3.3), kind: 'inside' });
    both((s) => { k.box(0.3, 0.42, 0.06, TRIM, [s * 0.48, 1.22, -3.11], undefined, 0.03).box(0.09, 1.5, 0.7, PLATE, [s * 0.83, 1.75, -3.44], [0, s * 0.35, 0], 0.03).box(0.1, 0.24, 0.32, 0x5c7f90, [s * 0.84, 2.15, -3.46], [0, s * 0.35, 0], 0.02); });
  } else both((s) => k.box(0.68, 1.42, 0.06, PLATE, [s * 0.36, 1.75, -3.1], undefined, 0.03).box(0.36, 0.22, 0.03, 0x5c7f90, [s * 0.36, 2.14, -3.14], undefined, 0.02));
  k.sign(0.56, 0.16, [0, 0.93, -3.115], [0, Math.PI, 0], plate('AP 21 BLK5'));
  return k.done('Armoured van');
}

/** What stands across the road from 3 stars on. */
export function barricade(): THREE.Group {
  const k = new Kit();
  both((s) => k.bar([s * 0.85, 0.08, 0.3], [s * 0.85, 1.1, 0], 0.028, 0xf2b920).bar([s * 0.85, 0.08, -0.3], [s * 0.85, 1.1, 0], 0.028, 0xf2b920).drum(0.08, 0.05, RUBBER, [s * 0.85, 0.08, 0.3]).drum(0.08, 0.05, RUBBER, [s * 0.85, 0.08, -0.3]).round(s > 0 ? 'red' : 'blue', 0.06, 0.1, [s * 0.7, 1.21, 0], 'y'));
  k.box(1.9, 0.66, 0.05, 0xf2b920, [0, 0.78, 0.03], undefined, 0.02).bar([-0.95, 1.13, 0], [0.95, 1.13, 0], 0.03, 0xf2b920).bar([-0.85, 0.3, 0], [0.85, 0.3, 0], 0.022, 0xf2b920);
  const draw = (g: CanvasRenderingContext2D, w: number, h: number): void => {
    g.fillStyle = '#c8232c';
    g.fillRect(0, 0, w, h * 0.42);
    g.save(); g.scale(1, 0.42); text('STOP', '#ffffff', { fill: 1 })(g, w, h); g.restore();
    g.save(); g.translate(0, h * 0.42); text('KURNOOL POLICE', '#16367a', { fill: 1.1 })(g, w, h * 0.58); g.restore();
  };
  k.sign(1.8, 0.6, [0, 0.78, 0.058], [0, 0, 0], draw).sign(1.8, 0.6, [0, 0.78, 0.002], [0, Math.PI, 0], draw);
  return k.done('Barricade');
}
export function cone(): THREE.Group {
  return new Kit().box(0.36, 0.04, 0.36, 0xd9541e, [0, 0.02, 0]).drum(0.03, 0.55, 0xe8622a, [0, 0.3, 0], 'y', 0.13).drum(0.068, 0.11, 0xf6f6f2, [0, 0.36, 0], 'y', 0.092).done('Cone');
}
