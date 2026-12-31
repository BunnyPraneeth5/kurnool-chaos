import * as THREE from 'three';
import { solid } from './surfaces';
import { softRound } from './soft';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Each outfit shares one geometry and material across local and remote people.
const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
// Apply instance colors only to their matching surfaces. Fixed trim, hair and shoes keep vertex colors.
material.onBeforeCompile = (shader) => {
  shader.vertexShader = 'attribute float dyeMask;\nattribute vec3 instanceSkin;\n' + shader.vertexShader;
  shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>',
    THREE.ShaderChunk.color_vertex.replace('vColor.rgb *= instanceColor.rgb;',
      'if (dyeMask == 1.0) vColor.rgb *= instanceColor.rgb;\n\tif (dyeMask == 2.0) vColor.rgb *= instanceSkin;'));
};
type Dye = number | 'cloth' | 'skin';
const hair = [0x373035, 0x241b24, 0x30232b, 0x77716c];
const shoe = 0x3a2930;
const uniform = 0xf3e8c8;
const indigo = 0x3e556f;

function model(outfit: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, tint: Dye, lean = 0): void => {
    g.rotateZ(lean).translate(x, y, z);
    const mask = new Float32Array(g.attributes.position.count);
    if (tint === 'cloth') mask.fill(1);
    if (tint === 'skin') mask.fill(2);
    g.setAttribute('dyeMask', new THREE.BufferAttribute(mask, 1));
    color.setHex(typeof tint === 'number' ? tint : 0xffffff);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(g);
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, tint: Dye, lean = 0): void =>
    add(new THREE.BoxGeometry(w, h, d), x, y, z, tint, lean);
  const wrap = (top: number, bottom: number, h: number, y: number, tint: Dye): void => {
    const cloth = new THREE.CylinderGeometry(top, bottom, h, 4, 1)
      .rotateY(Math.PI / 4).scale(1, 1, 0.72);
    add(cloth, 0, y, 0, tint);
  };

  const saree = outfit === 1;
  const college = outfit === 2;
  const lungi = outfit === 3;
  const top: Dye = saree ? 0x67304b : college ? uniform : lungi ? 0xe4c5a3 : 'cloth';
  const shoulder = saree ? 0.21 : 0.24;
  const face = 'skin';
  box(0.13, 0.16, 0.13, 0, 1.40, 0, face);
  const head = new THREE.SphereGeometry(1, 5, 3).scale(0.16, 0.19, 0.16);
  add(head, 0, 1.61, 0, face);
  box(0.255, 0.11, 0.25, 0, 1.746, -0.025, hair[outfit]);
  if (saree) box(0.12, 0.15, 0.12, 0, 1.59, -0.155, hair[outfit]);
  if (lungi) box(0.13, 0.05, 0.04, 0, 1.55, 0.135, hair[outfit]);

  box(shoulder * 2, 0.51, 0.29, 0, 1.11, 0, top);
  for (const side of [-1, 1]) {
    box(0.125, 0.26, 0.145, side * (shoulder + 0.055), 1.22, 0, top, side * 0.12);
    box(0.105, 0.29, 0.12, side * (shoulder + 0.083), 0.965, 0.018, face, side * 0.07);
    box(0.14, saree ? 0.26 : 0.73, 0.16, side * 0.11, saree ? 0.18 : 0.45, 0, saree || lungi ? face : indigo);
    box(0.15, 0.09, 0.22, side * 0.11, 0.05, 0.035, shoe);
  }
  if (saree) {
    wrap(0.27, 0.42, 0.75, 0.47, 'cloth');
    box(0.14, 0.63, 0.035, 0.035, 1.06, 0.158, 'cloth', -0.53);
    wrap(0.413, 0.424, 0.072, 0.12, 0xe0ac54);
  } else if (lungi) {
    wrap(0.32, 0.37, 0.52, 0.60, 'cloth');
    wrap(0.357, 0.362, 0.045, 0.40, 0xa3c4bb);
    box(0.055, 0.45, 0.025, -0.075, 0.62, 0.181, 0x739fae, 0.10);
  } else if (college) {
    box(0.32, 0.41, 0.12, 0, 1.10, -0.18, 0x9a4132);
    // College ID on a short lanyard.
    box(0.035, 0.18, 0.025, 0, 1.245, 0.153, 0x596875);
    box(0.09, 0.11, 0.028, 0, 1.11, 0.156, 0xcdd8d7);
  } else {
    box(0.10, 0.10, 0.03, 0.11, 1.17, 0.15, 'cloth');
  }

  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!geometry) throw new Error('Could not merge pedestrian outfit');
  return geometry;
}

export const PEDESTRIAN_OUTFITS = ['shirt and pants', 'saree', 'college student', 'lungi'] as const;

// The existing shirt code goes over the wire. Read it as a wardrobe and body profile
// on every client so identical codes keep the same appearance during ownership changes.
export const PEDESTRIAN_PROFILES = [
  { outfit: 0, width: 1.02, height: 1.00, cloth: 0x328e72, skin: 0x9e6547 },
  { outfit: 1, width: 0.94, height: 0.93, cloth: 0xc04463, skin: 0xb67c54 },
  { outfit: 3, width: 1.17, height: 0.92, cloth: 0x3b719c, skin: 0x9a613e },
  { outfit: 2, width: 0.92, height: 0.95, cloth: 0xffffff, skin: 0xc38861 },
  { outfit: 0, width: 0.87, height: 1.04, cloth: 0xd86c33, skin: 0xac7453 },
  { outfit: 1, width: 1.18, height: 0.93, cloth: 0x7753a8, skin: 0xc48964 },
  { outfit: 2, width: 0.89, height: 0.92, cloth: 0xffffff, skin: 0x895337 },
  { outfit: 0, width: 1.17, height: 0.94, cloth: 0x567ba8, skin: 0x976450 },
  { outfit: 3, width: 0.98, height: 0.96, cloth: 0x397453, skin: 0xb98866 },
  { outfit: 1, width: 1.02, height: 0.97, cloth: 0xc76e39, skin: 0xa36545 },
] as const;

let outfits: THREE.BufferGeometry[] | undefined;

/** The soft shade under every pedestrian: one draw call. */
export function createPedestrianShade(capacity: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: softRound(), color: 0x140f1c, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    capacity,
  );
  mesh.name = 'pedestrian shade';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  return mesh;
}

export function createPedestrianMeshes(capacity: number): THREE.InstancedMesh[] {
  outfits ??= PEDESTRIAN_OUTFITS.map((_, index) => model(index));
  return outfits.map((geometry, index) => {
    const instanceGeometry = geometry.clone();
    const skin = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    instanceGeometry.setAttribute('instanceSkin', skin.setUsage(THREE.DynamicDrawUsage));
    const mesh = solid(new THREE.InstancedMesh(instanceGeometry, material, capacity));
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.name = 'pedestrians: ' + PEDESTRIAN_OUTFITS[index];
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  });
}
