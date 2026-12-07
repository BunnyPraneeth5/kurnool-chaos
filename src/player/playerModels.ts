import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const skin = 0xbc825d;
const shadowSkin = 0x995c40;
const hair = 0x30242e;
const denim = 0x384665;
const shoes = 0x382d32;
const sole = 0x242027;
const chamfer = Math.cos(Math.PI / 8);
const color = new THREE.Color();

export const playerMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

function painted(geometry: THREE.BufferGeometry, tint: number): THREE.BufferGeometry {
  color.setHex(tint);
  const rgb = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
  return geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, tint: number): THREE.BufferGeometry {
  return painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint);
}

/** A clipped silhouette with eight flat sides. Height and ground-plane extents stay explicit. */
function facet(w: number, h: number, d: number, x: number, y: number, z: number, tint: number, taper = 1): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, taper, h, 8, 1)
    .rotateY(Math.PI / 8)
    .scale(w / (2 * chamfer), 1, d / (2 * chamfer))
    .translate(x, y, z);
  return painted(g, tint);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!geometry) throw new Error('Could not merge the player model');
  return geometry;
}

function shirtAccent(shirt: number): number {
  return new THREE.Color(shirt).multiplyScalar(0.66).getHex();
}

type Point = [number, number, number];

function surface(points: Point[], index: number[], tint: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(points.length * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return painted(g, tint);
}

/** A decal made of triangles that follow the slope of a front face. */
function frontPatch(points: [number, number][], depth: (y: number) => number, tint: number): THREE.BufferGeometry {
  const index: number[] = [];
  for (let i = 1; i < points.length - 1; i++) index.push(0, i, i + 1);
  return surface(points.map(([x, y]) => [x, y, depth(y) + 0.001]), index, tint);
}

const cut = Math.tan(Math.PI / 8);
const outline = [[-cut, 1], [cut, 1], [1, cut], [1, -cut], [cut, -1], [-cut, -1], [-1, -cut], [-1, cut]];

function headRing(heights: number[], scaleAt: (y: number) => number): Point[] {
  return outline.map(([x, z], i) => {
    const y = heights[i];
    const scale = scaleAt(y);
    return [x * 0.184 * scale, y, z * 0.166 * scale + 0.006];
  });
}

function headBand(rings: Point[][], cap: 'top' | 'bottom', tint: number): THREE.BufferGeometry {
  const index: number[] = [];
  const n = outline.length;
  for (let r = 1; r < rings.length; r++) {
    const lower = (r - 1) * n, upper = r * n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      index.push(lower + i, lower + j, upper + j, lower + i, upper + j, upper + i);
    }
  }
  const end = cap === 'top' ? (rings.length - 1) * n : 0;
  for (let i = 1; i < n - 1; i++) {
    if (cap === 'top') index.push(end, end + i, end + i + 1);
    else index.push(0, i + 1, i);
  }
  return surface(rings.flat(), index, tint);
}

/** Avatar torso in the standing model's space, with feet at y=0. */
function topParts(shirt: number, big: boolean): THREE.BufferGeometry[] {
  const trim = shirtAccent(shirt);
  const shirtDepth = (y: number): number => 0.175 * (0.85 + 0.15 * ((y - 0.825) / 0.635));
  const parts = [
    facet(0.66, 0.635, 0.35, 0, 1.1425, 0, shirt, 0.85),
    facet(0.51, 0.076, 0.216, 0, 0.815, 0, denim),
    facet(0.16, 0.14, 0.15, 0, 1.525, 0, skin),
    frontPatch([[-0.017, 1.20], [0.017, 1.20], [0.017, 1.414], [-0.017, 1.414]], shirtDepth, trim),
    frontPatch([[-0.055, 1.382], [-0.018, 1.423], [-0.087, 1.451], [-0.128, 1.451]], shirtDepth, trim),
    frontPatch([[0.055, 1.382], [0.128, 1.451], [0.087, 1.451], [0.018, 1.423]], shirtDepth, trim),
  ];
  const faceScale = (y: number): number => 0.78 + 0.22 * ((y - 1.556) / 0.325);
  const faceDepth = (y: number): number => 0.166 * faceScale(y) + 0.006;
  const jaw = headRing(outline.map(() => 1.556), faceScale);
  const hairline = headRing([1.884, 1.884, 1.86, 1.61, 1.575, 1.575, 1.61, 1.86], faceScale);
  const crown = headRing([1.957, 1.965, 1.97, 1.964, 1.951, 1.951, 1.960, 1.967], () => 1.03);
  const top = headRing(outline.map(() => 2.015), () => 0.83);
  const head = [
    headBand([jaw, hairline], 'bottom', skin),
    headBand([hairline, crown, top], 'top', hair),
    box(0.047, 0.052, 0.032, 0, 1.715, faceDepth(1.715) + 0.011, shadowSkin),
    frontPatch([[-0.044, 1.645], [0.044, 1.645], [0.044, 1.659], [-0.044, 1.659]], faceDepth, 0x70453d),
  ];
  for (const side of [-1, 1]) {
    const x = side * 0.047;
    head.push(
      box(0.034, 0.082, 0.069, side * 0.157, 1.722, 0.026, shadowSkin),
      frontPatch([[x - 0.017, 1.767], [x + 0.017, 1.767], [x + 0.017, 1.788], [x - 0.017, 1.788]], faceDepth, 0x38272c),
    );
  }
  // Grow the same head from its base, above the collar, by the existing cheat scale.
  if (big) for (const piece of head) piece.translate(0, -1.55, 0).scale(2.3, 2.3, 2.3).translate(0, 1.55, 0);
  return parts.concat(head);
}

const tops = new Map<string, THREE.BufferGeometry>();
const arms = new Map<number, THREE.BufferGeometry>();
let leg: THREE.BufferGeometry | undefined;

export function standingTorso(shirt: number, hip: number, big = false): THREE.BufferGeometry {
  const key = [shirt, hip, big].join(':');
  let g = tops.get(key);
  if (!g) {
    g = merge(topParts(shirt, big)).translate(0, -hip, 0);
    tops.set(key, g);
  }
  return g;
}

// The shoulder and wrist are in the existing rig's local space. The grip
// point at (0, -0.62, 0.05) stays inside the hand block.
export function standingArm(shirt: number): THREE.BufferGeometry {
  let g = arms.get(shirt);
  if (!g) {
    g = merge([
      facet(0.19, 0.27, 0.23, 0, -0.13, 0, shirt, 0.91),
      facet(0.17, 0.048, 0.215, 0, -0.257, 0, shirtAccent(shirt)),
      facet(0.142, 0.285, 0.167, 0, -0.423, 0.009, skin, 0.79),
      box(0.127, 0.104, 0.144, 0, -0.607, 0.027, skin),
    ]);
    arms.set(shirt, g);
  }
  return g;
}

export function standingLeg(): THREE.BufferGeometry {
  leg ??= merge([
    facet(0.26, 0.67, 0.25, 0, -0.339, 0, denim, 0.71),
    box(0.175, 0.116, 0.285, 0, -0.728, 0.035, shoes),
    box(0.183, 0.024, 0.295, 0, -0.788, 0.037, sole),
  ]);
  return leg;
}

type SeatedPose = 'driver' | 'pillion' | 'cabin' | 'low cabin';
const seats = new Map<string, THREE.BufferGeometry>();

/** Same clothes, head and skin as the walking avatar, baked in one seated draw. */
export function seatedAvatar(shirt: number, pose: SeatedPose): THREE.Mesh {
  const key = pose + ':' + shirt;
  let g = seats.get(key);
  if (!g) {
    const cabin = pose === 'cabin' || pose === 'low cabin';
    const driving = pose === 'driver';
    const parts = topParts(shirt, false);
    for (const piece of parts) {
      piece.scale(0.75, cabin ? 0.68 : 0.92, 0.83)
        .translate(0, cabin ? -0.245 : 0.100, cabin ? -0.026 : -0.16);
    }
    for (const side of [-1, 1]) {
      const x = side * (cabin ? 0.115 : 0.217);
      parts.push(
        facet(cabin ? 0.16 : 0.155, 0.17, cabin ? 0.54 : 0.53, x, cabin ? 0.0 : 0.88, cabin ? 0.24 : 0.0, denim),
        box(0.139, cabin ? 0.23 : 0.46, 0.15, x, cabin ? -0.10 : 0.65, cabin ? 0.43 : 0.18, denim),
        box(0.145, 0.095, 0.23, x, cabin ? -0.23 : 0.435, cabin ? 0.47 : 0.215, shoes),
      );
      const shoulder = side * (cabin ? 0.238 : 0.253);
      if (driving) {
        // Shoulder slopes down to the handlebar. Hands touch both grips.
        parts.push(
          box(0.136, 0.152, 0.29, 0, 0, 0, shirt).rotateX(0.52).translate(shoulder, 1.342, 0.012),
          box(0.116, 0.105, 0.36, 0, 0, 0, skin).rotateX(0.29).translate(shoulder, 1.186, 0.291),
          box(0.122, 0.093, 0.125, shoulder, 1.126, 0.506, skin),
        );
      } else {
        const y = cabin ? 0.25 : 1.09;
        parts.push(
          box(0.126, 0.23, 0.15, shoulder, y + 0.12, -0.05, shirt),
          box(0.109, 0.13, 0.31, shoulder, y - 0.034, 0.071, skin),
        );
      }
    }
    // A lower sitting pose fits the sedan roof and the auto's canvas canopy.
    if (pose === 'low cabin') for (const piece of parts) piece.scale(1, 0.72, 1).translate(0, -0.04, 0);
    g = merge(parts);
    seats.set(key, g);
  }
  return new THREE.Mesh(g, playerMaterial);
}
