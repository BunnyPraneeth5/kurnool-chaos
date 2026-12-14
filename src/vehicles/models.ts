import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VEHICLES, VEHICLE_TYPES, type VehicleType } from './params';
import { seatedAvatar } from '../player/playerModels';
import { GARAGE_SEATS, GARAGE_SIZE, garageBaseGeometry, garageMaterial, type GarageId } from '../assets/garageVehicles';

type SeatedPose = Parameters<typeof seatedAvatar>[1];

// Vehicles wear Antigravity's garage models (below). The little box-part builder here is left for
// the cow. Noses point along +z.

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
varying float vLamp;
float dentNoise(vec3 q, float k) {
  return fract(sin(q.x * 12.99 + q.y * 78.23 + q.z * 37.72 + k * 9.17) * 43758.55) * 2.0 - 1.0;
}`;
const DENT = `
if (uDent > 0.0) {
  vec3 q = floor(position * 50.0 + 0.5);
  float k = uDent * clamp((position.y - 0.3) * 2.0, 0.0, 1.0);
  transformed += vec3(dentNoise(q, 1.0), dentNoise(q, 2.0) - 0.4, dentNoise(q, 3.0)) * k;
}`;
// part: 0 fixed colour, 1 paint, 2 headlight, 3 tail light (GARAGE_PART).
const PAINT = `
vColor.rgb *= mix(vec3(1.0), uPaint, step(0.5, part) * step(part, 1.5));
vLamp = part > 1.5 ? part - 1.0 : 0.0;`;
const BODY_FRAGMENT = `
uniform float uLamps;
varying float vLamp;`;
const GLOW = `
if (vLamp > 0.5) totalEmissiveRadiance += diffuseColor.rgb * uLamps * (vLamp < 1.5 ? 1.6 : 1.2);`;

/** One vehicle's own material: shares the shader with every other vehicle, holds its paint and damage. */
function bodyMaterial(colour: number): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas });
  const uPaint = { value: new THREE.Color(colour) };
  const uDent = { value: 0 };
  mat.userData.uDent = uDent;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPaint = uPaint;
    shader.uniforms.uDent = uDent;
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

/** A vehicle: its garage body (or `model`, such as the delivery scooter on a bike) and a soft shadow. */
export function buildVehicleMesh(type: VehicleType, colour: number, shadow = true, model?: GarageId): THREE.Object3D {
  const mesh = vehicleBody(type, colour, model);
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
  return type === 'auto' || type === 'car' || type === 'suv' || type === 'lorry' ? 'low cabin' : 'cabin';
}

// Where a seated figure stands for a hip point on a cushion: lift by the thigh's lower face below
// the figure's origin, and move forward by the hip's distance behind it (playerModels seatedAvatar).
const HIP_TO_ORIGIN: Record<SeatedPose, readonly [number, number]> = {
  cabin: [0.085, 0.03],
  'low cabin': [0.1, 0.03],
  driver: [-0.795, 0.2],
  pillion: [-0.795, 0.2],
};

/** Seat points (seat 0 is the driver) in the vehicle's own space, from the garage model's seat spots. */
export function seatPoint(type: VehicleType, seat: number, model?: GarageId): [number, number, number] {
  const id = bodyId(type, false, model);
  const seats = GARAGE_SEATS[id];
  const [x, y, z] = seats[Math.min(seat, seats.length - 1)];
  const k = bodyScale(type, id);
  const [dy, dz] = HIP_TO_ORIGIN[poseFor(type, seat)];
  return [x * k, y * k + dy, z * k + dz];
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
