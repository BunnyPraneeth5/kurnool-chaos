import * as THREE from 'three';
import { lampBoost } from '../world/hdr';
import { looseArm, shapeOf, type ShapeId } from './arms';

// Fighting effects (tasks M.8 to M.12): tracers, muzzle and hit flashes, splats, blasts,
// smoke and fire puffs, thrown things and the throw arc. Everything comes from fixed pools
// made once (nothing new per shot or hit, task M.13), so a fight costs no garbage.

interface Live {
  obj: THREE.Mesh | THREE.Line;
  t: number;
  life: number;
  kind: 'tracer' | 'flash' | 'splat' | 'blast' | 'puff' | 'drop';
  vy: number;
  /** droplets: sideways speed and they fall */
  vx: number;
  vz: number;
  grow: number;
  base: number;
}

/** Something in the air: where it is and how it flies. */
export interface Flying {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

const BLOOD = 0x8a1414;
const POOLS = { tracer: 24, flash: 40, splat: 24, blast: 6, puff: 60, drop: 48 } as const;
/** Low quality (phones): fewer of each, so a fight costs fewer draw calls (task M.13). */
const POOLS_LOW = { tracer: 12, flash: 20, splat: 12, blast: 4, puff: 24, drop: 24 } as const;

export class Effects {
  private readonly group = new THREE.Group();
  private readonly free: Record<Live['kind'], Live[]> = { tracer: [], flash: [], splat: [], blast: [], puff: [], drop: [] };
  private readonly live: Live[] = [];
  private readonly arc: THREE.Line;
  private readonly arcPos: Float32Array;
  private readonly things: THREE.Mesh[] = [];
  private readonly blastPuffs: number;
  /** P.1: the ring on a locked-on target and the circle where a held throw will land */
  private readonly lockRing: THREE.Mesh;
  private readonly landRing: THREE.Mesh;
  private readonly landDisc: THREE.Mesh;
  private spin = 0;
  private lockR = 1;

  constructor(scene: THREE.Scene, low = false) {
    const POOL = low ? POOLS_LOW : POOLS;
    this.blastPuffs = low ? 3 : 6;
    this.group.name = 'fight-effects';
    scene.add(this.group);
    const dot = new THREE.SphereGeometry(1, 8, 6);
    const disc = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2);
    for (let i = 0; i < POOL.tracer; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff1a0, transparent: true }));
      this.add('tracer', line);
    }
    for (let i = 0; i < POOL.flash; i++) this.add('flash', new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, depthWrite: false })));
    for (let i = 0; i < POOL.splat; i++) this.add('splat', new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: 0x4fa8e8, transparent: true, depthWrite: false })));
    for (let i = 0; i < POOL.blast; i++) this.add('blast', new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, depthWrite: false })));
    for (let i = 0; i < POOL.puff; i++) this.add('puff', new THREE.Mesh(dot, new THREE.MeshLambertMaterial({ color: 0x55525e, transparent: true, depthWrite: false })));
    for (let i = 0; i < POOL.drop; i++) this.add('drop', new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: 0x4fa8e8, transparent: true, depthWrite: false })));
    // Lock-on ring (gold, spins) and landing circle (white ring on a faint disc).
    const ringGeo = new THREE.RingGeometry(0.82, 1, 32).rotateX(-Math.PI / 2);
    this.lockRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide }));
    this.landRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
    this.landDisc = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }));
    for (const m of [this.lockRing, this.landRing, this.landDisc]) {
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 5;
      this.group.add(m);
    }
    // Throw arc preview: 24 points.
    const ag = new THREE.BufferGeometry();
    this.arcPos = new Float32Array(24 * 3);
    ag.setAttribute('position', new THREE.BufferAttribute(this.arcPos, 3));
    this.arc = new THREE.Line(ag, new THREE.LineDashedMaterial({ color: 0xfff3e0, dashSize: 0.5, gapSize: 0.3, transparent: true, opacity: 0.85 }));
    this.arc.visible = false;
    this.arc.frustumCulled = false;
    this.group.add(this.arc);
    // Thrown things and rockets in the air: 8 of them, each in the shape of what it is.
    for (let i = 0; i < 8; i++) {
      const m = looseArm();
      this.group.add(m);
      this.things.push(m);
    }
  }

  private add(kind: Live['kind'], obj: THREE.Mesh | THREE.Line): void {
    obj.visible = false;
    obj.frustumCulled = false;
    this.group.add(obj);
    this.free[kind].push({ obj, t: 0, life: 1, kind, vy: 0, vx: 0, vz: 0, grow: 0, base: 1 });
  }

  private take(kind: Live['kind'], life: number): Live | null {
    let e = this.free[kind].pop();
    if (!e) {
      // Pool empty: reuse the oldest live one of this kind.
      const i = this.live.findIndex((l) => l.kind === kind);
      if (i < 0) return null;
      e = this.live.splice(i, 1)[0];
    }
    e.t = 0;
    e.life = life;
    e.vy = e.vx = e.vz = 0;
    e.grow = 0;
    e.obj.visible = true;
    this.live.push(e);
    return e;
  }

  tracer(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, colour = 0xfff1a0): void {
    const e = this.take('tracer', 0.09);
    if (!e) return;
    const line = e.obj as THREE.Line;
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, x0, y0, z0);
    pos.setXYZ(1, x1, y1, z1);
    pos.needsUpdate = true;
    (line.material as THREE.LineBasicMaterial).color.setHex(colour);
  }

  flash(x: number, y: number, z: number, size = 0.18, colour = 0xffd36b, life = 0.08): void {
    const e = this.take('flash', life);
    if (!e) return;
    e.obj.position.set(x, y, z);
    e.base = size;
    e.obj.scale.setScalar(size);
    ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(colour).multiplyScalar(lampBoost(5));
  }

  splat(x: number, y: number, z: number, radius: number, colour: number, life = 6): void {
    const e = this.take('splat', life);
    if (!e) return;
    e.obj.position.set(x, y + 0.22, z);
    e.base = radius;
    e.obj.scale.setScalar(radius);
    ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(colour);
  }

  blast(x: number, y: number, z: number, radius: number): void {
    const e = this.take('blast', 0.45);
    if (e) {
      e.obj.position.set(x, y + 0.6, z);
      e.base = radius * 0.25;
      e.grow = radius * 1.6;
      ((e.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0xff9a3c).multiplyScalar(lampBoost(5)); // a water splash may have coloured it
    }
    for (let i = 0; i < this.blastPuffs; i++) this.puff(x + (Math.random() - 0.5) * radius, y + 0.5, z + (Math.random() - 0.5) * radius, i < 2 ? 'fire' : 'smoke', 0.9);
  }

  /** One puff of smoke or fire rising from a damaged vehicle or a blast. */
  puff(x: number, y: number, z: number, kind: 'smoke' | 'dark' | 'fire', size = 0.5): void {
    const e = this.take('puff', kind === 'fire' ? 0.5 : 1.4);
    if (!e) return;
    e.obj.position.set(x, y, z);
    e.base = size;
    e.grow = size * 1.5;
    e.vy = kind === 'fire' ? 2.2 : 1.4;
    ((e.obj as THREE.Mesh).material as THREE.MeshLambertMaterial).color.setHex(kind === 'fire' ? 0xff7a2a : kind === 'dark' ? 0x2a2830 : 0x77737f);
  }

  /**
   * A big splash (P.1): a quick burst ring, droplets flying out and falling, and a puddle
   * that stays `puddleS` seconds.
   */
  splash(x: number, y: number, z: number, radius: number, colour: number, puddleS: number): void {
    this.splat(x, y, z, radius, colour, puddleS);
    const burst = this.take('blast', 0.3);
    if (burst) {
      burst.obj.position.set(x, y + 0.4, z);
      burst.base = radius * 0.2;
      burst.grow = radius * 0.9;
      ((burst.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(colour);
    }
    const n = this.free.drop.length > 20 ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const d = this.take('drop', 0.7 + Math.random() * 0.3);
      if (!d) break;
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const sp = 2.5 + Math.random() * 3;
      d.obj.position.set(x, y + 0.3, z);
      d.vx = Math.sin(a) * sp;
      d.vz = Math.cos(a) * sp;
      d.vy = 3 + Math.random() * 3;
      d.base = 0.07 + Math.random() * 0.06;
      d.obj.scale.setScalar(d.base);
      ((d.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(colour);
    }
  }

  /**
   * F.2: a slight blood splash (Bunny 2026-12-06): a small dark-red mark on the ground that
   * fades, and a few drops sprayed along the hit. No gore.
   */
  blood(x: number, y: number, z: number, groundY: number, dirX: number, dirZ: number): void {
    const l = Math.hypot(dirX, dirZ) || 1;
    const fx = dirX / l, fz = dirZ / l;
    this.splat(x + fx * 0.5, groundY, z + fz * 0.5, 0.28 + Math.random() * 0.18, BLOOD, 7);
    for (let i = 0; i < 4; i++) {
      const d = this.take('drop', 0.45 + Math.random() * 0.25);
      if (!d) break;
      const sp = 1.5 + Math.random() * 2;
      d.obj.position.set(x, y, z);
      d.vx = (fx + (Math.random() - 0.5) * 0.8) * sp;
      d.vz = (fz + (Math.random() - 0.5) * 0.8) * sp;
      d.vy = 1 + Math.random() * 2;
      d.base = 0.05 + Math.random() * 0.04;
      d.obj.scale.setScalar(d.base);
      ((d.obj as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(BLOOD);
    }
  }

  /** The gold lock-on ring round a target (null hides it). */
  showLock(at: { x: number; y: number; z: number } | null, r = 1): void {
    this.lockRing.visible = !!at;
    if (!at) return;
    this.lockRing.position.set(at.x, at.y + 0.08, at.z);
    this.lockR = r;
    this.lockRing.scale.setScalar(r);
  }

  /** The circle where a held throw will land, as big as its splash (null hides it). */
  showLanding(at: { x: number; y: number; z: number } | null, r = 1): void {
    this.landRing.visible = this.landDisc.visible = !!at;
    if (!at) return;
    this.landRing.position.set(at.x, at.y + 0.1, at.z);
    this.landDisc.position.set(at.x, at.y + 0.09, at.z);
    this.landRing.scale.setScalar(r);
    this.landDisc.scale.setScalar(r);
  }

  /** Draw the throw arc from a start point with a launch velocity (or hide it with null). */
  showArc(start: { x: number; y: number; z: number } | null, vx = 0, vy = 0, vz = 0, g = 20, groundY = 0): void {
    if (!start) {
      this.arc.visible = false;
      return;
    }
    this.arc.visible = true;
    const flight = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, start.y - groundY))) / g;
    for (let i = 0; i < 24; i++) {
      const t = (flight * i) / 23;
      this.arcPos[i * 3] = start.x + vx * t;
      this.arcPos[i * 3 + 1] = start.y + vy * t - 0.5 * g * t * t;
      this.arcPos[i * 3 + 2] = start.z + vz * t;
    }
    this.arc.geometry.attributes.position.needsUpdate = true;
    this.arc.computeLineDistances();
  }

  /** Show thrown thing number i (or hide it), about `size` round: it turns over as it flies, a rocket points where it goes. */
  thing(i: number, at: Flying | null, id: ShapeId = 'missile', size = 0.14): void {
    const m = this.things[i];
    if (!m) return;
    m.visible = !!at;
    if (!at) return;
    const ball = (m.geometry = shapeOf(id)).boundingSphere!, k = size / ball.radius;
    m.scale.setScalar(k);
    const along = Math.atan2(at.vx, at.vz);
    if (id === 'missile') m.rotation.set(-Math.atan2(at.vy, Math.hypot(at.vx, at.vz)), along, this.spin * 9, 'YXZ');
    else m.rotation.set(this.spin * 11, along, 0, 'YXZ');
    // It turns about its own middle, not about where the hand was.
    m.position.copy(ball.center).multiplyScalar(-k).applyEuler(m.rotation);
    m.position.x += at.x;
    m.position.y += at.y;
    m.position.z += at.z;
  }

  update(dt: number): void {
    this.spin += dt;
    if (this.lockRing.visible) {
      this.lockRing.rotation.y = this.spin * 2;
      this.lockRing.scale.setScalar(this.lockR * (1 + Math.sin(this.spin * 8) * 0.06));
    }
    for (let i = this.live.length - 1; i >= 0; i--) {
      const e = this.live[i];
      e.t += dt;
      const k = e.t / e.life;
      if (k >= 1) {
        e.obj.visible = false;
        this.live.splice(i, 1);
        this.free[e.kind].push(e);
        continue;
      }
      const mat = e.obj.material as THREE.Material & { opacity: number };
      if (e.kind === 'splat') mat.opacity = k < 0.8 ? 0.85 : 0.85 * (1 - (k - 0.8) / 0.2);
      else if (e.kind === 'drop') mat.opacity = 0.95;
      else mat.opacity = 1 - k;
      if (e.grow) e.obj.scale.setScalar(e.base + e.grow * k);
      if (e.kind === 'drop') {
        e.vy -= 18 * dt;
        e.obj.position.x += e.vx * dt;
        e.obj.position.z += e.vz * dt;
      }
      if (e.vy) e.obj.position.y += e.vy * dt;
    }
  }
}
