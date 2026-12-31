import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BONE } from './rig';
import { ball, loft, tube, type Ring } from './shapes';

// Helmets for the police (A.15b): they take the place of the cap on a finished design.

const ring = (y: number, w: number, d: number, z = -0.02): Ring => ({ y, w, d, z });

/** Take off what a person wears above `line`, and put these shapes on the head. */
function rehat(g: THREE.BufferGeometry, line: number, hat: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const p = g.attributes.position, old = g.index!, keep: number[] = [];
  for (let i = 0; i < old.count; i += 3) {
    const v = [old.getX(i), old.getX(i + 1), old.getX(i + 2)];
    if (!v.every((k) => p.getY(k) > line)) keep.push(...v);
  }
  g.setIndex(keep);
  for (const q of hat) {
    const n = q.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      si[i * 4] = BONE.head;
      sw[i * 4] = 1;
    }
    q.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    q.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    for (const name of Object.keys(q.attributes)) if (!(name in g.attributes)) q.deleteAttribute(name);
  }
  const out = mergeGeometries([g, ...hat]);
  if (!out) throw new Error('Could not put the helmet on');
  for (const q of [g, ...hat]) q.dispose();
  return out;
}

/** The bike officers' white helmet, with a red and a blue band. */
export function ridingHelmet(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const HAT = 0xf2f3f4, STRAP = 0x16181c;
  return rehat(g, 1.835, [
    loft([ring(1.755, 0.462, 0.49, -0.03), ring(1.84, 0.482, 0.51), ring(1.95, 0.45, 0.475), ring(2.03, 0.33, 0.35), ring(2.07, 0.14, 0.15)], [HAT, 0xdfe2e6], { seg: 26, steps: 13 }),
    loft([ring(1.6, 0.45, 0.3, -0.11), ring(1.68, 0.462, 0.33, -0.1), ring(1.78, 0.466, 0.36, -0.09)], HAT, { seg: 26, steps: 5, open: 'both' }),
    loft([ring(1.845, 0.49, 0.518), ring(1.875, 0.488, 0.516)], 0xc8232c, { seg: 26, steps: 2, open: 'both' }),
    loft([ring(1.875, 0.49, 0.517), ring(1.915, 0.48, 0.508)], 0x1b3f8f, { seg: 26, steps: 2, open: 'both' }),
    ball([0, 1.835, 0.225], [0.36, 0.03, 0.17], STRAP, 14, [0.25, 0, 0]),
    tube([[0.222, 1.72, -0.02, 0.02, 0.012], [0.17, 1.56, 0.03, 0.02, 0.012], [0, 1.485, 0.085, 0.02, 0.012], [-0.17, 1.56, 0.03, 0.02, 0.012], [-0.222, 1.72, -0.02, 0.02, 0.012]], STRAP, { seg: 6, steps: 12 }),
  ]);
}

/** The black team's: hard and round, with a rim, ear guards, a rail on each side and big goggles in front. */
export function blackHelmet(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const SHELL = 0x3a3f49, DARK = 0x15171b;
  return rehat(g, 1.83, [
    loft([ring(1.812, 0.5, 0.52), ring(1.88, 0.5, 0.525), ring(1.97, 0.452, 0.48), ring(2.045, 0.33, 0.355), ring(2.085, 0.14, 0.15)], [0x4a505c, SHELL], { seg: 28, steps: 13 }),
    loft([ring(1.8, 0.525, 0.55, -0.015), ring(1.822, 0.525, 0.55, -0.015)], DARK, { seg: 28, steps: 2 }),
    loft([ring(1.6, 0.44, 0.27, -0.125), ring(1.7, 0.478, 0.34, -0.1), ring(1.81, 0.5, 0.38, -0.09)], SHELL, { seg: 26, steps: 6, open: 'both' }),
    ...[1, -1].flatMap((s) => [
      ball([s * 0.232, 1.7, 0.0], [0.07, 0.15, 0.13], DARK, 11),
      ball([s * 0.25, 1.9, -0.02], [0.03, 0.035, 0.26], DARK, 9),
      ball([s * 0.07, 1.9, 0.236], [0.17, 0.115, 0.075], DARK, 13, [-0.2, s * 0.24, 0]),
      ball([s * 0.07, 1.903, 0.256], [0.135, 0.082, 0.06], [0x7cc4d8, 0x255a70], 13, [-0.2, s * 0.24, 0]),
      tube([[s * 0.15, 1.9, 0.2, 0.045, 0.014], [s * 0.232, 1.895, 0.08, 0.045, 0.014], [s * 0.252, 1.89, -0.06, 0.045, 0.014]], DARK, { seg: 6, steps: 6, side: [0, 1, 0] }),
      tube([[s * 0.222, 1.68, 0.03, 0.02, 0.012], [s * 0.17, 1.56, 0.06, 0.02, 0.012], [0, 1.487, 0.09, 0.02, 0.012]], DARK, { seg: 6, steps: 8 }),
    ]),
  ]);
}
