import * as THREE from 'three';
import { solid, surface } from '../world/surfaces';
import { hdrUniform } from '../world/hdr';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEHICLES, type VehicleType } from './params';
import { playerLook, seated, type Look, type SeatPose } from '../people/figure';
import { softBox } from '../world/soft';
import { policeShape, policeWriting, isPoliceBody, POLICE_BODIES, POLICE_SEATS, type PoliceBody } from '../police/fleet';
import { flashMat } from '../police/flash';
import { GARAGE_SIZE, garageBaseGeometry, garageMaterial } from '../assets/garageVehicles';
import { isLook, LOOKS, lookShape, lookWriting, type LookId } from './looks';

// Vehicles wear the smooth looks of vehicles/looks (A.15f); only the police car of the game rounds is
// still a garage model. The little box-part builder here is left for the cow. Noses point along +z.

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

// Vehicle bodies: each shape is built once with its paint in white and a per-vertex 'part' tag (paint,
// headlight, tail light); each vehicle's own material paints, dents and darkens it on the graphics
// chip, and lights its lamps at night. So a new colour or a crash never builds a model mid-game
// (building one took 15 to 40 ms on a laptop, a stutter each time a new colour came near).
const BODY: Record<VehicleType, LookId> = {
  car: 'familyCar',
  auto: 'auto',
  bike: 'bike',
  bus: 'cityBus',
  lorry: 'lorry',
  suv: 'suv',
  bicycle: 'bicycle',
  bullockCart: 'bullockCart',
  sports: 'sportsCar',
  ambulance: 'ambulance',
};
/** Half of the car colours are the small car, the green bus is the express, and only the boss drives a white SUV. Same on every screen. */
const BY_COLOUR: Partial<Record<VehicleType, Record<number, LookId>>> = {
  car: { 0xe4573d: 'smallCar', 0xf2b33d: 'smallCar', 0x49b08c: 'smallCar', 0xf08a5d: 'smallCar' },
  bus: { 0x2f7d5a: 'expressBus' },
  suv: { 0xffffff: 'bossSuv' },
};
let policeCar: THREE.BufferGeometry | undefined;

/** What a vehicle can wear: one of the looks, a police body of the stars (src/police), or the police car of the game rounds. */
export type BodyId = LookId | PoliceBody | 'police';

/** Which body a vehicle wears: its own `model` if given, the police car for a cop car, else its type's, in this colour. */
export function bodyId(type: VehicleType, police = false, model?: BodyId, colour = -1): BodyId {
  if (model) return model;
  if (police && type === 'car') return 'police';
  return BY_COLOUR[type]?.[colour] ?? BODY[type];
}

/** How much the garage police car is scaled to the length of the game's car. */
export const POLICE_CAR_SCALE = VEHICLES.car.len / GARAGE_SIZE.police.len;

/** A body, paint in white. Built once. */
export function bodyGeometry(id: BodyId): THREE.BufferGeometry {
  if (isLook(id)) return lookShape(id).body;
  if (isPoliceBody(id)) return policeShape(id).body;
  if (!policeCar) {
    policeCar = garageBaseGeometry(id).clone().scale(POLICE_CAR_SCALE, POLICE_CAR_SCALE, POLICE_CAR_SCALE);
    if (!policeCar.attributes.part) throw new Error('The garage police car has no part tags');
    policeCar.computeBoundingSphere();
  }
  return policeCar;
}

const atlas = (garageMaterial as THREE.MeshLambertMaterial).map;
/** How bright vehicle lamps glow, 0 by day to 1 at night (follows the street lamps). */
const lampGlow = { value: 0 };

/** Lamps on every vehicle follow the time of day (call from the sky's look). */
export function setVehicleLamps(k: number): void {
  lampGlow.value = k;
}
export function lampBrightness(): number {
  return lampGlow.value;
}
/** Lamps that are off still catch a little light, so a parked vehicle is easy to find. */
const LIGHTS_OFF = 0.12;

// Dents: worked out per vertex on the chip, as soft waves about half a metre long, so a lamp or a
// mirror moves as a whole with the panel it sits on; the shading buckles too. Wheels stay on the road.
const BODY_VERTEX = `
attribute float part;
uniform vec3 uPaint;
uniform float uDent;
uniform vec4 uDentSide;
uniform vec2 uHalf;
uniform vec2 uBrake;
uniform float uWords;
varying float vLamp;
vec3 dentWave(vec3 q) {
  return 0.6 * sin(q.yzx * 6.1 + q.zxy * 9.3 + vec3(0.7, 2.9, 4.4)) + 0.4 * sin(q.zxy * 15.7 - q.xyz * 11.9 + vec3(5.1, 1.3, 3.6));
}
float dentDepth(vec3 at) {
  float k = uDent * clamp((at.y - 0.3) * 2.0, 0.0, 1.0);
  if (dot(uDentSide, vec4(1.0)) > 0.5) {
    // Only the sides that were hit, easing off over the outer half of the body.
    float fz = at.z / uHalf.x, fx = at.x / uHalf.y;
    k *= max(max(uDentSide.x * smoothstep(0.5, 1.0, fz), uDentSide.y * smoothstep(0.5, 1.0, -fz)),
             max(uDentSide.z * smoothstep(0.5, 1.0, fx), uDentSide.w * smoothstep(0.5, 1.0, -fx)));
  }
  return k;
}`;
const DENT = `
if (uDent > 0.0) transformed += (dentWave(position) - vec3(0.0, 0.35, 0.0)) * dentDepth(position);`;
const DENT_SHADE = `
if (uDent > 0.0) objectNormal = normalize(objectNormal + dentWave(position + 0.21) * dentDepth(position) * 4.5);`;
// part: 0 fixed colour, 1 paint, 2 headlight, 3 tail light (GARAGE_PART), 4 a light line, 5 writing with a choice (police/kit.ts).
const PAINT = `
vColor.rgb *= mix(vec3(1.0), uPaint, step(0.5, part) * step(part, 1.5));
vLamp = part > 1.5 && part < 4.5 ? part - 1.0 : 0.0;`;
const WORDS = `
#ifdef USE_MAP
if (part > 4.5) vMapUv.y -= uWords;
#endif`;
const BODY_FRAGMENT = `
uniform float uLamps;
uniform float uOn;
uniform float uHdr;
uniform vec2 uBrake;
varying float vLamp;`;
// Tail lamps also glow bright red when braking (uBrake.x) and dim white when reversing (uBrake.y), day or night.
// With uHdr they are far brighter than white, so they glow (world/glow.ts).
const GLOW = `
if (vLamp > 2.5) totalEmissiveRadiance += diffuseColor.rgb * uOn * (0.3 + uLamps * mix(0.7, 2.4, uHdr));
else if (vLamp > 0.5) {
  totalEmissiveRadiance += diffuseColor.rgb * uLamps * uOn * (vLamp < 1.5 ? mix(1.6, 9.0, uHdr) : mix(1.2, 2.2, uHdr));
  if (vLamp > 1.5) totalEmissiveRadiance += (vec3(2.4, 0.1, 0.07) * uBrake.x + vec3(0.9) * uBrake.y) * (1.0 + 2.0 * uHdr);
}`;

/** One vehicle's own material: shares the shader with every other vehicle, holds its paint and damage. */
function bodyMaterial(colour: number): THREE.MeshLambertMaterial {
  const mat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas }), 'vehicle');
  const uPaint = { value: new THREE.Color(colour) };
  const uDent = { value: 0 };
  const uDentSide = { value: new THREE.Vector4() };
  const uHalf = { value: new THREE.Vector2(2, 1) };
  const uBrake = { value: new THREE.Vector2() };
  const uOn = { value: 1 };
  const uWords = { value: 0 };
  mat.userData.uDent = uDent;
  mat.userData.uDentSide = uDentSide;
  mat.userData.uHalf = uHalf;
  mat.userData.uBrake = uBrake;
  mat.userData.uOn = uOn;
  mat.userData.uWords = uWords;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaint = uPaint;
    shader.uniforms.uDent = uDent;
    shader.uniforms.uDentSide = uDentSide;
    shader.uniforms.uHalf = uHalf;
    shader.uniforms.uBrake = uBrake;
    shader.uniforms.uLamps = lampGlow;
    shader.uniforms.uOn = uOn;
    shader.uniforms.uWords = uWords;
    shader.uniforms.uHdr = hdrUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${BODY_VERTEX}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${DENT_SHADE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${DENT}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>${WORDS}`)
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
  const id = bodyId(type, !!u.police, u.model as BodyId | undefined, u.colour as number);
  const geo = bodyGeometry(id);
  let mat = u.bodyMat as THREE.MeshLambertMaterial | undefined;
  if (!mat) mat = u.bodyMat = bodyMaterial(u.colour as number);
  mat.map = isLook(id) ? lookWriting() : isPoliceBody(id) ? policeWriting() : atlas;
  mat.color.setHex(blown ? BURNT : STAGE_TINT[stage]);
  (mat.userData.uDent as { value: number }).value = BENT[blown ? 3 : stage];
  const half = bodyHalf(geo);
  (mat.userData.uHalf as { value: THREE.Vector2 }).value.set(half.len, half.wid);
  const words = isLook(id) ? lookShape(id).words : null;
  (mat.userData.uWords as { value: number }).value = words?.count ? ((u.words as number) % words.count) * words.step : 0;
  writeMask(mat, (u.dentMask as number | undefined) ?? 0);
  if (mesh.geometry !== geo) mesh.geometry = geo;
  if (mesh.material !== mat) mesh.material = mat;
}

let wordsAt = Date.now() % 65536;
/** A new number for each vehicle, other ones each time you play. Its own row: the street's random numbers stay as they are. */
const nextWords = (): number => (wordsAt = (wordsAt * 25173 + 13849) % 65536) >> 6;

function vehicleBody(type: VehicleType, colour: number, model?: BodyId): THREE.Mesh {
  // Made with its body right away (no throwaway geometry and material); applyBody gives it its own paint.
  const mesh = solid(new THREE.Mesh(bodyGeometry(bodyId(type, false, model, colour)), bodyMat));
  mesh.rotation.order = 'YXZ';
  mesh.userData.vehicle = type;
  mesh.userData.colour = colour;
  if (model) mesh.userData.model = model;
  mesh.userData.words = nextWords(); // which of its lines an auto shows behind
  applyBody(mesh);
  live.push(new WeakRef(mesh));
  return mesh;
}

/** The same auto in a new body (taken out of traffic) keeps the line it had behind. */
export function sameWords(from: THREE.Object3D, to: THREE.Object3D): void {
  if (!(to instanceof THREE.Mesh)) return;
  to.userData.words = from.userData.words;
  applyBody(to);
}

/** The light on the road under a vehicle at night (null: none). */
export function underGlow(mesh: THREE.Mesh): THREE.Color | null {
  const u = mesh.userData, id = bodyId(u.vehicle as VehicleType, !!u.police, u.model as BodyId | undefined, u.colour as number);
  return isLook(id) ? lookShape(id).under : null;
}

/** Put a vehicle in or out of its police body (cop cars wear the garage police car). */
export function setPoliceBody(mesh: THREE.Object3D, on: boolean): void {
  if (!(mesh instanceof THREE.Mesh) || !!mesh.userData.police === on) return;
  mesh.userData.police = on;
  applyBody(mesh);
}

const FLASH = 'police lamps';
/** The police body each kind of vehicle wears when the computer's police drive it: one for each step of the stars. */
const COP_BODY: Partial<Record<VehicleType, PoliceBody>> = { bike: 'policeBike', car: 'policeJeep', suv: 'blackSuv', lorry: 'policeVan' };

/**
 * Put a vehicle in its police body of the stars (A.15b), its red and blue lamps flashing with the
 * others. `open`: the van with its back doors open.
 */
export function setCopBody(mesh: THREE.Object3D, open = false): void {
  const type = mesh.userData.vehicle as VehicleType, body = COP_BODY[type];
  if (!(mesh instanceof THREE.Mesh) || !body) throw new Error(`The police have no ${type}`);
  const id: PoliceBody = body === 'policeVan' && open ? 'policeVanOpen' : body;
  if (mesh.userData.model === id) return;
  mesh.userData.model = id;
  applyBody(mesh);
  const flash = policeShape(id).flash;
  if (flash && !mesh.getObjectByName(FLASH)) {
    const lamps = new THREE.Mesh(flash, flashMat);
    lamps.name = FLASH;
    mesh.add(lamps);
  }
}

let boardMat: THREE.MeshLambertMaterial | undefined;
/** For the STOP boards: the vehicles' paint, with the police writing. */
export const policeBoardMat = (): THREE.MeshLambertMaterial => (boardMat ??= Object.assign(bodyMat.clone(), { map: policeWriting() }));

/** Its lamps go dark (a wreck, or stolen), or flash again. */
export function setCopLamps(mesh: THREE.Object3D, on: boolean): void {
  const lamps = mesh.getObjectByName(FLASH);
  if (lamps) lamps.visible = on;
}

/**
 * Every body once, for the loading screen: drawn under the ground for a couple of frames,
 * so the models are built, sent to the graphics chip and the shader is ready before play.
 */
export function vehicleWarmup(): THREE.Object3D {
  const group = new THREE.Group();
  group.name = 'vehicle warm-up';
  const bodies: [VehicleType, boolean, BodyId?][] = [
    ['car', true],
    ...[...LOOKS, ...POLICE_BODIES].map((b): [VehicleType, boolean, BodyId] => ['car', false, b]),
  ];
  let frames = 0;
  for (const [type, police, model] of bodies) {
    const mesh = vehicleBody(type, 0xffffff, model);
    if (police) setPoliceBody(mesh, true);
    mesh.position.y = -200;
    mesh.frustumCulled = false;
    if (model === 'ambulance') {
      const pods = ambulanceBar(); // its roof pods: the geometry is built here, not mid-game
      pods.frustumCulled = false;
      mesh.add(pods);
    }
    group.add(mesh);
  }
  const lamps = new THREE.Mesh(policeShape('policeJeep').flash!, flashMat);
  lamps.frustumCulled = false;
  group.children[0].add(lamps);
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
export function bodyHalf(geo: THREE.BufferGeometry): { len: number; wid: number } {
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

// ---- Every vehicle on the map, for its lights and shade -----------------------------------------

const live: WeakRef<THREE.Mesh>[] = [];

/** Every vehicle body made so far that is still in use (also those not in the scene now). */
export function eachBody(cb: (mesh: THREE.Mesh) => void): void {
  let w = 0; // refs kept (dead ones drop out)
  for (let i = 0; i < live.length; i++) {
    const m = live[i].deref();
    if (!m) continue;
    live[w++] = live[i];
    cb(m);
  }
  live.length = w;
}

/** Headlights and tail lights on or off: a parked vehicle has them off. (Its beams: headlights.ts.) */
export function setLightsOn(mesh: THREE.Object3D, on: boolean): void {
  if (!!mesh.userData.lightsOff === !on) return;
  mesh.userData.lightsOff = !on;
  const u = ((mesh as THREE.Mesh).material as THREE.Material | undefined)?.userData.uOn as { value: number } | undefined;
  if (u) u.value = on ? 1 : LIGHTS_OFF;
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

/** A vehicle: its body (or `model`, such as the delivery scooter on a bike). `shade`: soft shade under it. */
export function buildVehicleMesh(type: VehicleType, colour: number, shade = true, model?: BodyId): THREE.Object3D {
  const mesh = vehicleBody(type, colour, model);
  if (!shade) mesh.userData.noShade = true;
  if (type === 'ambulance' && !model) mesh.add(ambulanceBar());
  return mesh;
}

/** Name of the ambulance's roof pods (a child of its body); modes/visuals.ts lights them. */
export const AMBULANCE_BAR = 'ambubar';

let barMat: THREE.MeshBasicMaterial | undefined;
/** The ambulance's roof lamps, lights off (red on the left of their little picture, white on the right). */
function ambulanceBar(): THREE.Object3D {
  const lamps = lookShape('ambulance').flash;
  if (!lamps) throw new Error('The ambulance has no roof lights');
  if (!barMat) {
    const map = new THREE.DataTexture(new Uint8Array([150, 30, 30, 255, 120, 120, 126, 255]), 2, 1);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
    barMat = new THREE.MeshBasicMaterial({ map });
  }
  const bar = new THREE.Mesh(lamps, barMat);
  bar.name = AMBULANCE_BAR;
  return bar;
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
  const mesh = solid(new THREE.SkinnedMesh(cowGeometry, bodyMat));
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
  if (hp <= 0) setCopLamps(mesh, false); // a wreck does not flash
  applyBody(mesh);
}

const RIDER = 'rider';

/** Vehicles without walls: the people in them can be seen (the others hide their driver, and you as a passenger). */
export const isOpen = (type: VehicleType, model?: BodyId): boolean => model === 'policeJeep' || type === 'bike' || type === 'bicycle' || type === 'bullockCart' || type === 'auto';

/** Show (a look, or the player's in a shirt colour) or remove the person driving an open vehicle. */
export function setRider(mesh: THREE.Object3D, who: Look | number | null): void {
  const old = mesh.getObjectByName(RIDER);
  if (old) mesh.remove(old);
  const type = mesh.userData.vehicle as VehicleType;
  const model = mesh.userData.model as BodyId | undefined;
  if (who === null || !isOpen(type, model)) return;
  const rider = seatedFigure(type, 0, who, model);
  rider.name = RIDER;
  mesh.add(rider);
}

function poseFor(type: VehicleType, seat: number, model?: BodyId): SeatPose {
  if (model === 'policeJeep') return 'cabin';
  if (type === 'bike' || type === 'bicycle') return seat > 0 ? 'pillion' : type === 'bike' ? 'driver' : 'cycle';
  // The lower pose fits under the car, auto and SUV roofs, and the lorry's high seats under its cab roof.
  return type === 'auto' || type === 'car' || type === 'suv' || type === 'lorry' || type === 'sports' || type === 'ambulance' ? 'low cabin' : 'cabin';
}

// A seated figure's origin is the point it sits on: a touch into the cushion, and the hips a little
// behind the seat spot on a bike, so the hands reach the bars.
const HIP_TO_ORIGIN: Record<SeatPose, readonly [number, number]> = {
  cabin: [-0.02, -0.02],
  'low cabin': [-0.02, -0.02],
  driver: [-0.02, 0.02],
  cycle: [-0.02, 0.08],
  pillion: [-0.02, -0.02],
};

/** The sports car's roof is only 1.3 m: its people sit lower, reclined in bucket seats (legs stay inside the body). */
const SINK: Partial<Record<VehicleType, number>> = { sports: 0.2 };

/** Seat points (seat 0 is the driver) in the vehicle's own space, from the body's own spots. */
export function seatPoint(type: VehicleType, seat: number, model?: BodyId): [number, number, number] {
  const id = bodyId(type, false, model);
  if (id === 'police') throw new Error('The garage police car hides its people');
  const seats = isPoliceBody(id) ? POLICE_SEATS[id] : lookShape(id).seats;
  const [x, y, z] = seats[Math.min(seat, seats.length - 1)];
  const [dy, dz] = HIP_TO_ORIGIN[poseFor(type, seat, model)];
  return [x, y + dy - (SINK[type] ?? 0), z + dz];
}

/**
 * A person sitting in seat `seat` of a vehicle (task H.4; seat 0 is the driver or rider), to add as
 * a child of the vehicle mesh. On a bike the passenger sits astride behind the rider.
 */
export function seatedFigure(type: VehicleType, seat: number, who: Look | number, model?: BodyId): THREE.Object3D {
  const m = seated(typeof who === 'number' ? playerLook(who) : who, poseFor(type, seat, model));
  m.position.set(...seatPoint(type, seat, model));
  m.name = 'seated';
  return m;
}
