import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { playerMaterial } from '../player/playerModels';
import type { OnFootPlayer } from '../player/onFoot';

// What makes Sultan Bhai look like the boss: a bit taller than everyone, a maroon shawl over one
// shoulder, dark glasses, a thick moustache and gold chains. One extra mesh.

const SHAWL = 0x7c1f2c, GOLD = 0xe8b93e, BLACK = 0x16171c, HAIR = 0x241a20;
let cached: THREE.BufferGeometry | undefined;

function paint(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const c = new THREE.Color(colour), n = g.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

function outfit(): THREE.BufferGeometry {
  if (cached) return cached;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  const chain = (r: number, y: number): THREE.BufferGeometry => paint(new THREE.TorusGeometry(r, 0.016, 5, 14).scale(1, 1.25, 1).rotateX(-0.12).translate(0, y, 0.19), GOLD);
  const parts = [
    // the shawl: down the front, over the shoulder, down the back, with a gold edge
    box(0.19, 0.66, 0.05, 0.2, 1.13, 0.175, SHAWL), box(0.2, 0.05, 0.42, 0.2, 1.475, 0, SHAWL), box(0.19, 0.74, 0.05, 0.2, 1.1, -0.175, SHAWL),
    box(0.192, 0.05, 0.054, 0.2, 0.83, 0.175, GOLD), box(0.192, 0.05, 0.054, 0.2, 0.76, -0.175, GOLD),
    chain(0.1, 1.36), chain(0.075, 1.39),
    // glasses and moustache
    box(0.076, 0.048, 0.03, -0.05, 1.78, 0.172, BLACK), box(0.076, 0.048, 0.03, 0.05, 1.78, 0.172, BLACK), box(0.3, 0.014, 0.026, 0, 1.795, 0.166, BLACK),
    box(0.075, 0.03, 0.04, -0.036, 1.664, 0.172, HAIR), box(0.075, 0.03, 0.04, 0.036, 1.664, 0.172, HAIR), box(0.024, 0.05, 0.034, -0.076, 1.652, 0.162, HAIR), box(0.024, 0.05, 0.034, 0.076, 1.652, 0.162, HAIR),
  ];
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (!g) throw new Error('Could not merge the boss\'s clothes');
  return (cached = g);
}

export function dressBoss(fig: OnFootPlayer): void {
  fig.wear(new THREE.Mesh(outfit(), playerMaterial));
  fig.figure.scale.setScalar(1.12);
}

let cachedFlags: THREE.BufferGeometry | undefined;

/** His SUV: gold bars front and back, a gold stripe and two maroon flags on the bonnet. One extra mesh. */
export function dressSuv(mesh: THREE.Object3D): void {
  if (!cachedFlags) {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number): THREE.BufferGeometry => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
    const parts = [box(1.7, 0.12, 0.1, 0, 0.62, 2.22, GOLD), box(1.7, 0.12, 0.1, 0, 0.62, -2.22, GOLD)];
    for (const s of [-1, 1]) {
      parts.push(box(0.04, 0.04, 3.2, s * 0.99, 0.95, -0.1, GOLD));
      parts.push(box(0.035, 0.75, 0.035, s * 0.82, 1.42, 1.75, GOLD), box(0.02, 0.26, 0.42, s * 0.82, 1.64, 1.53, SHAWL));
    }
    const g = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    if (!g) throw new Error('Could not merge the boss\'s SUV flags');
    cachedFlags = g;
  }
  mesh.add(new THREE.Mesh(cachedFlags, playerMaterial));
}
