import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from './params';
import { seatedAvatar } from '../player/playerModels';
import { softBox, softRound } from '../world/soft';
import { GARAGE_SEATS, GARAGE_SIZE, garageBaseGeometry, garageBeacon, garageMaterial, type GarageId } from '../assets/garageVehicles';

type SeatedPose = Parameters<typeof seatedAvatar>[1];

// Vehicles wear Antigravity's garage models (below). The little box-part builder here is left for
// the cow. Noses point along +z.

type Shape = 'taper' | 'ring';
type Part = [w: number, h: number, d: number, x: number, y: number, z: number, color: number, shape?: Shape, pitch?: number, roll?: number];

const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const TYRE = 0x121217;
const TAPER_X = 0.87;
const TAPER_Z = 0.84;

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

/** How far the panels are bent at each damage stage (F.13), in m. */
const BENT = [0, 0.03, 0.08, 0.15];

// Vehicle bodies (Bunny 2026-12-14): Antigravity's garage models at every distance and in every
// state; the old light bodies are gone. Each model is built once with its paint in white
// (garageBaseGeometry) and a per-vertex 'part' tag (paint, headlight, tail light); each vehicle's
// own material paints, dents and darkens it on the graphics chip, and lights its lamps at night.
// So a new colour or a crash never builds a model mid-game (building one took 15 to 40 ms on a
// laptop, a stutter each time a new colour came near).
const BODY: Record<VehicleType, GarageId> = {
  car: 'familyCar',
  auto: 'auto',
  bike: 'streetfighter',
  bus: 'cityBus',
  lorry: 'lorry',
  suv: 'bossSuv',
  bicycle: 'bicycle',
  bullockCart: 'bullockCart',
  sports: 'driftCoupe',
  ambulance: 'ambulance',
};
const bodyCache = new Map<string, THREE.BufferGeometry>();

/** Which garage model a vehicle wears: its own `model` if given, the police car for a cop car, else its type's. */
export function bodyId(type: VehicleType, police = false, model?: GarageId): GarageId {
  if (model) return model;
  if (police && type === 'car') return 'police';
  return BODY[type];
}

/** How much a garage model is scaled to fit the game's length for a vehicle type. */
export function bodyScale(type: VehicleType, id: GarageId): number {
  return VEHICLES[type].len / GARAGE_SIZE[id].len;
}

/** A garage model at the game's length for `type`, paint in white. Built once. */
export function bodyGeometry(type: VehicleType, id: GarageId): THREE.BufferGeometry {
  const key = `${id}:${type}`;
  let geo = bodyCache.get(key);
  if (geo) return geo;
  geo = garageBaseGeometry(id).clone();
  if (!geo.attributes.part) throw new Error(`Garage model ${id} has no part tags`);
  const k = bodyScale(type, id);
  geo.scale(k, k, k);
  geo.computeBoundingSphere();
  bodyCache.set(key, geo);
  return geo;
}

const atlas = (garageMaterial as THREE.MeshLambertMaterial).map;
/** How bright vehicle lamps glow, 0 by day to 1 at night (follows the street lamps). */
const lampGlow = { value: 0 };

/** Lamps on every vehicle follow the time of day (call from the sky's look). */
export function setVehicleLamps(k: number): void {
  lampGlow.value = k;
}

// Dents: the same bend as the old light bodies had, worked out per vertex on the chip: corners at
// the same spot move together, wheels stay on the road.
const BODY_VERTEX = `
attribute float part;
uniform vec3 uPaint;
uniform float uDent;
uniform vec4 uDentSide;
uniform vec2 uHalf;
uniform vec2 uBrake;
varying float vLamp;
float dentNoise(vec3 q, float k) {
  return fract(sin(q.x * 12.99 + q.y * 78.23 + q.z * 37.72 + k * 9.17) * 43758.55) * 2.0 - 1.0;
}`;
const DENT = `
if (uDent > 0.0) {
  vec3 q = floor(position * 50.0 + 0.5);
  float k = uDent * clamp((position.y - 0.3) * 2.0, 0.0, 1.0);
  if (dot(uDentSide, vec4(1.0)) > 0.5) {
    // Only the sides that were hit, easing off over the outer half of the body.
    float fz = position.z / uHalf.x, fx = position.x / uHalf.y;
    k *= max(max(uDentSide.x * smoothstep(0.5, 1.0, fz), uDentSide.y * smoothstep(0.5, 1.0, -fz)),
             max(uDentSide.z * smoothstep(0.5, 1.0, fx), uDentSide.w * smoothstep(0.5, 1.0, -fx)));
  }
  transformed += vec3(dentNoise(q, 1.0), dentNoise(q, 2.0) - 0.4, dentNoise(q, 3.0)) * k;
}`;
// part: 0 fixed colour, 1 paint, 2 headlight, 3 tail light (GARAGE_PART).
const PAINT = `
vColor.rgb *= mix(vec3(1.0), uPaint, step(0.5, part) * step(part, 1.5));
vLamp = part > 1.5 ? part - 1.0 : 0.0;`;
const BODY_FRAGMENT = `
uniform float uLamps;
uniform vec2 uBrake;
varying float vLamp;`;
// Tail lamps also glow bright red when braking (uBrake.x) and dim white when reversing (uBrake.y), day or night.
const GLOW = `
if (vLamp > 0.5) {
  totalEmissiveRadiance += diffuseColor.rgb * uLamps * (vLamp < 1.5 ? 1.6 : 1.2);
  if (vLamp > 1.5) totalEmissiveRadiance += vec3(2.4, 0.1, 0.07) * uBrake.x + vec3(0.9) * uBrake.y;
}`;

/** One vehicle's own material: shares the shader with every other vehicle, holds its paint and damage. */
function bodyMaterial(colour: number): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas });
  const uPaint = { value: new THREE.Color(colour) };
  const uDent = { value: 0 };
  const uDentSide = { value: new THREE.Vector4() };
  const uHalf = { value: new THREE.Vector2(2, 1) };
  const uBrake = { value: new THREE.Vector2() };
  mat.userData.uDent = uDent;
  mat.userData.uDentSide = uDentSide;
  mat.userData.uHalf = uHalf;
  mat.userData.uBrake = uBrake;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaint = uPaint;
    shader.uniforms.uDent = uDent;
    shader.uniforms.uDentSide = uDentSide;
    shader.uniforms.uHalf = uHalf;
    shader.uniforms.uBrake = uBrake;
    shader.uniforms.uLamps = lampGlow;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${BODY_VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${DENT}`)
      .replace('#include <color_vertex>', `#include <color_vertex>${PAINT}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${BODY_FRAGMENT}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${GLOW}`);
  };
  mat.customProgramCacheKey = () => 'garage body';
  return mat;
}

/** The body for a vehicle's model, damage stage and cop look. */
function applyBody(mesh: THREE.Mesh): void {
  const u = mesh.userData;
  const type = u.vehicle as VehicleType;
  const stage = (u.stage as number | undefined) ?? 0;
  const blown = !!u.blown;
  const geo = bodyGeometry(type, bodyId(type, !!u.police, u.model as GarageId | undefined));
  let mat = u.bodyMat as THREE.MeshLambertMaterial | undefined;
  if (!mat) mat = u.bodyMat = bodyMaterial(u.colour as number);
  mat.color.setHex(blown ? BURNT : STAGE_TINT[stage]);
  (mat.userData.uDent as { value: number }).value = BENT[blown ? 3 : stage];
  const half = bodyHalf(geo);
  (mat.userData.uHalf as { value: THREE.Vector2 }).value.set(half.len, half.wid);
  writeMask(mat, (u.dentMask as number | undefined) ?? 0);
  if (mesh.geometry !== geo) mesh.geometry = geo;
  if (mesh.material !== mat) mesh.material = mat;
}

function vehicleBody(type: VehicleType, colour: number, model?: GarageId): THREE.Mesh {
  // Made with its body right away (no throwaway geometry and material); applyBody gives it its own paint.
  const mesh = new THREE.Mesh(bodyGeometry(type, bodyId(type, false, model)), bodyMat);
  mesh.rotation.order = 'YXZ';
  mesh.userData.vehicle = type;
  mesh.userData.colour = colour;
  if (model) mesh.userData.model = model;
  applyBody(mesh);
  live.push(new WeakRef(mesh));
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
  const bodies: [VehicleType, boolean, GarageId?][] = [
    ...VEHICLE_TYPES.map((t): [VehicleType, boolean] => [t, false]),
    ['car', true],
    ['bike', false, 'scooter'],
  ];
  let frames = 0;
  for (const [type, police, model] of bodies) {
    const mesh = vehicleBody(type, 0xffffff, model);
    if (police) setPoliceBody(mesh, true);
    mesh.position.y = -200;
    mesh.frustumCulled = false;
    if (type === 'ambulance' && !model) {
      const pods = ambulanceBar(); // its roof pods: the geometry is built here, not mid-game
      pods.frustumCulled = false;
      mesh.add(pods);
    }
    group.add(mesh);
  }
  const first = group.children[0];
  first.onAfterRender = () => {
    if (++frames >= 2) group.removeFromParent();
  };
  return group;
}

// ---- Brake lights ----------------------------------------------------------------------------

/** Light a vehicle's tail lamps: bright red while braking, dim white while reversing (day or night). Own uniform, same shader. */
export function setBrakeLight(mesh: THREE.Object3D, braking: boolean, reversing = false): void {
  const mat = (mesh as THREE.Mesh).material as THREE.Material | undefined;
  const u = mat?.userData.uBrake as { value: THREE.Vector2 } | undefined;
  if (u) u.value.set(braking ? 1 : 0, reversing && !braking ? 1 : 0);
}

/** Is a vehicle braking, judged from how its speed changed (for vehicles we only see, such as friends'). Forward speed positive, m/s. */
export function brakingFromSpeed(prevV: number, v: number, dt: number): boolean {
  if (!(dt > 0)) return false;
  return prevV > 0.4 && (v - prevV) / dt < -2.5;
}

/** Is a vehicle backing up (speed below a slow creep backwards)? */
export function reversingFromSpeed(v: number): boolean {
  return v < -0.3;
}

// ---- Dents where the hit came from ------------------------------------------------------------

/** Dent sides (bitmask): front, back, left, right of the vehicle (nose is +z, left is +x). */
export const DENT_FRONT = 1, DENT_BACK = 2, DENT_LEFT = 4, DENT_RIGHT = 8;

const halfCache = new WeakMap<THREE.BufferGeometry, { len: number; wid: number }>();

/** Half the body's length and width in model space (cached per model). */
function bodyHalf(geo: THREE.BufferGeometry): { len: number; wid: number } {
  let h = halfCache.get(geo);
  if (!h) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox!;
    h = { len: Math.max(0.1, (b.max.z - b.min.z) / 2), wid: Math.max(0.1, (b.max.x - b.min.x) / 2) };
    halfCache.set(geo, h);
  }
  return h;
}

function writeMask(mat: THREE.Material, mask: number): void {
  const v = (mat.userData.uDentSide as { value: THREE.Vector4 } | undefined)?.value;
  if (v) v.set(mask & DENT_FRONT ? 1 : 0, mask & DENT_BACK ? 1 : 0, mask & DENT_LEFT ? 1 : 0, mask & DENT_RIGHT ? 1 : 0);
}

/** Which side bit of a vehicle is nearest a world point (it uses the mesh's heading). 0 if it is not a body. */
export function hitSide(mesh: THREE.Object3D, worldX: number, worldZ: number): number {
  if (!(mesh instanceof THREE.Mesh)) return 0;
  const dx = worldX - mesh.position.x, dz = worldZ - mesh.position.z;
  const s = Math.sin(mesh.rotation.y), c = Math.cos(mesh.rotation.y);
  const half = bodyHalf(mesh.geometry);
  const lz = (dx * s + dz * c) / half.len; // along the nose
  const lx = (dx * c - dz * s) / half.wid; // across: +x is the left side
  if (Math.abs(lz) >= Math.abs(lx)) return lz >= 0 ? DENT_FRONT : DENT_BACK;
  return lx >= 0 ? DENT_LEFT : DENT_RIGHT;
}

/** The sides dented so far (0: none known; with damage that dents the whole body evenly). */
export function dentMask(mesh: THREE.Object3D): number {
  return (mesh.userData.dentMask as number | undefined) ?? 0;
}

/** Set the dented sides outright (for a friend's vehicle, from the network). */
export function setDentMask(mesh: THREE.Object3D, mask: number): void {
  mesh.userData.dentMask = mask & 15;
  const mat = (mesh as THREE.Mesh).material as THREE.Material | undefined;
  if (mat) writeMask(mat, mesh.userData.dentMask as number);
}

/** Add dented sides (the hit side from hitSide). How deep is still the damage stage. */
export function addDent(mesh: THREE.Object3D, sideMask: number): void {
  if (sideMask) setDentMask(mesh, dentMask(mesh) | sideMask);
}

// ---- Headlight beams at night -----------------------------------------------------------------
// One InstancedMesh (one draw call) of a soft additive patch on the road in front of the nearest
// lit vehicles; no real lights, no shadows. Drawn only when the game asks (high quality).

export const BEAM_MAX = 24;
const BEAM_RANGE = 70; // m from the camera
const BEAM_MIN_LAMPS = 0.04;
const live: WeakRef<THREE.Mesh>[] = [];
const noBeam = new Set<VehicleType>(['bicycle', 'bullockCart']);
const lampSpot = new WeakMap<THREE.BufferGeometry, { z: number; y: number }>();

/** Where the headlights are on a model: the nose z of the part-2 vertices (else the body's front). */
function headlightSpot(geo: THREE.BufferGeometry): { z: number; y: number } {
  let s = lampSpot.get(geo);
  if (s) return s;
  const part = geo.attributes.part, pos = geo.attributes.position;
  let z = -Infinity, y = 0, n = 0;
  for (let i = 0; i < part.count; i++) {
    if (Math.round(part.getX(i)) !== 2) continue;
    if (pos.getZ(i) > z + 0.01) { z = pos.getZ(i); y = pos.getY(i); n = 1; } else if (pos.getZ(i) > z - 0.01) { y += pos.getY(i); n++; }
  }
  if (n === 0) { geo.computeBoundingBox(); z = geo.boundingBox!.max.z; y = 0.6; } else y /= n;
  lampSpot.set(geo, (s = { z, y }));
  return s;
}

export interface BeamPool {
  readonly mesh: THREE.InstancedMesh;
  /** A glow round the head and tail lamps of the same vehicles. */
  readonly glows: THREE.Points;
  /** Place beams for the nearest lit vehicles; returns how many are drawn. */
  update(camera: THREE.Camera, lamps: number): number;
}

function beamTexture(): THREE.DataTexture {
  const W = 32, H = 64;
  const data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) / H; // 0 at the lamps, 1 at the far end
    const half = 0.28 + 0.72 * v; // the patch opens up as it goes
    for (let i = 0; i < W; i++) {
      const u = ((i + 0.5) / W - 0.5) * 2;
      const edge = 1 - Math.min(1, Math.abs(u) / half);
      const e = edge * edge * (3 - 2 * edge);
      const fade = (1 - v) ** 1.6 * Math.min(1, v * 8 + 0.4);
      const g = Math.round(255 * 0.55 * e * fade); // soft: a dusk-lit game, not floodlights
      const k = (j * W + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = g;
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Build the beam pool (once; it is one mesh with a fixed number of instances). */
export function createBeamPool(): BeamPool {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); // from the lamps, along +z
  const mat = new THREE.MeshBasicMaterial({
    map: beamTexture(),
    color: 0xffffff,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, BEAM_MAX);
  mesh.name = 'headlight beams';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.count = 0;
  mesh.visible = false;

  // Two lamps in front and two behind per vehicle (a bike has one of each).
  const glowGeo = new THREE.BufferGeometry();
  const glowPos = new THREE.BufferAttribute(new Float32Array(BEAM_MAX * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const glowCol = new THREE.BufferAttribute(new Float32Array(BEAM_MAX * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  glowGeo.setAttribute('position', glowPos);
  glowGeo.setAttribute('color', glowCol);
  const glows = new THREE.Points(glowGeo, new THREE.PointsMaterial({
    map: softRound(), size: 1.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glows.name = 'vehicle lamp glow';
  glows.frustumCulled = false;
  glows.visible = false;
  glows.renderOrder = 3;

  const bestD = new Float32Array(BEAM_MAX);
  const best: (THREE.Mesh | null)[] = new Array(BEAM_MAX).fill(null);
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const mtx = new THREE.Matrix4();
  const tint = new THREE.Color();
  const cam = new THREE.Vector3();

  const update = (camera: THREE.Camera, lamps: number): number => {
    if (lamps < BEAM_MIN_LAMPS) {
      mesh.visible = glows.visible = false;
      mesh.count = 0;
      return 0;
    }
    camera.getWorldPosition(cam);
    let n = 0;
    let w = 0; // refs kept (dead ones drop out)
    for (let i = 0; i < live.length; i++) {
      const m = live[i].deref();
      if (!m) continue;
      live[w++] = live[i];
      if (!m.parent || !m.visible || m.userData.blown || noBeam.has(m.userData.vehicle as VehicleType)) continue;
      const dx = m.position.x - cam.x, dz = m.position.z - cam.z;
      const d = dx * dx + dz * dz;
      if (d > BEAM_RANGE * BEAM_RANGE) continue;
      // Keep the nearest BEAM_MAX, sorted by distance, without allocating.
      let at = n < BEAM_MAX ? n : BEAM_MAX - 1;
      if (n >= BEAM_MAX && d >= bestD[at]) continue;
      while (at > 0 && bestD[at - 1] > d) {
        bestD[at] = bestD[at - 1];
        best[at] = best[at - 1];
        at--;
      }
      bestD[at] = d;
      best[at] = m;
      if (n < BEAM_MAX) n++;
    }
    live.length = w;
    let g = 0;
    for (let i = 0; i < n; i++) {
      const m = best[i]!;
      const type = m.userData.vehicle as VehicleType;
      const spot = headlightSpot(m.geometry);
      const half = bodyHalf(m.geometry);
      euler.set(m.rotation.x, m.rotation.y, 0, 'YXZ');
      quat.setFromEuler(euler);
      const nose = spot.z - 0.1;
      pos.set(0, 0.03, nose).applyQuaternion(quat).add(m.position); // on the road under the nose, tilting with the slope
      scale.set(half.wid * 2 + 1.6, 1, Math.min(14, 5 + VEHICLES[type].len * 0.7));
      mtx.compose(pos, quat, scale);
      mesh.setMatrixAt(i, mtx);
      const fade = 1 - Math.min(1, Math.max(0, (Math.sqrt(bestD[i]) - 45) / 25));
      tint.setRGB(1, 0.92, 0.7).multiplyScalar(lamps * fade);
      mesh.setColorAt(i, tint);
      const across = half.wid < 0.55 ? 0 : half.wid * 0.68;
      const k = lamps * fade;
      for (const front of [1, 0]) {
        for (let side = -1; side <= 1; side += 2) {
          if (!across && side > 0) continue;
          pos.set(side * across, spot.y, front ? spot.z + 0.12 : -half.len - 0.12).applyQuaternion(quat).add(m.position);
          glowPos.setXYZ(g, pos.x, pos.y, pos.z);
          if (front) glowCol.setXYZ(g, 0.9 * k, 0.78 * k, 0.5 * k);
          else glowCol.setXYZ(g, 0.55 * k, 0.05 * k, 0.03 * k);
          g++;
        }
      }
    }
    glowGeo.setDrawRange(0, g);
    glows.visible = g > 0;
    glowPos.needsUpdate = glowCol.needsUpdate = true;
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    return n;
  };
  return { mesh, glows, update };
}

let beams: BeamPool | undefined;

/**
 * Call once per frame. With `enabled` (high quality) the beams of the nearest lit vehicles are drawn
 * (two draw calls in all, none by day); otherwise nothing is built or drawn.
 */
export function updateHeadlightBeams(scene: THREE.Scene, camera: THREE.Camera, enabled: boolean): void {
  if (!enabled) {
    if (beams) beams.mesh.visible = beams.glows.visible = false;
    return;
  }
  if (!beams) {
    beams = createBeamPool();
    scene.add(beams.mesh, beams.glows);
  }
  beams.update(camera, lampGlow.value);
}

// ---- Soft shade under every vehicle -----------------------------------------------------------
// One InstancedMesh (one draw call) for all of them: yours, parked, traffic, cops and friends'.

const SHADE_MAX = 80;
const SHADE_RANGE = 130; // m from the camera

export interface ShadePool {
  readonly mesh: THREE.InstancedMesh;
  /** Put a patch under each vehicle standing in `scene`; returns how many are drawn. */
  update(scene: THREE.Scene, camera: THREE.Camera): number;
}

export function createShadePool(): ShadePool {
  const mat = new THREE.MeshBasicMaterial({
    map: softBox(),
    color: 0x140f1c,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat, SHADE_MAX);
  mesh.name = 'vehicle shade';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const mtx = new THREE.Matrix4();
  return {
    mesh,
    update(scene, camera) {
      const cx = camera.position.x, cz = camera.position.z;
      let n = 0, w = 0;
      for (let i = 0; i < live.length; i++) {
        const m = live[i].deref();
        if (!m) continue;
        live[w++] = live[i];
        if (n >= SHADE_MAX || m.parent !== scene || !m.visible || m.userData.noShade) continue;
        const dx = m.position.x - cx, dz = m.position.z - cz;
        if (dx * dx + dz * dz > SHADE_RANGE * SHADE_RANGE) continue;
        const half = bodyHalf(m.geometry);
        // Off a ramp the patch stays on the ground, and thins out under a high jump.
        const lift = (m.userData.lift as number | undefined) ?? 0;
        const k = 1 / (1 + lift * 0.12);
        quat.setFromEuler(euler.set(lift > 0 ? 0 : m.rotation.x, m.rotation.y, 0, 'YXZ'));
        pos.set(0, 0.14, 0).applyQuaternion(quat).add(m.position);
        pos.y -= lift;
        scale.set((half.wid * 2 + 1.3) * k, 1, (half.len * 2 + 1.3) * k);
        mesh.setMatrixAt(n++, mtx.compose(pos, quat, scale));
      }
      live.length = w;
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
      return n;
    },
  };
}

let shades: ShadePool | undefined;

/** Call once per frame, on every quality. */
export function updateVehicleShade(scene: THREE.Scene, camera: THREE.Camera): void {
  if (!shades) {
    shades = createShadePool();
    scene.add(shades.mesh);
  }
  shades.update(scene, camera);
}

/** A vehicle: its garage body (or `model`, such as the delivery scooter on a bike). `shade`: soft shade under it. */
export function buildVehicleMesh(type: VehicleType, colour: number, shade = true, model?: GarageId): THREE.Object3D {
  const mesh = vehicleBody(type, colour, model);
  if (!shade) mesh.userData.noShade = true;
  if (type === 'ambulance' && !model) mesh.add(ambulanceBar());
  return mesh;
}

/** Name of the ambulance's roof pods (a child of its body); modes/visuals.ts lights them. */
export const AMBULANCE_BAR = 'ambubar';

/** The garage ambulance's own roof pods, lights off. The geometry is built once and shared. */
function ambulanceBar(): THREE.Object3D {
  const pods = garageBeacon('ambulance');
  if (!pods) throw new Error('The ambulance has no roof lights');
  pods.name = AMBULANCE_BAR;
  pods.scale.setScalar(bodyScale('ambulance', 'ambulance'));
  return pods;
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

// Damage looks (tasks M.12, F.13): the same model, duller at each stage and more bent (BENT).
const STAGE_TINT = [0xffffff, 0xcdc7c0, 0xa29a92, 0x6f6963];
const BURNT = 0x2e2a2a;

/** 0 clean, 1 scratched, 2 dented, 3 battered (F.13). */
export function damageStage(hp: number): number {
  return hp > 75 ? 0 : hp > 50 ? 1 : hp > 25 ? 2 : 3;
}

/** Show a vehicle's damage, stage by stage; burnt out when wrecked. */
export function setDamageLook(mesh: THREE.Object3D, hp: number, blown = false): void {
  if (!(mesh instanceof THREE.Mesh)) return;
  mesh.userData.stage = damageStage(hp);
  mesh.userData.blown = blown || hp <= 0;
  if (hp >= 100 && !blown) mesh.userData.dentMask = 0; // repaired: the dents go with the damage
  applyBody(mesh);
}

const RIDER = 'rider';

/** Show (with a shirt colour) or remove the person on a bike, bicycle or cart. Other vehicles hide their driver. */
export function setRider(mesh: THREE.Object3D, shirt: number | null): void {
  const old = mesh.getObjectByName(RIDER);
  if (old) mesh.remove(old);
  const type = mesh.userData.vehicle as VehicleType;
  if (shirt === null || (type !== 'bike' && type !== 'bicycle' && type !== 'bullockCart')) return;
  const rider = seatedFigure(type, 0, shirt, mesh.userData.model as GarageId | undefined);
  rider.name = RIDER;
  mesh.add(rider);
}

function poseFor(type: VehicleType, seat: number): SeatedPose {
  if (type === 'bike' || type === 'bicycle') return seat === 0 ? 'driver' : 'pillion';
  // The lower pose fits under the car, auto and SUV roofs, and the lorry's high seats under its cab roof.
  return type === 'auto' || type === 'car' || type === 'suv' || type === 'lorry' || type === 'sports' || type === 'ambulance' ? 'low cabin' : 'cabin';
}

// Where a seated figure stands for a hip point on a cushion: lift by the thigh's lower face below
// the figure's origin, and move forward by the hip's distance behind it (playerModels seatedAvatar).
const HIP_TO_ORIGIN: Record<SeatedPose, readonly [number, number]> = {
  cabin: [0.085, 0.03],
  'low cabin': [0.1, 0.03],
  driver: [-0.795, 0.2],
  pillion: [-0.795, 0.2],
};

/** The sports car's roof is only 1.3 m: its people sit lower, reclined in bucket seats (legs stay inside the body). */
const SINK: Partial<Record<VehicleType, number>> = { sports: 0.2 };

/** Seat points (seat 0 is the driver) in the vehicle's own space, from the garage model's seat spots. */
export function seatPoint(type: VehicleType, seat: number, model?: GarageId): [number, number, number] {
  const id = bodyId(type, false, model);
  const seats = GARAGE_SEATS[id];
  const [x, y, z] = seats[Math.min(seat, seats.length - 1)];
  const k = bodyScale(type, id);
  const [dy, dz] = HIP_TO_ORIGIN[poseFor(type, seat)];
  return [x * k, y * k + dy - (SINK[type] ?? 0), z * k + dz];
}

/**
 * A person sitting in seat `seat` of a vehicle (task H.4; seat 0 is the driver or rider), to add as
 * a child of the vehicle mesh. On a bike the passenger sits astride behind the rider.
 */
export function seatedFigure(type: VehicleType, seat: number, shirt: number, model?: GarageId): THREE.Object3D {
  const m = seatedAvatar(shirt, poseFor(type, seat));
  m.position.set(...seatPoint(type, seat, model));
  m.name = 'seated';
  return m;
}
