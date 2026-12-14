import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from './params';
import { seatedAvatar } from '../player/playerModels';
import { GARAGE_SIZE, garageGeometry, garageMaterial, type GarageId } from '../assets/garageVehicles';

// Original low-poly vehicle silhouettes. Each body is one
// merged mesh with vertex colours, shared between vehicles of the same type and colour.
// The nose points along +z.

type Shape = 'taper' | 'ring';
type Part = [w: number, h: number, d: number, x: number, y: number, z: number, color: number, shape?: Shape, pitch?: number, roll?: number];

const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const shadowMat = new THREE.MeshBasicMaterial({
  color: 0x140f24,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});

const GLASS = 0x212943;
const TYRE = 0x121217;
const LAMP = 0xfff2b8;
const TAIL = 0xeb241f;
const DARK = 0x23232b;
const TRIM = 0xe8e2d2;
const TAPER_X = 0.87;
const TAPER_Z = 0.84;

/** Left and right copies of a part at +x and -x. */
function pair(w: number, h: number, d: number, x: number, y: number, z: number, color: number): Part[] {
  return [
    [w, h, d, x, y, z, color],
    [w, h, d, -x, y, z, color],
  ];
}

/** Recess a narrow pillar into each sloping side of the glass band. */
function cabinPillars(width: number, height: number, y: number, z: number, color: number): Part[] {
  const run = width * (1 - TAPER_X) / 2;
  const x = width / 2 - run / 2;
  const roll = Math.atan2(run, height);
  return [-1, 1].map((side) => [
    0.026, Math.hypot(height, run), 0.12, x * side, y, z, color, undefined, 0, roll * side,
  ]);
}

function carParts(c: number): Part[] {
  const w = 1.9, len = 4.3;
  const wx = w / 2 - 0.05, wz = len * 0.31;
  return [
    [w, 0.65, len, 0, 0.675, 0, c, 'taper'],
    [0.58, 0.12, 0.05, 0, 0.75, 1.952, DARK, undefined, -0.487],
    [0.42, 0.1, 0.055, 0, 0.58, -2.04, TRIM, undefined, 0.487],
    [w * 0.96, 0.6, 2.52, 0, 1.3, -0.24, GLASS, 'taper'],
    [w * 0.86, 0.08, 1.94, 0, 1.64, -0.23, c],
    ...cabinPillars(w * 0.96, 0.6, 1.30, -0.44, c),
    ...pair(0.28, 0.7, 0.7, wx, 0.35, wz, TYRE),
    ...pair(0.28, 0.7, 0.7, wx, 0.35, -wz, TYRE),
    ...[-1, 1].map((side): Part => [0.40, 0.16, 0.055, w * 0.3 * side, 0.75, 1.953, LAMP, undefined, -0.487]),
    ...[-1, 1].map((side): Part => [0.40, 0.16, 0.055, w * 0.3 * side, 0.75, -1.953, TAIL, undefined, 0.487]),
  ];
}

/** Three wheels, open sides, a black canvas hood. */
function autoParts(c: number): Part[] {
  return [
    [1.4, 0.55, 1.9, 0, 0.7, -0.4, c], // passenger tub
    [1.03, 0.7, 0.75, 0, 0.75, 0.98, c, 'taper'], // front cowl
    [0.8, 0.68, 0.065, 0, 1.425, 1.15, GLASS, undefined, -0.20], // windscreen
    [1.42, 0.16, 2.35, 0, 1.84, -0.12, DARK, 'taper'],
    [0.59, 0.18, 0.31, 0, 0.48, 1.14, 0x26704a, 'taper'],
    [0.42, 0.10, 0.04, 0, 1.24, -1.37, 0xeecc76], // hood
    [1.4, 0.85, 0.12, 0, 1.36, -1.3, DARK], // back
    ...pair(0.08, 0.85, 0.08, 0.66, 1.36, 0.32, DARK),
    ...pair(0.08, 0.75, 0.08, 0.4, 1.42, 1.15, DARK),
    [1.2, 0.2, 0.4, 0, 1.05, -0.85, 0x6b3a2a], // seat
    [1.44, 0.1, 1.92, 0, 0.92, -0.4, 0x1d7a46], // green stripe
    [0.22, 0.55, 0.55, 0, 0.28, 1.05, TYRE],
    ...pair(0.22, 0.55, 0.55, 0.66, 0.28, -0.85, TYRE),
    [0.28, 0.18, 0.08, 0, 0.9, 1.33, LAMP, undefined, -0.085],
    ...pair(0.18, 0.14, 0.06, 0.55, 0.75, -1.36, TAIL),
  ];
}

function bikeParts(c: number): Part[] {
  return [
    [0.16, 0.62, 0.62, 0, 0.31, 0.68, TYRE],
    [0.2, 0.62, 0.62, 0, 0.31, -0.68, TYRE],
    [0.26, 0.28, 1.15, 0, 0.55, 0, DARK], // frame and engine
    [0.40, 0.29, 0.62, 0, 0.83, 0.18, c, 'taper'],
    [0.13, 0.12, 0.84, 0.21, 0.43, -0.26, 0xaeb1ad],
    [0.12, 0.45, 0.10, 0, 0.63, 0.67, 0xaeb1ad, undefined, -0.22], // tank
    [0.3, 0.12, 0.7, 0, 0.78, -0.38, DARK], // seat
    [0.28, 0.2, 0.3, 0, 0.72, -0.82, c], // tail
    [0.3, 0.3, 0.2, 0, 0.92, 0.68, c, 'taper'], // headlamp cowl
    [0.2, 0.14, 0.04, 0, 0.94, 0.79, LAMP],
    [0.68, 0.06, 0.06, 0, 1.12, 0.52, DARK], // handlebar
    [0.14, 0.1, 0.04, 0, 0.72, -0.98, TAIL],
  ];
}

function busParts(c: number): Part[] {
  const w = 2.6, len = 9.6;
  const parts: Part[] = [
    [w, 1.15, len, 0, 1.07, 0, c],
    [w * 0.96, 0.95, len * 0.97, 0, 2.12, 0, GLASS], // window band
    [w, 0.5, len, 0, 2.84, 0, TRIM, 'taper'],
    [w, 0.18, len * 0.97, 0, 0.68, 0, 0xd7a247],
    [w * 0.96, 0.08, 0.045, 0, 1.97, 4.656, 0x374958],
    [0.03, 1.30, 0.70, 1.30, 1.30, 3.69, DARK], // passenger door
    [w * 0.98, 0.16, len * 0.99, 0, 1.72, 0, TRIM],
    ...pair(0.34, 0.95, 0.95, w / 2 - 0.1, 0.48, 3.1, TYRE),
    ...pair(0.34, 0.95, 0.95, w / 2 - 0.1, 0.48, -2.9, TYRE),
    ...pair(0.4, 0.2, 0.08, 0.85, 0.95, len / 2, LAMP),
    ...pair(0.3, 0.3, 0.08, 0.95, 0.95, -len / 2, TAIL),
    [1.7, 0.22, 0.05, 0, 2.43, 4.667, DARK], // destination board
  ];
  // Window pillars.
  for (let z = -3.6; z <= 3.6; z += 1.2) parts.push([w * 0.99, 0.95, 0.14, 0, 2.12, z, c]);
  return parts;
}

function lorryParts(c: number): Part[] {
  const w = 2.5;
  return [
    [w, 1.35, 2.0, 0, 1.45, 2.75, c, 'taper'],
    [1.36, 0.32, 0.05, 0, 1.60, 3.668, DARK, undefined, -0.118],
    [1.61, 0.07, 0.05, 0, 1.47, 3.684, 0xaaaaa2, undefined, -0.118],
    [w * 0.87, 0.75, 1.74, 0, 2.5, 2.74, GLASS],
    [w, 0.16, 2.0, 0, 2.94, 2.75, c],
    [2.0, 0.35, 7.2, 0, 0.8, -0.1, DARK], // chassis
    [w, 1.7, 5.1, 0, 1.85, -1.2, 0x8a6a45], // load body
    [w * 1.01, 0.18, 5.12, 0, 2.75, -1.2, c],
    [w * 1.01, 0.18, 5.12, 0, 1.15, -1.2, c],
    ...[-3.45, -2.1, -0.75, 0.6].map((z): Part => [w * 1.014, 1.42, 0.105, 0, 1.95, z, c]),
    ...pair(0.36, 1.0, 1.0, w / 2 - 0.1, 0.5, 2.7, TYRE),
    ...pair(0.36, 1.0, 1.0, w / 2 - 0.1, 0.5, -1.7, TYRE),
    ...pair(0.36, 1.0, 1.0, w / 2 - 0.1, 0.5, -2.85, TYRE),
    ...[-1, 1].map((side): Part => [0.38, 0.20, 0.06, 0.85 * side, 1.05, 3.732, LAMP, undefined, -0.118]),
    ...pair(0.3, 0.2, 0.08, 0.95, 0.85, -3.76, TAIL),
  ];
}

function bicycleParts(c: number): Part[] {
  return [
    [0.075, 0.68, 0.68, 0, 0.34, 0.67, TYRE, 'ring'],
    [0.075, 0.68, 0.68, 0, 0.34, -0.67, TYRE, 'ring'],
    [0.034, 0.034, 1.14, 0, 0.65, -0.05, c],
    [0.036, 0.60, 0.040, 0, 0.59, -0.23, c, undefined, -0.34],
    [0.036, 0.71, 0.042, 0, 0.63, 0.62, c, undefined, -0.13],
    [0.042, 0.043, 0.77, 0, 0.40, 0.15, c, undefined, -0.38],
    [0.04, 0.04, 0.61, 0, 0.34, -0.42, c],
    [0.19, 0.065, 0.25, 0, 0.90, -0.32, DARK],
    [0.51, 0.045, 0.055, 0, 1.0, 0.62, TRIM],
    [0.42, 0.040, 0.085, 0, 0.31, -0.11, DARK],
    [0.20, 0.065, 0.31, 0, 0.71, -0.69, DARK],
    ...[-0.67, 0.67].flatMap((z): Part[] => [
      [0.035, 0.55, 0.018, 0, 0.34, z, 0x9c9c93],
      [0.035, 0.018, 0.55, 0, 0.34, z, 0x9c9c93],
    ]),
  ];
}

function cartParts(): Part[] {
  const wood = 0x9a6139;
  const plank = 0xbe8550;
  const parts: Part[] = [
    [1.85, 0.17, 2.22, 0, 0.86, -1.42, plank],
    [1.99, 0.14, 0.17, 0, 0.58, -1.45, wood],
    ...pair(0.12, 0.46, 2.20, 0.89, 1.12, -1.42, wood),
    [1.73, 0.38, 0.12, 0, 1.10, -2.48, wood],
    [1.61, 0.17, 0.35, 0, 1.18, -0.55, plank],
    [0.14, 0.13, 2.84, 0, 0.93, 0.71, wood, undefined, -0.15],
    [2.02, 0.15, 0.15, 0, 1.32, 1.39, wood],
  ];
  for (const side of [-1, 1]) {
    const x = side * 1.02;
    parts.push(
      [0.15, 1.2, 1.2, x, 0.60, -1.45, wood, 'ring'],
      [0.12, 1.03, 0.10, x, 0.60, -1.45, plank],
      [0.12, 0.10, 1.03, x, 0.60, -1.45, plank],
      [0.18, 0.18, 0.18, x, 0.60, -1.45, DARK],
    );
    const bx = side * 0.57;
    const hide = side === -1 ? 0xe4d6bb : 0xafa296;
    parts.push(
      [0.64, 0.68, 1.42, bx, 0.96, 1.02, hide, 'taper'],
      [0.45, 0.45, 0.61, bx, 1.26, 1.37, hide, 'taper'],
      [0.30, 0.51, 0.37, bx, 1.10, 1.76, hide, undefined, 0.23],
      [0.36, 0.40, 0.42, bx, 1.32, 2.00, hide, 'taper'],
      [0.30, 0.20, 0.25, bx, 1.21, 2.20, 0xab8179, 'taper'],
      [0.47, 0.11, 0.14, bx, 1.49, 1.92, hide],
    );
    for (const horn of [-1, 1]) {
      const hx = bx + horn * 0.16;
      parts.push([0.10, 0.29, 0.10, hx, 1.65, 1.92, 0xf1e7c5, 'taper', -0.33]);
      for (const z of [0.53, 1.49]) {
        parts.push([0.115, 0.68, 0.13, bx + horn * 0.20, 0.35, z, hide, 'taper']);
        parts.push([0.13, 0.13, 0.16, bx + horn * 0.20, 0.065, z, DARK]);
      }
    }
  }
  return parts;
}

function suvParts(): Part[] {
  const white = 0xf8f1df;
  const gray = 0x484c4d;
  return [
    [1.88, 0.76, 4.34, 0, 0.73, 0, white, 'taper'],
    [1.73, 0.66, 2.65, 0, 1.41, -0.48, GLASS, 'taper'],
    [1.66, 0.15, 2.52, 0, 1.81, -0.52, white, 'taper'],
    [1.76, 0.19, 4.34, 0, 0.45, 0, gray],
    ...cabinPillars(1.73, 0.66, 1.41, -0.57, white),
    [1.05, 0.22, 0.05, 0, 0.91, 1.931, gray, undefined, -0.429],
    [0.92, 0.045, 0.04, 0, 0.91, 1.957, TRIM, undefined, -0.429],
    ...pair(0.28, 0.75, 0.75, 0.84, 0.375, 1.31, TYRE),
    ...pair(0.28, 0.75, 0.75, 0.84, 0.375, -1.31, TYRE),
    ...[-1, 1].map((side): Part => [0.34, 0.18, 0.055, 0.72 * side, 0.96, 1.909, LAMP, undefined, -0.429]),
    ...[-1, 1].map((side): Part => [0.22, 0.18, 0.055, 0.76 * side, 0.90, -1.936, TAIL, undefined, 0.429]),
    ...pair(0.072, 0.083, 1.92, 0.64, 1.90, -0.49, gray),
  ];
}

const PARTS: Record<VehicleType, (colour: number) => Part[]> = {
  car: carParts,
  auto: autoParts,
  bike: bikeParts,
  bus: busParts,
  lorry: lorryParts,
  bicycle: bicycleParts,
  bullockCart: cartParts,
  suv: suvParts,
};

function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const c = new THREE.Color();
  const geos = parts.map(([w, h, d, x, y, z, col, shape, pitch = 0, roll = 0]) => {
    let g: THREE.BufferGeometry;
    if (shape === 'ring') {
      g = new THREE.TorusGeometry(0.90, 0.10, 4, 8).rotateY(Math.PI / 2).scale(w * 5, h / 2, d / 2);
    } else if (col === TYRE) {
      g = new THREE.CylinderGeometry(1, 1, 1, 8).rotateZ(Math.PI / 2).scale(w, h / 2, d / 2);
    } else {
      g = new THREE.BoxGeometry(w, h, d);
      if (shape === 'taper') {
        const points = g.attributes.position;
        for (let i = 0; i < points.count; i++) {
          if (points.getY(i) > 0) points.setXYZ(i, points.getX(i) * TAPER_X, points.getY(i), points.getZ(i) * TAPER_Z);
        }
        g.computeVertexNormals();
      }
    }
    g.rotateX(pitch).rotateZ(roll).translate(x, y, z);
    c.setHex(col);
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return g;
  });
  const merged = mergeGeometries(geos);
  if (!merged) throw new Error('Could not build a vehicle model');
  for (const g of geos) g.dispose();
  return merged;
}

const cache = new Map<string, THREE.BufferGeometry>();

/** How far the panels are bent at each damage stage (F.13), in m. */
const BENT = [0, 0.03, 0.08, 0.15];

function vehicleGeometry(type: VehicleType, colour: number, stage = 0): THREE.BufferGeometry {
  const key = `${type}:${colour}:${stage}`;
  let geo = cache.get(key);
  if (!geo) cache.set(key, (geo = crumple(mergeParts(PARTS[type](colour)), BENT[stage])));
  return geo;
}

/** Bend the body out of shape. Corners at the same spot move together, so no gaps open; wheels stay on the road. */
function crumple(geo: THREE.BufferGeometry, by: number): THREE.BufferGeometry {
  if (!by) return geo;
  const p = geo.attributes.position;
  const noise = (x: number, y: number, z: number, k: number): number => {
    const s = Math.sin(Math.round(x * 50) * 12.99 + Math.round(y * 50) * 78.23 + Math.round(z * 50) * 37.72 + k * 9.17) * 43758.55;
    return (s - Math.floor(s)) * 2 - 1;
  };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = by * Math.min(1, Math.max(0, (y - 0.3) * 2));
    p.setXYZ(i, x + noise(x, y, z, 1) * k, y + (noise(x, y, z, 2) - 0.4) * k, z + noise(x, y, z, 3) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// Vehicle bodies (Bunny 2026-12-14): Antigravity's garage models at every distance and in every
// state, never the light bodies above. Each model is built once, with its paint in white and a
// 'paint' mark on those vertices; each vehicle's own material paints, dents and darkens it on
// the graphics chip. So a new colour or a crash never builds a model mid-game (building one took
// 15 to 40 ms on a laptop, a stutter each time a new colour came near). The bus keeps its light
// body until a 9.6 m garage bus exists (the garage bus is 7 m).
const BODY: Partial<Record<VehicleType, GarageId>> = {
  car: 'driftCoupe',
  auto: 'auto',
  bike: 'streetfighter',
  suv: 'bossSuv',
  lorry: 'lorry',
  bicycle: 'bicycle',
  bullockCart: 'bullockCart',
};
const bodyCache = new Map<string, THREE.BufferGeometry>();

/** Which garage model a vehicle wears (null: the light body). Cop cars wear the police car. */
export function bodyId(type: VehicleType, police = false): GarageId | null {
  if (police && type === 'car') return 'police';
  return BODY[type] ?? null;
}

/** How much a garage model is scaled to fit the game's length for a vehicle type. */
export function bodyScale(type: VehicleType, id: GarageId): number {
  return VEHICLES[type].len / GARAGE_SIZE[id].len;
}

/** A garage model at the game's length for `type`, paint in white, paint vertices marked. Built once. */
export function bodyGeometry(type: VehicleType, id: GarageId): THREE.BufferGeometry {
  const key = `${id}:${type}`;
  let geo = bodyCache.get(key);
  if (geo) return geo;
  // Build it twice, painted white and black: the vertices that differ are the paint.
  const white = garageGeometry(id, 0xffffff).attributes.color;
  const black = garageGeometry(id, 0x000000).attributes.color;
  if (white.count !== black.count) throw new Error(`Garage model ${id} is not the same in every colour`);
  geo = garageGeometry(id, 0xffffff).clone();
  const paint = new Float32Array(white.count);
  for (let i = 0; i < white.count; i++) {
    paint[i] = white.getX(i) !== black.getX(i) || white.getY(i) !== black.getY(i) || white.getZ(i) !== black.getZ(i) ? 1 : 0;
  }
  geo.setAttribute('paint', new THREE.BufferAttribute(paint, 1));
  const k = bodyScale(type, id);
  geo.scale(k, k, k);
  geo.computeBoundingSphere();
  bodyCache.set(key, geo);
  return geo;
}

const atlas = (garageMaterial as THREE.MeshLambertMaterial).map;

// Same bend as crumple() above, worked out per vertex on the chip: corners at the same spot move
// together, wheels stay on the road.
const BODY_VERTEX = `
attribute float paint;
uniform vec3 uPaint;
uniform float uDent;
float dentNoise(vec3 q, float k) {
  return fract(sin(q.x * 12.99 + q.y * 78.23 + q.z * 37.72 + k * 9.17) * 43758.55) * 2.0 - 1.0;
}`;
const DENT = `
if (uDent > 0.0) {
  vec3 q = floor(position * 50.0 + 0.5);
  float k = uDent * clamp((position.y - 0.3) * 2.0, 0.0, 1.0);
  transformed += vec3(dentNoise(q, 1.0), dentNoise(q, 2.0) - 0.4, dentNoise(q, 3.0)) * k;
}`;

/** One vehicle's own material: shares the shader with every other vehicle, holds its paint and damage. */
function bodyMaterial(colour: number): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas });
  const uPaint = { value: new THREE.Color(colour) };
  const uDent = { value: 0 };
  mat.userData.uDent = uDent;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaint = uPaint;
    shader.uniforms.uDent = uDent;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${BODY_VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${DENT}`)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= mix(vec3(1.0), uPaint, paint);');
  };
  mat.customProgramCacheKey = () => 'garage body';
  return mat;
}

/** Light or garage body, from the damage stage and whether it is a cop car. */
function applyBody(mesh: THREE.Mesh): void {
  const u = mesh.userData;
  const type = u.vehicle as VehicleType;
  const stage = (u.stage as number | undefined) ?? 0;
  const blown = !!u.blown;
  const id = bodyId(type, !!u.police);
  if (!id) {
    const geo = vehicleGeometry(type, u.colour as number, stage);
    const mat = blown ? burntMat : stageMats[stage];
    if (mesh.geometry !== geo) mesh.geometry = geo;
    if (mesh.material !== mat) mesh.material = mat;
    return;
  }
  const geo = bodyGeometry(type, id);
  let mat = u.bodyMat as THREE.MeshLambertMaterial | undefined;
  if (!mat) mat = u.bodyMat = bodyMaterial(u.colour as number);
  mat.color.setHex(blown ? BURNT : STAGE_TINT[stage]);
  (mat.userData.uDent as { value: number }).value = BENT[blown ? 3 : stage];
  if (mesh.geometry !== geo) mesh.geometry = geo;
  if (mesh.material !== mat) mesh.material = mat;
}

function vehicleBody(type: VehicleType, colour: number): THREE.Mesh {
  const mesh = new THREE.Mesh();
  mesh.rotation.order = 'YXZ';
  mesh.userData.vehicle = type;
  mesh.userData.colour = colour;
  applyBody(mesh);
  return mesh;
}

/** Put a vehicle in or out of its police body (cop cars wear the garage police car). */
export function setPoliceBody(mesh: THREE.Object3D, on: boolean): void {
  if (!(mesh instanceof THREE.Mesh) || !!mesh.userData.police === on) return;
  mesh.userData.police = on;
  applyBody(mesh);
}

/**
 * Every garage body once, for the loading screen: drawn under the ground for a couple of frames,
 * so the models are built, sent to the graphics chip and the shader is ready before play.
 */
export function vehicleWarmup(): THREE.Object3D {
  const group = new THREE.Group();
  group.name = 'vehicle warm-up';
  const bodies: [VehicleType, boolean][] = [...VEHICLE_TYPES.map((t): [VehicleType, boolean] => [t, false]), ['car', true]];
  let frames = 0;
  for (const [type, police] of bodies) {
    const mesh = vehicleBody(type, 0xffffff);
    if (police) setPoliceBody(mesh, true);
    mesh.position.y = -200;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  const first = group.children[0];
  first.onAfterRender = () => {
    if (++frames >= 2) group.removeFromParent();
  };
  return group;
}

const shadowCache = new Map<VehicleType, THREE.BufferGeometry>();

/** One shadow shape per type, shared, so a new vehicle sends nothing new to the graphics chip. */
function shadowGeometry(type: VehicleType): THREE.BufferGeometry {
  let geo = shadowCache.get(type);
  if (!geo) {
    const t = VEHICLES[type];
    shadowCache.set(type, (geo = new THREE.PlaneGeometry(t.w + 0.7, t.len + 0.6).rotateX(-Math.PI / 2)));
  }
  return geo;
}

export function buildVehicleMesh(type: VehicleType, colour: number, shadow = true): THREE.Object3D {
  const mesh = vehicleBody(type, colour);
  if (shadow) {
    const s = new THREE.Mesh(shadowGeometry(type), shadowMat);
    s.position.y = 0.2;
    mesh.add(s);
  }
  return mesh;
}

let cowGeometry: THREE.BufferGeometry | undefined;

/** A standalone cow facing +Z. Phase is in radians and amount is 0 at rest. */
export function buildCowMesh(): { mesh: THREE.SkinnedMesh; walk: (phase: number, amount?: number) => void } {
  const coat = 0xdfc6a2, patch = 0x82533a, hoof = 0x392b28;
  const root = new THREE.Bone();
  const pivots = [[0, 1.14, 0.47], [-0.24, 0.69, 0.47], [0.24, 0.69, 0.47],
    [-0.24, 0.69, -0.48], [0.24, 0.69, -0.48]];
  const joints = pivots.map(([x, y, z]) => {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    root.add(b);
    return b;
  });
  if (!cowGeometry) {
    const pieces: Part[][] = [[
      [0.68, 0.69, 1.55, 0, 0.96, 0, coat, 'taper'],
      [0.52, 0.46, 0.65, 0, 1.24, 0.41, patch, 'taper'],
      [0.36, 0.22, 0.42, 0, 0.64, -0.33, 0xc99880, 'taper'],
      [0.085, 0.6, 0.09, 0, 0.9, -0.83, patch, 'taper', -0.22],
    ], [
      [0.29, 0.46, 0.42, 0, 1.08, 0.66, coat, 'taper', 0.25],
      [0.34, 0.35, 0.47, 0, 1.28, 0.91, coat, 'taper'],
      [0.29, 0.19, 0.23, 0, 1.17, 1.16, 0xac8071, 'taper'],
      [0.52, 0.1, 0.14, 0, 1.37, 0.86, patch],
      ...[-1, 1].map((s): Part => [0.08, 0.18, 0.08, s * 0.14, 1.48, 0.88, 0xf1e7c5, 'taper']),
    ], ...pivots.slice(1).map(([x, , z]): Part[] => [
      [0.14, 0.68, 0.16, x, 0.38, z, coat, 'taper'],
      [0.15, 0.12, 0.19, x, 0.06, z, hoof],
    ])];
    const geos = pieces.map((parts, joint) => {
      const geo = mergeParts(parts);
      const count = geo.attributes.position.count;
      const indices = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        indices[i * 4] = joint;
        weights[i * 4] = 1;
      }
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
      return geo;
    });
    cowGeometry = mergeGeometries(geos) ?? undefined;
    geos.forEach(geo => geo.dispose());
    if (!cowGeometry) throw new Error('Could not build cow geometry');
  }
  const mesh = new THREE.SkinnedMesh(cowGeometry, bodyMat);
  mesh.add(root);
  mesh.bind(new THREE.Skeleton([root, ...joints]));
  mesh.computeBoundingSphere();
  return { mesh, walk(phase, amount = 1) {
    const swing = Math.sin(phase) * 0.33 * amount;
    joints[0].rotation.x = Math.sin(phase * 2) * 0.09 * amount;
    joints[1].rotation.x = joints[4].rotation.x = swing;
    joints[2].rotation.x = joints[3].rotation.x = -swing;
  } };
}

// Damage looks (tasks M.12, F.13): the same vertex colours, duller at each stage, on a more bent
// body. Light bodies share these materials; garage bodies take the tint in their own material.
const STAGE_TINT = [0xffffff, 0xcdc7c0, 0xa29a92, 0x6f6963];
const BURNT = 0x2e2a2a;
const stageMats = STAGE_TINT.map((color, i) => (i ? new THREE.MeshLambertMaterial({ vertexColors: true, color }) : bodyMat));
const burntMat = new THREE.MeshLambertMaterial({ vertexColors: true, color: BURNT });

/** 0 clean, 1 scratched, 2 dented, 3 battered (F.13). */
export function damageStage(hp: number): number {
  return hp > 75 ? 0 : hp > 50 ? 1 : hp > 25 ? 2 : 3;
}

/** Show a vehicle's damage, stage by stage; burnt out when wrecked. */
export function setDamageLook(mesh: THREE.Object3D, hp: number, blown = false): void {
  if (!(mesh instanceof THREE.Mesh)) return;
  mesh.userData.stage = damageStage(hp);
  mesh.userData.blown = blown || hp <= 0;
  applyBody(mesh);
}

const RIDER = 'rider';

/** Show (with a shirt colour) or remove the person on a bike, bicycle or cart. Other vehicles hide their driver. */
export function setRider(mesh: THREE.Object3D, shirt: number | null): void {
  const old = mesh.getObjectByName(RIDER);
  if (old) mesh.remove(old);
  const type = mesh.userData.vehicle as VehicleType;
  if (shirt === null || (type !== 'bike' && type !== 'bicycle' && type !== 'bullockCart')) return;
  const rider = type === 'bullockCart' ? seatedFigure(type, 0, shirt) : seatedAvatar(shirt, 'driver');
  rider.name = RIDER;
  mesh.add(rider);
}

/** Seat points on each model (seat 0 is the driver), in the model's own space. */
export const SEATS: Record<VehicleType, readonly [number, number, number][]> = {
  // Right-hand drive: the driver sits on the right (-x).
  car: [[-0.42, 0.75, 0.2], [0.42, 0.75, 0.2], [-0.42, 0.75, -0.8], [0.42, 0.75, -0.8]],
  auto: [[0, 0.75, 0.72], [-0.36, 0.95, -0.9], [0.36, 0.95, -0.9]],
  bike: [[0, 0, 0], [0, 0.04, -0.48]],
  bus: [[-0.8, 1.1, 3.9], [0.7, 1.1, 2.4], [-0.7, 1.1, 1.0], [0.7, 1.1, 1.0], [-0.7, 1.1, -0.6], [0.7, 1.1, -0.6], [-0.7, 1.1, -2.2], [0.7, 1.1, -2.2]],
  lorry: [[-0.6, 1.25, 2.9], [0, 1.25, 2.9], [0.6, 1.25, 2.9]],
  suv: [[-0.42, 0.85, 0.1], [0.42, 0.85, 0.1], [-0.42, 0.85, -0.9], [0.42, 0.85, -0.9]],
  bicycle: [[0, 0, 0]],
  bullockCart: [[0, 1.26, -0.55], [-0.45, 0.95, -1.7], [0.45, 0.95, -1.7]],
};

/**
 * A friend sitting in seat `seat` of a vehicle model (task H.4), to add as a child of the
 * vehicle mesh. On a bike the passenger sits astride behind the rider.
 */
export function seatedFigure(type: VehicleType, seat: number, shirt: number): THREE.Object3D {
  const pose = type === 'bike' ? 'pillion' : type === 'auto' || type === 'car' || type === 'suv' ? 'low cabin' : 'cabin';
  const m = seatedAvatar(shirt, pose);
  const p = SEATS[type][seat] ?? SEATS[type][SEATS[type].length - 1];
  m.position.set(p[0], p[1], p[2]);
  m.name = 'seated';
  return m;
}
