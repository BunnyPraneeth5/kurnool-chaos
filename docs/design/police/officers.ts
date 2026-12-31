// The officers for the samples: the game's own police people, with new gear in their hands.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Person, seated, shapesOf, type Look, type SeatPose } from '../../../src/people/figure';
import type { Doing } from '../../../src/people/motion';
import { BONE } from '../../../src/people/rig';
import { ball, loft, tube } from '../../../src/people/shapes';
import { Kit, text } from './kit';

export const CONSTABLE: Look = { who: 'constable' }, INSPECTOR: Look = { who: 'inspector', dress: { armed: true } }, BLACK: Look = { who: 'commando', dress: { armed: true, shaved: true } }, WITH_LATHI: Look = { who: 'constable', dress: { armed: true } };
/** The constable again, with a white riding helmet in place of the cap. */
export const RIDER: Look = { who: 'constable', dress: { armed: true, shaved: true } };

/** Take off what a person wears above `line`, and put these shapes on the head. */
function rehat(look: Look, line: number, hat: THREE.BufferGeometry[]): void {
  const { design } = shapesOf(look), g = design.geometry, p = g.attributes.position, old = g.index!, keep: number[] = [];
  for (let i = 0; i < old.count; i += 3) { const v = [0, 1, 2].map((k) => old.getX(i + k)); if (!v.every((k) => p.getY(k) > line)) keep.push(...v); }
  g.setIndex(keep);
  for (const q of hat) {
    const n = q.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { si[i * 4] = BONE.head; sw[i * 4] = 1; }
    q.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    q.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    q.deleteAttribute('part');
  }
  design.geometry = mergeGeometries([g, ...hat])!;
}
let made = false;
export function makeHats(): void {
  if (made) return;
  made = true;
  const HAT = 0xf2f3f4, STRAP = 0x16181c, ring = (y: number, w: number, d: number, z = -0.02): { y: number; w: number; d: number; z: number } => ({ y, w, d, z });
  rehat(RIDER, 1.835, [
    loft([ring(1.755, 0.462, 0.49, -0.03), ring(1.84, 0.482, 0.51), ring(1.95, 0.45, 0.475), ring(2.03, 0.33, 0.35), ring(2.07, 0.14, 0.15)], [HAT, 0xdfe2e6], { seg: 26, steps: 13 }),
    loft([ring(1.6, 0.45, 0.3, -0.11), ring(1.68, 0.462, 0.33, -0.1), ring(1.78, 0.466, 0.36, -0.09)], HAT, { seg: 26, steps: 5, open: 'both' }),
    loft([ring(1.845, 0.49, 0.518), ring(1.875, 0.488, 0.516)], 0xc8232c, { seg: 26, steps: 2, open: 'both' }), loft([ring(1.875, 0.49, 0.517), ring(1.915, 0.48, 0.508)], 0x1b3f8f, { seg: 26, steps: 2, open: 'both' }),
    ball([0, 1.835, 0.225], [0.36, 0.03, 0.17], STRAP, 14, [0.25, 0, 0]), tube([[0.222, 1.72, -0.02, 0.02, 0.012], [0.17, 1.56, 0.03, 0.02, 0.012], [0, 1.485, 0.085, 0.02, 0.012], [-0.17, 1.56, 0.03, 0.02, 0.012], [-0.222, 1.72, -0.02, 0.02, 0.012]], STRAP, { seg: 6, steps: 12 }),
  ]);
  // The black team: a hard round helmet with a rim, ear guards, a rail on each side and big goggles in front.
  const SHELL = 0x3a3f49, DARK = 0x15171b;
  rehat(BLACK, 1.83, [
    loft([ring(1.812, 0.5, 0.52, -0.02), ring(1.88, 0.5, 0.525), ring(1.97, 0.452, 0.48), ring(2.045, 0.33, 0.355), ring(2.085, 0.14, 0.15)], [0x4a505c, SHELL], { seg: 28, steps: 13 }),
    loft([ring(1.8, 0.525, 0.55, -0.015), ring(1.822, 0.525, 0.55, -0.015)], DARK, { seg: 28, steps: 2 }),
    loft([ring(1.6, 0.44, 0.27, -0.125), ring(1.7, 0.478, 0.34, -0.1), ring(1.81, 0.5, 0.38, -0.09)], SHELL, { seg: 26, steps: 6, open: 'both' }),
    ...[1, -1].flatMap((s) => [
      ball([s * 0.232, 1.7, 0.0], [0.07, 0.15, 0.13], DARK, 11), ball([s * 0.25, 1.9, -0.02], [0.03, 0.035, 0.26], DARK, 9),
      ball([s * 0.07, 1.9, 0.236], [0.17, 0.115, 0.075], DARK, 13, [-0.2, s * 0.24, 0]), ball([s * 0.07, 1.903, 0.256], [0.135, 0.082, 0.06], [0x7cc4d8, 0x255a70], 13, [-0.2, s * 0.24, 0]),
      tube([[s * 0.15, 1.9, 0.2, 0.045, 0.014], [s * 0.232, 1.895, 0.08, 0.045, 0.014], [s * 0.252, 1.89, -0.06, 0.045, 0.014]], DARK, { seg: 6, steps: 6, side: [0, 1, 0] }),
      tube([[s * 0.222, 1.68, 0.03, 0.02, 0.012], [s * 0.17, 1.56, 0.06, 0.02, 0.012], [0, 1.487, 0.09, 0.02, 0.012]], DARK, { seg: 6, steps: 8 }),
    ]),
  ]);
}

export type Gear = 'lathi' | 'pistol' | 'gun';
function gear(kind: Gear): THREE.Object3D {
  const k = new Kit();
  if (kind === 'lathi') k.bar([0, 0, -0.3], [0, 0, 1.2], 0.022, 0xb07a3c).bar([0, 0, -0.32], [0, 0, -0.24], 0.026, 0x3a2618).bar([0, 0, 1.12], [0, 0, 1.22], 0.026, 0x3a2618);
  if (kind === 'pistol') k.box(0.045, 0.14, 0.06, 0x2b2320, [0, 0.0, 0.0], [-0.2, 0, 0], 0.012).box(0.045, 0.06, 0.25, 0x23272e, [0, 0.085, 0.08], undefined, 0.012).box(0.02, 0.03, 0.06, 0x23272e, [0, 0.035, 0.07]);
  if (kind === 'gun') k.box(0.055, 0.13, 0.28, 0x1b1d22, [0, 0.0, -0.2], undefined, 0.025).box(0.065, 0.1, 0.4, 0x23262c, [0, 0.03, 0.12], undefined, 0.02).box(0.045, 0.2, 0.07, 0x15171b, [0, -0.09, 0.2], [0.25, 0, 0], 0.012).bar([0, 0.045, 0.3], [0, 0.045, 0.62], 0.018, 0x15171b).box(0.05, 0.06, 0.2, 0x3a404a, [0, 0.035, 0.38], undefined, 0.02).box(0.035, 0.05, 0.12, 0x15171b, [0, 0.11, 0.1], undefined, 0.012);
  return k.done(kind);
}
export interface Stand { look: Look; x: number; z: number; turn?: number; gear?: Gear; doing?: Doing; beat?: number; name?: string }
export function officer(o: Stand): THREE.Group {
  makeHats();
  const p = new Person(o.look, true), g = new THREE.Group(), doing = o.doing ?? { speed: 0, hold: o.gear === 'lathi' ? 'stick' : o.gear === 'gun' ? 'long' : o.gear === 'pistol' ? 'pistol' : 'none' };
  if (o.gear) p.rig.right.item.add(gear(o.gear));
  for (let i = 0; i < 70 + (o.beat ?? 0); i++) p.motion.update(1 / 60, doing);
  g.add(p.mesh);
  g.position.set(o.x, 0, o.z);
  g.rotation.y = o.turn ?? 0;
  g.name = o.name ?? p.name;
  return g;
}
/** Somebody in a seat of a vehicle. */
export function sit(car: THREE.Group, seat: number, look: Look, pose: SeatPose): void {
  makeHats();
  const m = seated(look, pose), at = (car.userData.seats as [number, number, number][])[seat];
  m.position.set(...at);
  car.add(m);
}
/** A tall see-through shield with the name on it; stands before its owner. */
export function shield(): THREE.Group {
  const k = new Kit(), g = k.group, bend = new THREE.CylinderGeometry(0.75, 0.75, 1.25, 14, 1, true, -0.42, 0.84).translate(0, 0, -0.75);
  const pane = new THREE.Mesh(bend, new THREE.MeshStandardMaterial({ color: 0x9fc0cc, transparent: true, opacity: 0.38, roughness: 0.15, side: THREE.DoubleSide }));
  pane.renderOrder = 3;
  g.add(pane);
  const edge = (s: number): number => Math.sin(0.42) * 0.75 * s, back = Math.cos(0.42) * 0.75 - 0.75;
  k.bar([edge(1), -0.62, back], [edge(1), 0.62, back], 0.018, 0x15171b).bar([edge(-1), -0.62, back], [edge(-1), 0.62, back], 0.018, 0x15171b);
  for (const y of [-0.62, 0.62]) k.bar([edge(-1), y, back], [0, y, 0], 0.018, 0x15171b).bar([edge(1), y, back], [0, y, 0], 0.018, 0x15171b);
  k.sign(0.54, 0.26, [0, 0.2, 0.012], [0, 0, 0], text(['KURNOOL', 'POLICE'], '#f4f5f2', { back: '#15171b', round: 0.12, fill: 0.95 }));
  return k.done('Shield');
}
