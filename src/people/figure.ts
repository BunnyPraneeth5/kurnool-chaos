// Turns the designs into figures for the game: every design is built once, with a simple version for
// far away; moving figures share those shapes and bring only their own bones. People in vehicles are
// one still shape, sitting.
import * as THREE from 'three';
import { solid } from '../world/surfaces';
import { DESIGNS, type Design, type Dress, type Who } from './designs';
import { makeRig, type Rig } from './rig';
import { Motion, sitDown } from './motion';
import { detail } from './shapes';

export interface Look { who: Who; dress?: Dress }
/** Seen from further away than this (m) a person is drawn in the simple shape. */
let nearM = 16, coarse = 1;
/** Say how fine people are. Before the first person is made. */
export function setPeopleDetail(level: 'low' | 'high'): void {
  detail.k = level === 'high' ? 0.6 : 0.36;
  nearM = level === 'high' ? 16 : 9;
  coarse = level === 'high' ? 1 : 1.35;
}
export const nearPeople = (): number => nearM;

/** Smooth, coloured by its points: people who move, and the still ones in vehicles. */
export const personMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
/** F.6 natukodi pulusu: the same colours, flushed red. */
const redMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xff5a46, emissive: 0x3a0800 });

interface Made { design: Design; simple: THREE.BufferGeometry }
const made = new Map<string, Made>();
const keyOf = (look: Look): string => look.who + (look.dress ? JSON.stringify(look.dress) : '');

/** The shapes of a design, built the first time they are asked for. */
export function shapesOf(look: Look): Made {
  const key = keyOf(look);
  let m = made.get(key);
  if (!m) {
    const design = DESIGNS[look.who](look.dress);
    made.set(key, (m = { design, simple: simpler(design.geometry) }));
  }
  return m;
}

/**
 * The same shape with far fewer points: all points of one bone inside a small box become one.
 * Head and hands keep smaller boxes, so faces and fists stay readable.
 */
export function simpler(g: THREE.BufferGeometry, rough = 1): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, index = g.index!;
  const boxes = new Map<string, number>(), to = new Uint32Array(p.count), sum: number[][] = [], first: number[] = [];
  for (let i = 0; i < p.count; i++) {
    let bone = 0;
    for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, bone)) bone = k;
    bone = si.getComponent(i, bone);
    const y = p.getY(i), head = y > 1.52, box = (head ? 0.044 : bone === 7 || bone === 13 ? 0.04 : 0.062) * coarse * rough;
    // Light and dark stay apart, so eyes, hair and hems keep their edges.
    const light = Math.round(Math.sqrt(c.getX(i) * 0.3 + c.getY(i) * 0.6 + c.getZ(i) * 0.1) * (head ? 4 : 2));
    // The outside and the lining of open clothes stay apart: their light would cancel out to black.
    const lining = bone <= 1 && n.getX(i) * p.getX(i) + n.getZ(i) * p.getZ(i) < 0 ? 1 : 0;
    const key = `${bone},${light},${lining},${Math.floor(p.getX(i) / box + 0.5)},${Math.floor(y / box)},${Math.floor(p.getZ(i) / box + 0.5)}`;
    let at = boxes.get(key);
    if (at === undefined) {
      boxes.set(key, (at = sum.length));
      sum.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      first.push(i);
    }
    to[i] = at;
    const s = sum[at];
    s[0] += p.getX(i); s[1] += y; s[2] += p.getZ(i);
    s[3] += n.getX(i); s[4] += n.getY(i); s[5] += n.getZ(i);
    s[6] += c.getX(i); s[7] += c.getY(i); s[8] += c.getZ(i);
    s[9]++;
  }
  const count = sum.length, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), bones = new Uint16Array(count * 4), weights = new Float32Array(count * 4);
  sum.forEach((s, i) => {
    const long = Math.hypot(s[3], s[4], s[5]) || 1;
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = s[k] / s[9]; nor[i * 3 + k] = s[3 + k] / long; col[i * 3 + k] = s[6 + k] / s[9]; }
    for (let k = 0; k < 4; k++) { bones[i * 4 + k] = si.getComponent(first[i], k); weights[i * 4 + k] = sw.getComponent(first[i], k); }
  });
  const faces: number[] = [], seen = new Set<string>();
  for (let i = 0; i < index.count; i += 3) {
    const a = to[index.getX(i)], b = to[index.getX(i + 1)], d = to[index.getX(i + 2)];
    if (a === b || b === d || a === d) continue;
    const key = [a, b, d].sort((x, y) => x - y).join();
    if (seen.has(key)) continue;
    seen.add(key);
    faces.push(a, b, d);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
  out.setIndex(faces);
  return out;
}

const eye = new THREE.Vector3(), at = new THREE.Vector3();

/** One moving person. `mesh` stands on y 0 and looks along +z. */
export class Person {
  readonly mesh: THREE.SkinnedMesh;
  readonly rig: Rig;
  readonly motion: Motion;
  readonly name: string;
  readonly about: string;
  readonly tall: number;

  constructor(readonly look: Look, /** always drawn in full (the test pages) */ full = false) {
    const { design, simple } = shapesOf(look);
    this.name = design.name;
    this.about = design.about;
    this.tall = design.tall;
    this.mesh = solid(new THREE.SkinnedMesh(design.geometry, personMaterial));
    this.rig = makeRig(design.spec);
    this.mesh.add(this.rig.hips);
    this.mesh.bind(new THREE.Skeleton(this.rig.all, design.spec.inverses), new THREE.Matrix4());
    // Any pose fits in this ball, so nothing has to be measured again as they move.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
    this.mesh.scale.setScalar(design.tall);
    this.motion = new Motion(this.rig, look.who, design.tall);
    // Words on clothes are painted on a canvas, which only a page has (the unit tests run without one).
    if (typeof document !== 'undefined') for (const make of design.signs) {
      const sign = make();
      sign.position.sub(this.rig.chestAt);
      this.rig.chest.add(sign);
    }
    if (!full) this.mesh.onBeforeRender = swap(this.mesh, design.geometry, simple);
  }

  setRed(on: boolean): void { this.mesh.material = on ? redMaterial : personMaterial; }
  /** F.11 big heads. */
  setBigHead(on: boolean): void { this.rig.head.scale.setScalar(on ? 2.1 : 1); }
  /** Give the bones' own memory back; it is made again if this person is drawn again. */
  rest(): void { this.mesh.skeleton.dispose(); }
}

/** Colours without a name of their own are the player's design in a shirt of that colour. */
export const playerLook = (shirt: number): Look => ({ who: 'player', dress: { shirt, armed: true } });

export type SeatPose = 'driver' | 'cycle' | 'pillion' | 'cabin' | 'low cabin';
/** How big somebody sits, so that heads stay under the roof. */
const SEAT_SCALE: Record<SeatPose, readonly [number, number, number]> = { driver: [0.88, 0.88, 0.88], cycle: [0.88, 0.88, 0.88], pillion: [0.88, 0.88, 0.88], cabin: [0.88, 0.88, 0.88], 'low cabin': [0.78, 0.7, 0.78] };
const seats = new Map<string, THREE.BufferGeometry>();

/** Somebody sitting: a still shape with the point they sit on at the origin. */
export function seated(look: Look, pose: SeatPose): THREE.Mesh {
  const near = seatShape(look, pose, true), far = seatShape(look, pose, false), mesh = solid(new THREE.Mesh(near, personMaterial));
  mesh.onBeforeRender = swap(mesh, near, far);
  return mesh;
}

function seatShape(look: Look, pose: SeatPose, near: boolean): THREE.BufferGeometry {
  const key = `${keyOf(look)}|${pose}|${near}`;
  let g = seats.get(key);
  if (!g) {
    const { design, simple } = shapesOf(look), rig = makeRig(design.spec);
    sitDown(rig, pose === 'low cabin' ? 'cabin' : pose);
    g = bake(near ? design.geometry : simple, rig, design.spec.inverses);
    g.translate(0, -0.8, 0).scale(...SEAT_SCALE[pose]);
    g.computeBoundingSphere();
    seats.set(key, g);
  }
  return g;
}

/** Somebody who only stands there, in a very simple shape: for the still people of a place, put together into one. */
export function standing(look: Look): THREE.BufferGeometry {
  const { design } = shapesOf(look), rig = makeRig(design.spec), motion = new Motion(rig, look.who, design.tall);
  for (let i = 0; i < 30; i++) motion.update(1 / 30, { speed: 0, plain: true });
  return bake(simpler(design.geometry, 1.9), rig, design.spec.inverses).scale(design.tall, design.tall, design.tall);
}

/** The full shape close by, the simple one further away (it takes effect in the next picture). */
function swap(mesh: THREE.Mesh, near: THREE.BufferGeometry, far: THREE.BufferGeometry): THREE.Object3D['onBeforeRender'] {
  return (_r, _s, camera) => {
    const d = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(at.setFromMatrixPosition(mesh.matrixWorld));
    mesh.geometry = d > nearM * (mesh.geometry === far ? 0.92 : 1) ? far : near;
  };
}

/** Freeze a shape in the pose its bones have now. */
function bake(g: THREE.BufferGeometry, rig: Rig, inverses: THREE.Matrix4[]): THREE.BufferGeometry {
  rig.hips.updateMatrixWorld(true);
  const m = rig.all.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inverses[i])), out = new THREE.BufferGeometry();
  const p = g.attributes.position, n = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = new Float32Array(p.count * 3), nor = new Float32Array(p.count * 3);
  const v = new THREE.Vector3(), sum = new THREE.Vector3(), turn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    sum.set(0, 0, 0);
    turn.set(0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (w === 0) continue;
      const q = m[si.getComponent(i, k)];
      sum.addScaledVector(v.fromBufferAttribute(p, i).applyMatrix4(q), w);
      turn.addScaledVector(v.fromBufferAttribute(n, i).transformDirection(q), w);
    }
    sum.toArray(pos, i * 3);
    turn.normalize().toArray(nor, i * 3);
  }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', g.attributes.color);
  out.setIndex(g.index);
  return out;
}
