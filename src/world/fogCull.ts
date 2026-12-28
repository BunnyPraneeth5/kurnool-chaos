import * as THREE from 'three';

// Skips the map pieces the fog hides (2026-12-28). The city is about 4,500 meshes and only
// around 130 are in the picture, but Three.js still checks every one of them each frame, which
// is slow on a phone. Here each fixed piece gets one cheap test, how far it is along the way
// the camera looks: past the far plane (the fog's end, see sky.ts) or behind the camera it
// cannot be seen, so its layer is switched off and the renderer passes over it. The normal
// view check still runs on the rest, so the picture is the same.
//
// Layers, not `visible`: other code shows and hides pieces with `visible` (street samples,
// lamp pools), and the two must not fight.

/** Room around each piece for the parts that move a little (a knocked-over cone, a railing). */
const MARGIN = 5;

export class FogCull {
  private readonly items: THREE.Object3D[] = [];
  private readonly masks: number[] = [];
  /** x, y, z, radius for each piece, in the world. */
  private spheres = new Float32Array(0);
  private shown = new Uint8Array(0);
  private readonly fwd = new THREE.Vector3();

  /** Take every fixed mesh under `roots`. They must never move after this. (The scene's own
   * `matrixAutoUpdate` must be off too, or Three.js works all of them out anyway.) */
  constructor(roots: readonly THREE.Object3D[]) {
    const data: number[] = [];
    const s = new THREE.Sphere();
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        // Only leaves that Three.js itself may cull: a layer does not hide children.
        if (!o.frustumCulled || o.children.length) return;
        if (o instanceof THREE.InstancedMesh) {
          if (!o.boundingSphere) o.computeBoundingSphere();
          s.copy(o.boundingSphere!);
        } else if (o instanceof THREE.Mesh || o instanceof THREE.Line || o instanceof THREE.Points) {
          const g = o.geometry as THREE.BufferGeometry;
          if (!g.boundingSphere) g.computeBoundingSphere();
          s.copy(g.boundingSphere!);
        } else return;
        s.applyMatrix4(o.matrixWorld);
        if (!(s.radius >= 0)) return; // empty or broken bounds: leave it to Three.js
        // Fixed: stop working out where it is every frame, for it and the groups around it.
        for (let p: THREE.Object3D | null = o; p; p = p === root ? null : p.parent) p.matrixAutoUpdate = false;
        this.items.push(o);
        this.masks.push(o.layers.mask);
        data.push(s.center.x, s.center.y, s.center.z, s.radius + MARGIN);
      });
    }
    this.spheres = new Float32Array(data);
    this.shown = new Uint8Array(this.items.length).fill(1);
  }

  /** How many pieces are switched on now (for checks). */
  get on(): number {
    return this.shown.reduce((n, v) => n + v, 0);
  }

  get total(): number {
    return this.items.length;
  }

  /** Call right before drawing, once the camera and its far plane are final for this frame. */
  update(camera: THREE.PerspectiveCamera): void {
    const f = this.fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const { x: fx, y: fy, z: fz } = f;
    const p = camera.position;
    const base = p.x * fx + p.y * fy + p.z * fz;
    const far = camera.far;
    const s = this.spheres;
    for (let i = 0, k = 0; i < this.items.length; i++, k += 4) {
      const depth = s[k] * fx + s[k + 1] * fy + s[k + 2] * fz - base;
      const r = s[k + 3];
      const on = depth < far + r && depth > -r ? 1 : 0;
      if (on === this.shown[i]) continue;
      this.shown[i] = on;
      this.items[i].layers.mask = on ? this.masks[i] : 0;
    }
  }
}
