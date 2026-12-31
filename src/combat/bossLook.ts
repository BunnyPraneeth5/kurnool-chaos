import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { playerMaterial } from '../player/playerModels';

// Sultan Bhai himself is the 'boss' design in src/people. This is what makes his SUV his.

const SHAWL = 0x7c1f2c, GOLD = 0xe8b93e;
function paint(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const c = new THREE.Color(colour), n = g.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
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
