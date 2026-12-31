import * as THREE from 'three';
import { solid } from '../world/surfaces';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const skin = 0xbc825d;
const shadowSkin = 0x995c40;
const hair = 0x30242e;
const trousers = 0x36343a;
const leather = 0x594031;
const sole = 0x302821;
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
function facet(w: number, h: number, d: number, x: number, y: number, z: number, tint: number, taper = 1, open = false): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(1, taper, h, 8, 1, open)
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

function cuffColour(shirt: number): number {
  return new THREE.Color(shirt).lerp(new THREE.Color(0xf5e5d5), 0.12).getHex();
}

type Point = [number, number, number];
type ColouredFace = { points: Point[]; index: number[]; tint: number };

function colouredSurface(faces: ColouredFace[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  for (const face of faces) {
    const start = positions.length / 3;
    color.setHex(face.tint);
    for (const point of face.points) {
      positions.push(...point);
      colours.push(color.r, color.g, color.b);
    }
    for (const i of face.index) index.push(start + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(positions.length / 3 * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function surface(points: Point[], index: number[], tint: number): THREE.BufferGeometry {
  return colouredSurface([{ points, index, tint }]);
}

type FaceMark = [[number, number][], number];

function frontMarks(marks: FaceMark[], depth: (y: number) => number): THREE.BufferGeometry {
  return colouredSurface(marks.map(([outline, tint]) => {
    const index: number[] = [];
    for (let i = 1; i < outline.length - 1; i++) index.push(0, i, i + 1);
    return { points: outline.map(([x, y]) => [x, y, depth(y) + 0.001]), index, tint };
  }));
}

/** A decal made of triangles that follow the slope of a front face. */
function frontPatch(points: [number, number][], depth: (y: number) => number, tint: number): THREE.BufferGeometry {
  return frontMarks([[points, tint]], depth);
}

function boxFaces(w: number, h: number, d: number, x: number, y: number, z: number, tint: number): ColouredFace[] {
  const left = x - w / 2, right = x + w / 2;
  const bottom = y - h / 2, top = y + h / 2;
  const back = z - d / 2, front = z + d / 2;
  const corners: Point[] = [
    [left, bottom, back], [right, bottom, back], [right, top, back], [left, top, back],
    [left, bottom, front], [right, bottom, front], [right, top, front], [left, top, front],
  ];
  return [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [3, 7, 6, 2], [0, 1, 5, 4]]
    .map(face => ({ points: face.map(i => corners[i]), index: [0, 1, 2, 0, 2, 3], tint }));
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

function untuckedShirt(shirt: number): THREE.BufferGeometry {
  const g = facet(0.66, 0.635, 0.35, 0, 1.1425, 0, shirt, 0.85);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.83) continue;
    const centre = 1 - Math.abs(pos.getX(i)) / 0.33;
    const drop = 0.037 * centre * centre - 0.008;
    const scale = 1 - drop * 0.15 / (0.635 * 0.85);
    pos.setXYZ(i, pos.getX(i) * scale, pos.getY(i) - drop, pos.getZ(i) * scale);
  }
  g.computeVertexNormals();
  return g;
}

/** Skin and folded leather share the old foot envelope, from heel to toe. */
function sandal(w: number, h: number, d: number, x: number, y: number, z: number, includeSole = false): THREE.BufferGeometry {
  const left = x - w / 2, right = x + w / 2;
  const top = y + h / 2, side = y - h * 0.18;
  const strap = (start: number, end: number): ColouredFace => ({
    points: [
      [left, side, start], [left, top, start], [right, top, start], [right, side, start],
      [left, side, end], [left, top, end], [right, top, end], [right, side, end],
    ],
    index: [0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3],
    tint: leather,
  });
  const faces = [
    ...boxFaces(w - 0.003, h * 0.77, d, x, y + h * 0.085, z, skin),
    strap(z - d * 0.24, z - d * 0.09),
    strap(z + d * 0.13, z + d * 0.29),
  ];
  if (includeSole) faces.push(...boxFaces(w, 0.02, d, x, y - (h - 0.02) / 2, z, sole));
  return colouredSurface(faces);
}

/** Avatar torso in the standing model's space, with feet at y=0. */
function topParts(shirt: number, big: boolean): THREE.BufferGeometry[] {
  const trim = shirtAccent(shirt);
  const shirtDepth = (y: number): number => 0.175 * (0.85 + 0.15 * ((y - 0.825) / 0.635));
  const parts = [
    untuckedShirt(shirt),
    facet(0.51, 0.076, 0.216, 0, 0.815, 0, trousers),
    facet(0.16, 0.14, 0.15, 0, 1.525, 0, skin),
    frontPatch([[-0.012, 0.93], [0.012, 0.93], [0.012, 1.414], [-0.012, 1.414]], shirtDepth, trim),
    frontPatch([[-0.055, 1.382], [-0.018, 1.423], [-0.087, 1.451], [-0.128, 1.451]], shirtDepth, trim),
    frontPatch([[0.055, 1.382], [0.128, 1.451], [0.087, 1.451], [0.018, 1.423]], shirtDepth, trim),
  ];
  const faceScale = (y: number): number => 0.78 + 0.22 * ((y - 1.556) / 0.325);
  const faceDepth = (y: number): number => 0.166 * faceScale(y) + 0.006;
  const jaw = headRing(outline.map(() => 1.556), faceScale);
  const hairline = headRing([1.857, 1.898, 1.872, 1.61, 1.575, 1.575, 1.61, 1.829], faceScale);
  const crown = headRing([1.968, 1.991, 1.972, 1.955, 1.946, 1.940, 1.950, 1.956], () => 1.03);
  const top = headRing([1.997, 2.015, 2.006, 1.993, 1.982, 1.978, 1.981, 1.985], () => 0.80)
    .map(([x, y, z]): Point => [x + 0.027, y, z]);
  const noseDepth = faceDepth(1.715);
  const nose = surface([
    [-0.0235, 1.689, noseDepth - 0.009], [0.0235, 1.689, noseDepth - 0.009],
    [-0.013, 1.741, noseDepth - 0.009], [0.013, 1.741, noseDepth - 0.009],
    [-0.013, 1.701, noseDepth + 0.027], [0.013, 1.701, noseDepth + 0.027],
    [-0.009, 1.724, noseDepth + 0.013], [0.009, 1.724, noseDepth + 0.013],
  ], [4, 5, 7, 4, 7, 6, 0, 4, 6, 0, 6, 2, 5, 1, 3, 5, 3, 7,
    2, 6, 7, 2, 7, 3, 0, 1, 5, 0, 5, 4], skin);
  const head = [
    headBand([jaw, hairline], 'bottom', skin),
    headBand([hairline, crown, top], 'top', hair),
    nose,
    frontMarks([
      [[[-0.030, 1.637], [0.030, 1.637], [0.024, 1.645], [-0.024, 1.645]], 0x70453d],
      [[[-0.056, 1.657], [-0.026, 1.659], [0, 1.669], [-0.008, 1.681], [-0.036, 1.676]], hair],
      [[[0, 1.669], [0.026, 1.659], [0.056, 1.657], [0.036, 1.676], [0.008, 1.681]], hair],
    ], faceDepth),
  ];
  for (const side of [-1, 1]) {
    const x = side * 0.047;
    head.push(
      box(0.034, 0.082, 0.069, side * 0.157, 1.722, 0.026, shadowSkin),
      frontMarks([
        [[[x - 0.017, 1.767], [x + 0.017, 1.767], [x + 0.017, 1.788], [x - 0.017, 1.788]], 0x38272c],
        [[[x - 0.025, 1.805], [x + 0.023, 1.805], [x + 0.019, 1.815], [x - 0.022, 1.818]], hair],
      ], faceDepth),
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
      facet(0.17, 0.048, 0.215, 0, -0.257, 0, cuffColour(shirt)),
      // Both ends of the forearm sit inside the cuff or hand.
      facet(0.142, 0.285, 0.167, 0, -0.423, 0.009, skin, 0.79, true),
      box(0.127, 0.104, 0.144, 0, -0.607, 0.027, skin),
    ]);
    arms.set(shirt, g);
  }
  return g;
}

export function standingLeg(): THREE.BufferGeometry {
  leg ??= merge([
    facet(0.26, 0.67, 0.25, 0, -0.339, 0, trousers, 0.71),
    sandal(0.175, 0.116, 0.285, 0, -0.728, 0.035),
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
        facet(cabin ? 0.16 : 0.155, 0.17, cabin ? 0.54 : 0.53, x, cabin ? 0.0 : 0.88, cabin ? 0.24 : 0.0, trousers),
        box(0.139, cabin ? 0.23 : 0.46, 0.15, x, cabin ? -0.10 : 0.65, cabin ? 0.43 : 0.18, trousers),
        sandal(0.145, 0.095, 0.23, x, cabin ? -0.23 : 0.435, cabin ? 0.47 : 0.215, true),
      );
      const shoulder = side * (cabin ? 0.238 : 0.253);
      if (driving) {
        // Shoulder slopes down to the handlebar. Hands touch both grips.
        parts.push(
          colouredSurface([
            ...boxFaces(0.136, 0.152, 0.245, 0, 0, -0.0225, shirt),
            ...boxFaces(0.136, 0.152, 0.045, 0, 0, 0.1225, cuffColour(shirt)),
          ]).rotateX(0.52).translate(shoulder, 1.342, 0.012),
          box(0.116, 0.105, 0.36, 0, 0, 0, skin).rotateX(0.29).translate(shoulder, 1.186, 0.291),
          box(0.122, 0.093, 0.125, shoulder, 1.126, 0.506, skin),
        );
      } else {
        const y = cabin ? 0.25 : 1.09;
        parts.push(
          colouredSurface([
            ...boxFaces(0.126, 0.19, 0.15, shoulder, y + 0.14, -0.05, shirt),
            ...boxFaces(0.126, 0.04, 0.15, shoulder, y + 0.025, -0.05, cuffColour(shirt)),
          ]),
          box(0.109, 0.13, 0.31, shoulder, y - 0.034, 0.071, skin),
        );
      }
    }
    // A lower sitting pose fits the sedan roof and the auto's canvas canopy.
    if (pose === 'low cabin') for (const piece of parts) piece.scale(1, 0.72, 1).translate(0, -0.04, 0);
    g = merge(parts);
    seats.set(key, g);
  }
  return solid(new THREE.Mesh(g, playerMaterial));
}
