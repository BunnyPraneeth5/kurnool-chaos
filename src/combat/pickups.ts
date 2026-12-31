import * as THREE from 'three';
import type { MapData } from '../map/types';
import type { CollisionWorld } from '../map/collision';
import { makeRng } from '../util/rng';
import { looseArm, lyingPose, shapeOf, type ArmId } from './arms';
import { PICKUP_WEAPONS, WEAPONS, type Weapon, type WeaponId } from './weapons';

// Weapon pickups (task M.9, Bunny's proposal): spots round the city on road edges, the same
// on every screen (seeded from the map), each giving one weapon (PICKUP_WEAPONS).
// Walk over one to take it; it comes back after 90 s (on your screen).
// Only the 12 nearest are drawn (6 on low quality): the weapon itself, turning over a soft light (A.15c).

const COUNT = 60;
const TAKE_M = 1.6;
const BACK_S = 90;
const DRAWN = 12;
const DRAW_M = 160;

/** The light under it says what kind it is: gold to hit with, blue guns, pink to throw. */
const LIGHT: Record<Weapon['kind'], number> = { melee: 0xffc23a, gun: 0x25d3ff, throw: 0xff5fc0 };
const LIGHT_M = 0.95;

/** Its trail in the air and its diamond on the map. */
export const PICKUP_COLOUR: Record<WeaponId, number> = {
  fists: 0xffffff,
  bat: 0xd9b97a,
  lathi: 0xa77b3f,
  pistol: 0xf2b33d,
  shotgun: 0x2c66c4,
  balloon: 0x4fa8e8,
  tomato: 0xd8342c,
  cracker: 0xe0762c,
  rifle: 0x4a5a3a,
  rocket: 0x5a6b4a,
  slipper: 0x3d8fd6,
  coconut: 0x7a5a32,
  grease: 0x1a1a1a,
  karam: 0xc8201c,
  grenade: 0x3f5a2a,
};

export interface Pickup {
  x: number;
  z: number;
  y: number;
  weapon: WeaponId;
  /** seconds until it is back (0 = there) */
  gone: number;
}

/** The pickup spots for a map: seeded, so every screen has the same ones. */
export function pickupSpots(map: MapData, world: Pick<CollisionWorld, 'heightAt'>): Pickup[] {
  const rand = makeRng(0x6b75726e); // "kurn"
  const nodes = map.graph.nodes;
  const out: Pickup[] = [];
  if (!nodes.length) return out;
  const pa = map.playArea;
  for (let tries = 0; out.length < COUNT && tries < COUNT * 40; tries++) {
    const [x, z] = nodes[Math.floor(rand() * nodes.length)];
    if (x < pa.minX || x > pa.maxX || z < pa.minZ || z > pa.maxZ) continue;
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < 180)) continue;
    // A little off the junction so it is not in the traffic's way.
    const ox = (rand() - 0.5) * 6, oz = (rand() - 0.5) * 6;
    out.push({ x: x + ox, z: z + oz, y: world.heightAt(x + ox, z + oz), weapon: PICKUP_WEAPONS[out.length % PICKUP_WEAPONS.length], gone: 0 });
  }
  return out;
}

const turn = new THREE.Matrix4(), flat = new THREE.Matrix4(), lean = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3(), at = new THREE.Vector3(), size = new THREE.Vector3().setScalar(LIGHT_M), tint = new THREE.Color();

/** A soft round light with a brighter ring. */
function lightMaterial(): THREE.Material {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    fog: true,
    vertexShader: `
varying vec2 vAt;
varying vec3 vTint;
#include <fog_pars_vertex>
void main() {
  vAt = position.xz;
  vTint = instanceColor;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  // A little nearer to the eye, as the light under vehicles: the road does not cut it.
  mvPosition.xyz *= 1.0 - min(0.8 / length(mvPosition.xyz), 0.3);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `
varying vec2 vAt;
varying vec3 vTint;
#include <fog_pars_fragment>
void main() {
  float r = length(vAt);
  float a = 0.62 * (1.0 - smoothstep(0.0, 0.95, r)) + 0.55 * (1.0 - smoothstep(0.0, 0.07, abs(r - 0.74)));
  if (a < 0.01) discard;
  gl_FragColor = vec4(vTint, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
}

export class Pickups {
  readonly list: Pickup[];
  private readonly meshes: THREE.Mesh[] = [];
  /** all the lights on the ground: one draw call */
  private readonly lights: THREE.InstancedMesh;
  private t = 0;

  constructor(map: MapData, private readonly world: Pick<CollisionWorld, 'heightAt'>, scene: THREE.Scene, drawn = DRAWN) {
    this.list = pickupSpots(map, world);
    this.lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), lightMaterial(), drawn);
    this.lights.name = 'light under weapons';
    this.lights.frustumCulled = false;
    this.lights.setColorAt(0, tint); // from the start: the shader is made with colours
    this.lights.count = 0;
    this.lights.visible = false;
    scene.add(this.lights);
    for (let i = 0; i < drawn; i++) {
      const m = looseArm();
      m.matrixAutoUpdate = false;
      scene.add(m);
      this.meshes.push(m);
    }
  }

  /** One frame near (x, z): returns the weapon walked over, if any. */
  update(dt: number, x: number, z: number, y: number, onFoot: boolean): WeaponId | null {
    this.t += dt;
    let took: WeaponId | null = null;
    const near: Pickup[] = [];
    for (const p of this.list) {
      if (p.gone > 0) {
        p.gone = Math.max(0, p.gone - dt);
        continue;
      }
      const d = Math.hypot(p.x - x, p.z - z);
      if (onFoot && !took && d < TAKE_M && Math.abs(p.y - y) < 2) {
        took = p.weapon;
        p.gone = BACK_S;
        continue;
      }
      if (d < DRAW_M) near.push(p);
    }
    near.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    for (let i = 0; i < this.meshes.length; i++) {
      const m = this.meshes[i];
      const p = near[i];
      m.visible = !!p;
      if (!p) continue;
      const id = p.weapon as ArmId; // never fists
      m.geometry = shapeOf(id);
      // Its own place in the turn, so it does not jump when another one comes near.
      turn.makeRotationY(this.t * 1.5 + p.x).setPosition(p.x, p.y + 0.95 + Math.sin(this.t * 2 + p.z) * 0.08, p.z);
      m.matrix.multiplyMatrices(turn, lyingPose(id));
      m.matrixWorldNeedsUpdate = true;
      this.lights.setMatrixAt(i, this.onGround(p));
      this.lights.setColorAt(i, tint.setHex(LIGHT[WEAPONS[id].kind]));
    }
    const n = Math.min(near.length, this.meshes.length);
    this.lights.count = n;
    this.lights.visible = n > 0;
    if (n) {
      this.lights.instanceMatrix.needsUpdate = true;
      this.lights.instanceColor!.needsUpdate = true;
    }
    return took;
  }

  /** Flat on the road, also on a slope. */
  private onGround(p: Pickup): THREE.Matrix4 {
    const h = (dx: number, dz: number): number => this.world.heightAt(p.x + dx, p.z + dz, p.y);
    up.set(h(-1, 0) - h(1, 0), 2, h(0, -1) - h(0, 1)).normalize();
    return flat.compose(at.set(p.x, p.y + 0.2, p.z), lean.setFromUnitVectors(UP, up), size);
  }

  /** Minimap diamonds for pickups that are there. */
  dots(): { x: number; z: number; colour: string }[] {
    return this.list.filter((p) => p.gone <= 0).map((p) => ({ x: p.x, z: p.z, colour: `#${PICKUP_COLOUR[p.weapon].toString(16).padStart(6, '0')}` }));
  }

  /** For the guide. */
  static what(): string {
    return PICKUP_WEAPONS.map((id) => WEAPONS[id].name).join(', ');
  }
}
