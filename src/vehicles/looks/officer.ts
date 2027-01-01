import * as THREE from 'three';
import { plate, text, type Kit } from '../../police/kit';
import { both } from './body';

// The round white car of a government officer, as in every old office yard (Hospital Side, step 1).
// Light version of the one in the pictures Bunny agreed. The Collector's own has a flag and a blue lamp.

const GLASS = 0x26343c, CHROME = 0xb9bfc4, R = 0.33, RED = 0xb3202a;

export function officerCar(k: Kit, words: string, flag = false): void {
  k.box(1.3, 0.2, 3.7, 0x24262a, [0, 0.36, 0], undefined, 0);
  k.side([[-2.02, 0.34], [2.02, 0.34], [2.08, 0.6], [1.98, 0.84], [1.5, 0.97], [0.75, 1.02], [-1.15, 1.02], [-1.75, 0.95], [-2.05, 0.74]], 1.56, 'paint', { bevel: 0.1, arches: [{ z: -1.24, y: R, r: 0.4 }, { z: 1.24, y: R, r: 0.4 }] });
  both((s) => {
    // Full round wings over the wheels.
    k.ball([0.5, 0.62, 1.35], 'paint', [s * 0.58, 0.78, 1.3], undefined, 15).ball([0.44, 0.56, 1.3], 'paint', [s * 0.6, 0.76, -1.28], undefined, 13);
    for (const z of [1.24, -1.24]) k.drum(R, 0.19, 0x1c1d21, [s * 0.7, R, z], 'x', undefined, 20).drum(R * 0.58, 0.02, CHROME, [s * 0.8, R, z], 'x', undefined, 14);
    k.drum(0.16, 0.14, CHROME, [s * 0.57, 0.83, 1.93], 'z', undefined, 14).drum(0.13, 0.04, 'head', [s * 0.57, 0.83, 2.01], 'z', undefined, 12).drum(0.055, 0.04, 'amber', [s * 0.57, 0.6, 2.09], 'z', undefined, 8);
    k.box(0.12, 0.2, 0.05, 'tail', [s * 0.62, 0.78, -2.02], undefined, 0).box(0.03, 0.04, 2.5, CHROME, [s * 0.79, 0.74, 0], undefined, 0);
    for (const z of [0.1, -0.78]) k.box(0.03, 0.03, 0.16, CHROME, [s * 0.795, 0.9, z], undefined, 0);
    for (const [z, x1, y1, z1, r] of [[-0.28, 0.6, 1.48, -0.28, 0.035], [0.72, 0.57, 1.46, 0.3, 0.035], [-1.2, 0.57, 1.46, -0.84, 0.06]]) k.bar([s * 0.69, 1, z], [s * x1, y1, z1], r, 'paint', 5);
    k.box(0.14, 0.1, 0.05, CHROME, [s * 0.86, 1.08, 0.66], undefined, 0);
  });
  // A high round bonnet, the boot, the windows and a round roof.
  k.ball([0.98, 0.42, 1.7], 'paint', [0, 0.93, 1.16], undefined, 17).ball([1.1, 0.4, 1.2], 'paint', [0, 0.88, -1.44], undefined, 14);
  k.side([[-1.22, 0.98], [0.76, 0.98], [0.3, 1.47], [-0.84, 1.47]], 1.4, GLASS, { bevel: 0.05, lean: [1, 1.5, 0.14] });
  k.ball([1.24, 0.3, 1.5], 'paint', [0, 1.47, -0.27], undefined, 19);
  k.box(0.66, 0.34, 0.06, 0x3a3d42, [0, 0.72, 2.06], undefined, 0);
  for (let i = 0; i < 4; i++) k.box(0.7, 0.03, 0.04, CHROME, [0, 0.6 + i * 0.08, 2.1], undefined, 0);
  for (const z of [2.17, -2.14]) k.bar([-0.78, 0.45, z], [0.78, 0.45, z], 0.06, CHROME, 7);
  const red = (s: string): ReturnType<typeof plate> => text(s, '#ffffff', { back: '#b3202a', fill: 0.78, round: 0 });
  k.sign(0.74, 0.17, [0, 0.46, 2.24], [0, 0, 0], RED, red(words)).sign(0.62, 0.15, [0, 0.62, -2.09], [0, Math.PI, 0], RED, red('GOVT OF KURNOOL'));
  if (!flag) return;
  k.bar([-0.62, 0.95, 1.72], [-0.62, 1.5, 1.72], 0.012, CHROME, 5);
  for (const [i, c] of [0xf2b632, 0xf7f3e6, 0x1f4694].entries()) k.add(new THREE.BoxGeometry(0.01, 0.08, 0.36), c, [-0.6, 1.44 - i * 0.08, 1.53], [0, 0.18, 0]);
  k.drum(0.07, 0.09, 0x2f62d0, [0, 1.66, -0.1], 'y', 0.09, 10);
}
