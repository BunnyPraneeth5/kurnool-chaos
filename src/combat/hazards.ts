import * as THREE from 'three';

// Kandana grease and karam bombs (task F.6): where one lands it leaves a hazard for a while.
// Grease: a black puddle (20 s); vehicles driving through spin out, people slip and fall.
// Karam: a red chilli cloud (8 s); people cough and run, drivers steer badly, it stings.
// A throw flies on every screen (task S.6), so every screen makes the same hazard and applies
// it to what it runs (its own player, traffic and people). Pure positions here; combat.ts
// applies the effects.

export type HazardKind = 'grease' | 'karam';

export const HAZARD_S: Record<HazardKind, number> = { grease: 20, karam: 8 };

export interface Hazard {
  kind: HazardKind;
  x: number;
  y: number;
  z: number;
  r: number;
  /** seconds left */
  t: number;
  mesh: THREE.Object3D;
  /** the friend who threw it ('' us): a knock-out soon after is theirs (F.3) */
  by: string;
}

const greaseMat = new THREE.MeshLambertMaterial({ color: 0x111111, emissive: 0x050505, transparent: true, opacity: 0.92, depthWrite: false });
const karamMat = new THREE.MeshBasicMaterial({ color: 0xd8341c, transparent: true, opacity: 0.22, depthWrite: false });
const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const ball = new THREE.SphereGeometry(1, 10, 8);

export class Hazards {
  readonly list: Hazard[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  add(kind: HazardKind, x: number, y: number, z: number, r: number, by = ''): Hazard {
    let mesh: THREE.Object3D;
    if (kind === 'grease') {
      mesh = new THREE.Mesh(disc, greaseMat.clone());
      mesh.scale.set(r, 1, r);
      mesh.position.set(x, y + 0.04, z);
    } else {
      // A few overlapping puffs that drift and swell.
      mesh = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(ball, karamMat.clone());
        const a = (i / 6) * Math.PI * 2;
        m.position.set(Math.cos(a) * r * 0.45, 0.9 + (i % 3) * 0.5, Math.sin(a) * r * 0.45);
        m.scale.setScalar(r * 0.55);
        mesh.add(m);
      }
      mesh.position.set(x, y, z);
    }
    this.scene.add(mesh);
    const h: Hazard = { kind, x, y, z, r, t: HAZARD_S[kind], mesh, by };
    this.list.push(h);
    return h;
  }

  /** The hazard of this kind (x, z) is in, if any. */
  inside(kind: HazardKind, x: number, z: number, y?: number): Hazard | null {
    for (const h of this.list) {
      if (h.kind !== kind) continue;
      if (y !== undefined && Math.abs(y - h.y) > 3) continue;
      if (Math.hypot(x - h.x, z - h.z) < h.r) return h;
    }
    return null;
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.t -= dt;
      const fade = Math.min(1, h.t / 2);
      if (h.kind === 'grease') {
        ((h.mesh as THREE.Mesh).material as THREE.MeshLambertMaterial).opacity = 0.92 * fade;
      } else {
        h.mesh.rotation.y += dt * 0.4;
        const grow = 1 + (HAZARD_S.karam - h.t) * 0.04;
        h.mesh.scale.setScalar(grow);
        for (const c of h.mesh.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.22 * fade;
      }
      if (h.t <= 0) {
        this.scene.remove(h.mesh);
        this.list.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const h of this.list) this.scene.remove(h.mesh);
    this.list.length = 0;
  }
}
