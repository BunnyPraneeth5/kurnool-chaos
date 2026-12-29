import * as THREE from 'three';
import { softRound } from '../world/soft';
import { VEHICLES, type VehicleType } from './params';

// What driving leaves behind (2026-12-29): skid marks, dust off the road, tyre smoke and sparks
// from a crash. Two draw calls for all of it, from fixed pools made once, so phones can keep up.
// It only needs to see where a vehicle is each step, so friends' vehicles leave marks too.

/** Skid mark pieces kept at once; the oldest is used again. */
const MARKS = 700, MARKS_LOW = 320;
const PARTICLES = 220, PARTICLES_LOW = 90;
/** Seconds a skid mark stays, and how long before the end it starts to fade. */
const MARK_LIFE = 16;
const PIECE = 0.45; // m: a mark grows in pieces this long
/** Above the ground, over every road layer. */
const LIFT = 0.2;
const SLIDE = 0.22; // radians between where the nose points and where it goes
const HARD_BRAKE = 11; // m/s² of slowing down that locks the wheels
const ROAD_CHECK_S = 0.12;

const DUST = new THREE.Color(0xc09a72), SMOKE = new THREE.Color(0xe4e0e2), RUT = new THREE.Color(0x4a3626), RUBBER = new THREE.Color(0x0d0b10);

interface Track {
  x: number;
  z: number;
  speed: number;
  air: boolean;
  /** Last wheel points: left x, z, right x, z (NaN: the mark was broken off). */
  lx: number;
  lz: number;
  rx: number;
  rz: number;
  offRoad: boolean;
  checkT: number;
  owed: number;
  seen: boolean;
  /** Sliding sideways on tarmac, 0..1: what the tyres squeal about. */
  slip: number;
}

/** How bright dust and smoke look: 1 by day, less at night. */
let light = 1;
export function setDriveLight(k: number): void {
  light = k;
}

/** Is the vehicle sliding or braking hard enough to mark the road? 0 (no) to 1. */
export function skidding(slide: number, speed: number, slowing: number): number {
  if (speed < 6) return 0;
  const s = Math.min(1, Math.max(0, (Math.abs(slide) - SLIDE) / 0.35));
  const b = slowing > HARD_BRAKE && speed > 8 ? 0.75 : 0;
  return Math.max(s > 0 ? 0.35 + 0.65 * s : 0, b);
}

export class DriveFx {
  private readonly tracks = new Map<string, Track>();
  // Skid marks: four corners per piece.
  private readonly markMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly markPos: THREE.BufferAttribute;
  private readonly markInfo: THREE.BufferAttribute; // when it was made, how dark
  private readonly markCol: THREE.BufferAttribute;
  private readonly now = { value: 0 };
  private nextMark = 0;
  private readonly marks: number;
  // Dust, smoke and sparks.
  private readonly points: THREE.Points;
  private readonly n: number;
  private readonly pPos: THREE.BufferAttribute;
  private readonly pCol: THREE.BufferAttribute;
  private readonly pSize: THREE.BufferAttribute;
  private readonly vel: Float32Array;
  /** age, life, first size, growth, first alpha, pull down */
  private readonly st: Float32Array;
  private nextP = 0;
  private alive = 0;
  private readonly size = { value: 600 };

  constructor(
    scene: THREE.Scene,
    private readonly heightAt: (x: number, z: number, y: number) => number,
    /** Is this spot road, floor or bridge (no dust)? */
    private readonly paved: (x: number, z: number, y: number) => boolean,
    private readonly low = false,
  ) {
    const M = (this.marks = low ? MARKS_LOW : MARKS);
    const g = new THREE.BufferGeometry();
    this.markPos = new THREE.BufferAttribute(new Float32Array(M * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.markInfo = new THREE.BufferAttribute(new Float32Array(M * 8).fill(-1e6), 2).setUsage(THREE.DynamicDrawUsage);
    this.markCol = new THREE.BufferAttribute(new Float32Array(M * 12), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.markPos);
    g.setAttribute('info', this.markInfo);
    g.setAttribute('color', this.markCol);
    const idx: number[] = [];
    for (let i = 0; i < M; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    g.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNow = this.now;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 info;\nuniform float uNow;\nvarying float vMark;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMark = info.y * (1.0 - smoothstep(${(MARK_LIFE * 0.6).toFixed(1)}, ${MARK_LIFE.toFixed(1)}, uNow - info.x));`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vMark;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vMark;');
    };
    mat.customProgramCacheKey = () => 'skid marks';
    this.markMesh = new THREE.Mesh(g, mat);
    this.markMesh.name = 'skid marks';
    this.markMesh.frustumCulled = false;
    this.markMesh.renderOrder = 1;
    this.markMesh.visible = false;

    const N = (this.n = low ? PARTICLES_LOW : PARTICLES);
    this.pPos = new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.pCol = new THREE.BufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.pSize = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
    this.vel = new Float32Array(N * 3);
    this.st = new Float32Array(N * 6);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', this.pPos);
    pg.setAttribute('tint', this.pCol);
    pg.setAttribute('size', this.pSize);
    this.points = new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: { map: { value: softRound() }, uScale: this.size },
      vertexShader: /* glsl */ `
        attribute vec4 tint;
        attribute float size;
        uniform float uScale;
        varying vec4 vTint;
        void main() {
          vTint = tint;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(size * uScale / max(0.5, -mv.z), 260.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        varying vec4 vTint;
        void main() {
          gl_FragColor = vec4(vTint.rgb, vTint.a * texture2D(map, gl_PointCoord).a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    }));
    this.points.name = 'dust and smoke';
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
    scene.add(this.markMesh, this.points);
  }

  /** How many dust, smoke and spark dots are in the air (for checks). */
  get flying(): number {
    return this.alive;
  }

  /** One vehicle for this step. `key` names it from step to step ('me' for yours). */
  track(key: string, type: VehicleType, x: number, y: number, z: number, a: number, speed: number, air: boolean, dt: number): void {
    let t = this.tracks.get(key);
    if (!t || Math.hypot(x - t.x, z - t.z) > 8) {
      this.tracks.set(key, { x, z, speed, air, lx: NaN, lz: 0, rx: 0, rz: 0, offRoad: false, checkT: 0, owed: 0, seen: true, slip: 0 });
      return;
    }
    t.seen = true;
    if (!(dt > 0)) return;
    const p = VEHICLES[type];
    const dx = x - t.x, dz = z - t.z;
    const v = Math.hypot(dx, dz) / dt;
    // Where it goes against where the nose points (backing up counts from the tail).
    let slide = 0;
    if (v > 3) {
      slide = Math.atan2(dx, dz) - a + (speed < 0 ? Math.PI : 0);
      slide = Math.atan2(Math.sin(slide), Math.cos(slide));
    }
    const slowing = (Math.abs(t.speed) - Math.abs(speed)) / dt;
    t.checkT -= dt;
    if (t.checkT <= 0) {
      t.checkT = ROAD_CHECK_S;
      t.offRoad = !this.paved(x, z, y);
    }
    const fx = Math.sin(a), fz = Math.cos(a);
    const back = p.len * 0.32, half = p.w < 0.9 ? 0 : p.w * 0.38;
    const wx = x - fx * back, wz = z - fz * back;
    if (t.air && !air) this.burst(wx, y, wz, t.offRoad ? 14 : 8, t.offRoad); // landed
    t.air = air;
    const skid = air || p.noEngine ? 0 : skidding(slide, v, slowing);
    t.slip = air || t.offRoad || p.noEngine ? 0 : skidding(slide, v, 0);
    // Off the road, tyres leave faint ruts all the time.
    const dark = skid > 0 ? skid * 0.8 : t.offRoad && !air && v > 4 && !p.noEngine ? 0.22 : 0;
    if (dark > 0) this.mark(t, wx, wz, y, fx, fz, half, p.w < 0.9 ? 0.07 : p.len > 6 ? 0.2 : 0.12, dark, t.offRoad);
    else t.lx = NaN;

    // Dust and smoke: so many per second, more with speed.
    const mine = key === 'me';
    let rate = 0;
    if (!air && t.offRoad && v > 3.5) rate = Math.min(30, v * 1.3) * (p.noEngine ? 0.3 : 1);
    else if (skid > 0.4) rate = 26 * skid;
    t.owed += rate * dt * (this.low ? 0.5 : 1) * (mine ? 1 : 0.5);
    while (t.owed >= 1) {
      t.owed--;
      const s = (Math.random() < 0.5 ? -1 : 1) * half;
      const px = wx + fz * s, pz = wz - fx * s;
      if (t.offRoad) this.dot(px, y + 0.25, pz, DUST, 0.42, 0.6, 2.6, 1.3, -fx * v * 0.08, 0.7, -fz * v * 0.08, 0);
      else this.dot(px, y + 0.2, pz, SMOKE, 0.38, 0.5, 2.2, 0.9, 0, 0.8, 0, 0);
    }
    t.x = x;
    t.z = z;
    t.speed = speed;
  }

  /** How far a tracked vehicle slides sideways on tarmac now, 0..1. */
  slipOf(key: string): number {
    return this.tracks.get(key)?.slip ?? 0;
  }

  /** Sparks and bits flying from a crash; `strength` 0 to 1. */
  sparks(x: number, y: number, z: number, strength: number): void {
    const n = Math.round((this.low ? 7 : 14) * (0.5 + strength));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 6 * (0.5 + strength);
      const hot = i % 4 !== 0;
      this.dot(x, y, z, hot ? SPARK : GLASS, 1, 0.16, 0, 0.35 + Math.random() * 0.35, Math.sin(a) * s, 1.5 + Math.random() * 4, Math.cos(a) * s, 14, hot ? 1 : light);
    }
    this.burst(x, y - 0.4, z, 4, false);
  }

  private burst(x: number, y: number, z: number, n: number, dust: boolean): void {
    if (this.low) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, s = 1.5 + Math.random() * 1.5;
      this.dot(x, y + 0.2, z, dust ? DUST : SMOKE, dust ? 0.45 : 0.3, 0.6, 2.2, 1, Math.sin(a) * s, 0.7, Math.cos(a) * s, 0);
    }
  }

  private dot(x: number, y: number, z: number, c: THREE.Color, alpha: number, size: number, grow: number, life: number, vx: number, vy: number, vz: number, pull: number, bright = light): void {
    const i = this.nextP;
    this.nextP = (i + 1) % this.n;
    this.pPos.setXYZ(i, x, y, z);
    this.pCol.setXYZW(i, c.r * bright, c.g * bright, c.b * bright, alpha);
    this.vel.set([vx + (Math.random() - 0.5) * 0.7, vy + Math.random() * 0.4, vz + (Math.random() - 0.5) * 0.7], i * 3);
    this.st.set([0, life, size, grow, alpha, pull], i * 6);
  }

  /** The next piece of both wheels' marks, once they have moved on far enough. */
  private mark(t: Track, wx: number, wz: number, y: number, fx: number, fz: number, half: number, w: number, dark: number, rut: boolean): void {
    const lx = wx + fz * half, lz = wz - fx * half, rx = wx - fz * half, rz = wz + fx * half;
    if (!Number.isNaN(t.lx)) {
      if (Math.hypot(lx - t.lx, lz - t.lz) < PIECE && Math.hypot(rx - t.rx, rz - t.rz) < PIECE) return;
      this.piece(t.lx, t.lz, lx, lz, y, w, dark, rut);
      if (half) this.piece(t.rx, t.rz, rx, rz, y, w, dark, rut);
    }
    t.lx = lx;
    t.lz = lz;
    t.rx = rx;
    t.rz = rz;
  }

  private piece(x0: number, z0: number, x1: number, z1: number, y: number, w: number, dark: number, rut: boolean): void {
    const d = Math.hypot(x1 - x0, z1 - z0);
    if (d < 0.02 || d > 4) return;
    const nx = (-(z1 - z0) / d) * w, nz = ((x1 - x0) / d) * w;
    const y0 = this.heightAt(x0, z0, y) + LIFT, y1 = this.heightAt(x1, z1, y) + LIFT;
    const i = this.nextMark * 4;
    this.nextMark = (this.nextMark + 1) % this.marks;
    this.markPos.setXYZ(i, x0 + nx, y0, z0 + nz);
    this.markPos.setXYZ(i + 1, x0 - nx, y0, z0 - nz);
    this.markPos.setXYZ(i + 2, x1 + nx, y1, z1 + nz);
    this.markPos.setXYZ(i + 3, x1 - nx, y1, z1 - nz);
    const c = rut ? RUT : RUBBER;
    for (let k = i; k < i + 4; k++) {
      this.markInfo.setXY(k, this.now.value, dark);
      this.markCol.setXYZ(k, c.r, c.g, c.b);
    }
    for (const at of [this.markPos, this.markInfo, this.markCol]) {
      at.addUpdateRange(i * at.itemSize, 4 * at.itemSize);
      at.needsUpdate = true;
    }
    this.markMesh.visible = true;
  }

  /** Once per step, after every track(). `viewH`: height of the picture in pixels, `fov` in degrees. */
  update(dt: number, viewH: number, fov: number): void {
    this.now.value += dt;
    this.markMesh.material.color.setScalar(light); // or ruts would glow at night
    this.size.value = viewH / (2 * Math.tan((fov * Math.PI) / 360));
    for (const [k, t] of this.tracks) {
      if (!t.seen) this.tracks.delete(k);
      t.seen = false;
    }
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      const s = i * 6;
      if (!(this.st[s + 1] > 0)) continue;
      const age = (this.st[s] += dt);
      const k = age / this.st[s + 1];
      if (k >= 1) {
        this.st[s + 1] = 0;
        this.pSize.setX(i, 0);
        this.pCol.setW(i, 0);
        continue;
      }
      alive++;
      const v = i * 3;
      const drag = this.st[s + 5] ? 1 : 1 - Math.min(1, dt * 1.8);
      this.vel[v] *= drag;
      this.vel[v + 2] *= drag;
      this.vel[v + 1] -= this.st[s + 5] * dt;
      this.pPos.setXYZ(i, this.pPos.getX(i) + this.vel[v] * dt, this.pPos.getY(i) + this.vel[v + 1] * dt, this.pPos.getZ(i) + this.vel[v + 2] * dt);
      this.pSize.setX(i, this.st[s + 2] + this.st[s + 3] * k);
      this.pCol.setW(i, this.st[s + 4] * (1 - k) * Math.min(1, k * 8 + 0.3));
    }
    if (alive || this.alive) this.pPos.needsUpdate = this.pCol.needsUpdate = this.pSize.needsUpdate = true;
    this.alive = alive;
    this.points.visible = alive > 0;
  }
}

const SPARK = new THREE.Color(0xffb347), GLASS = new THREE.Color(0xdcefff);
