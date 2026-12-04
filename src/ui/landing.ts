import * as THREE from 'three';
import type { MapData } from '../map/types';
import { groundY } from '../map/terrain';

// Landing page fly-over and dive (task P.3). Behind the start screen the camera circles high
// over Konda Reddy Fort with the Tungabhadra beyond; on Play it dives down to your spawn and
// hands over to the chase camera. The flat map (index.html) shows first and fades out once
// the 3D city is built.

const ORBIT_R = 480; // m round the fort
const ORBIT_H = 290; // m above the ground
const ORBIT_SPEED = 0.035; // radians a second
const DIVE_MS = 2200;

export class Flyover {
  private angle = 2.4;
  private readonly centre: THREE.Vector3;
  private readonly look = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly fromQ = new THREE.Quaternion();

  constructor(
    map: MapData,
    private readonly camera: THREE.PerspectiveCamera,
  ) {
    const fort = map.landmarks.find((l) => l.id === 'fort');
    const river = map.landmarks.find((l) => l.id === 'river');
    // Between the fort and the river side of it, so both are in view.
    const fx = fort ? fort.x : map.spawn.x, fz = fort ? fort.z : map.spawn.z;
    const k = river ? Math.min(1, 900 / Math.hypot(river.x - fx, river.z - fz)) * 0.25 : 0;
    const cx = fx + (river ? (river.x - fx) * k : 0), cz = fz + (river ? (river.z - fz) * k : 0);
    this.centre = new THREE.Vector3(cx, groundY(cx, cz), cz);
  }

  /** Move the camera along the orbit. */
  update(dt: number): void {
    this.angle += dt * ORBIT_SPEED;
    const c = this.centre;
    const x = c.x + Math.sin(this.angle) * ORBIT_R, z = c.z + Math.cos(this.angle) * ORBIT_R;
    this.camera.position.set(x, Math.max(c.y, groundY(x, z)) + ORBIT_H, z);
    this.look.set(c.x - Math.sin(this.angle) * 60, c.y, c.z - Math.cos(this.angle) * 60);
    this.camera.lookAt(this.look);
  }

  /**
   * Dive from where the camera is now to the chase camera's pose (`toPos`, `toQuat`), with a
   * swing up and over on the way. `frame` draws each step; resolves when it lands.
   */
  dive(toPos: THREE.Vector3, toQuat: THREE.Quaternion, frame: () => void): Promise<void> {
    this.from.copy(this.camera.position);
    this.fromQ.copy(this.camera.quaternion);
    const start = performance.now();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const ms = reduced ? 300 : DIVE_MS;
    return new Promise((resolve) => {
      const step = (): void => {
        const t = Math.min(1, (performance.now() - start) / ms);
        // Ease in and out; height drops faster at the end (a dive, not a slide).
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const h = e * e;
        this.camera.position.set(
          this.from.x + (toPos.x - this.from.x) * e,
          this.from.y + (toPos.y - this.from.y) * h + Math.sin(Math.PI * e) * 40,
          this.from.z + (toPos.z - this.from.z) * e,
        );
        this.camera.quaternion.slerpQuaternions(this.fromQ, toQuat, Math.min(1, e * 1.15));
        frame();
        if (t < 1) next();
        else resolve();
      };
      // Each step on the next animation frame, or after 100 ms if none comes (a page in the
      // background gets no frames), so the game always starts.
      const next = (): void => {
        let fired = false;
        const go = (): void => {
          if (fired) return;
          fired = true;
          step();
        };
        requestAnimationFrame(go);
        window.setTimeout(go, 100);
      };
      next();
    });
  }
}

/** Fade the flat map out (the 3D city is drawing behind it). */
export function hideFlatMap(): void {
  const el = document.getElementById('landing');
  if (!el) return;
  el.classList.add('gone');
  window.setTimeout(() => (el.hidden = true), 1800);
}
