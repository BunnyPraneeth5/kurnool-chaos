import * as THREE from 'three';
import { groundY } from '../map/terrain';
import { lampBoost, whenHdr } from './hdr';
import { SunShadow, shadowStrength } from './sunShadow';
import { setSurfaceSky } from './surfaces';
import { SkyDome } from './skyDome';
import { CYCLE_MS, dayPhase, fixedPhase, lookAt, sunAt, type Look } from './daytime';

// Sky, sun, fog and the light over the city. The dusk look was ported from
// reference/port-meridian-demo.html (gradient sky, low sun disc, warm fog,
// hemisphere + directional light); since 2026-12-13 it moves through dawn, day,
// dusk and night (daytime.ts); what you see up there is drawn in skyDome.ts. Light intensities are higher than the demo's because
// current Three.js uses physical light units (see DECISIONS.md 2026-11-11).

// Fog at street level, as in the demo (far distance comes from the quality
// setting). It is pushed out as the camera rises.
const FOG_NEAR = 90;

const R = 1000; // sky dome radius before it is scaled to the camera's far plane

export interface Sky {
  /** Keep the dome on the camera, fit fog and clip planes to its height, and move the time of day. */
  update(camera: THREE.PerspectiveCamera, nowMs?: number): void;
  /** The current look (after the last update). */
  readonly look: Look;
  /** Called with the look whenever it changes (lit windows, street lamps). */
  onLook(cb: (look: Look) => void): void;
  /** Hold the time of day at a phase (0..1), or null to follow the clock again. */
  hold(phase: number | null): void;
  /** Where in the day the sky is now, 0..1. */
  readonly phase: number;
  /** No more sun shadows, on a device that turned out slow. */
  dropShadow(): void;
  /** Shadows from the sun and moon (high graphics only). */
  readonly shadow: SunShadow | null;
  /** Jump to a time of day; the clock runs on from there (sleeping at home, only when you play alone). */
  skipTo(phase: number): void;
}

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer, fogFar: number, fine: boolean): Sky {
  const FOG_FAR = fogFar;
  let held = fixedPhase(location.search);
  const fog = new THREE.Fog(0x000000, FOG_NEAR, FOG_FAR);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(sun);
  const shadow = fine ? new SunShadow(renderer, scene, sun) : null;

  const group = new THREE.Group();
  scene.add(group);

  const dome = new SkyDome(R, fine);
  group.add(dome.group);

  const listeners: ((look: Look) => void)[] = [];
  let look = lookAt(0);
  let phase = -1;
  let ahead = 0; // ms the clock was put forward

  const setTime = (p: number): void => {
    phase = p;
    look = lookAt(p);
    fog.color.setHex(look.fog);
    renderer.setClearColor(look.fog);
    hemi.color.setHex(look.hemiSky);
    hemi.groundColor.setHex(look.hemiGround);
    const s = sunAt(p);
    // With real shadows more of the light comes from the sun itself, or they would hardly show.
    const deep = shadow?.on ? shadowStrength(s.height, s.isSun) * (s.isSun ? 1 : 0.4) : 0;
    hemi.intensity = look.hemi * (1 - 0.42 * deep);
    sun.color.setHex(look.sunColour);
    sun.intensity = look.sun * (1 + 0.42 * deep);
    sun.position.set(s.dir[0], s.dir[1], s.dir[2]);
    shadow?.setSun(s.dir, s.height, s.isSun);
    setSurfaceSky(look);
    // The disc sits lower than the light so the dusk sun still touches the horizon
    // as it always did; the moon stands where its light comes from.
    const dy = s.isSun ? s.dir[1] - 0.22 : s.dir[1] - 0.05;
    const flat = Math.hypot(s.dir[0], s.dir[2]) || 1;
    const fl = Math.sqrt(Math.max(0, 1 - dy * dy));
    dome.setLook(look, [(s.dir[0] / flat) * fl, dy, (s.dir[2] / flat) * fl], s.isSun, lampBoost);
    for (const cb of listeners) cb(look);
  };

  // Everything that shines is set again when the glow goes on or off.
  whenHdr(() => phase >= 0 && setTime(phase));

  return {
    shadow,
    dropShadow() {
      shadow?.off();
      setTime(phase);
    },
    get look() {
      return look;
    },
    get phase() {
      return phase;
    },
    onLook(cb) {
      listeners.push(cb);
      cb(look);
    },
    hold(p) {
      held = p;
    },
    skipTo(p) {
      held = null;
      ahead = (p - dayPhase(Date.now())) * CYCLE_MS;
    },
    update(camera, nowMs = Date.now()) {
      const p = held ?? dayPhase(nowMs + ahead);
      if (p !== phase) setTime(p);
      dome.tick(nowMs, renderer.getPixelRatio());
      group.position.copy(camera.position);
      // Height above the ground under the camera (hills included), not above sea level.
      const ground = groundY(camera.position.x, camera.position.z);
      const h = Math.max(0, camera.position.y - ground);
      shadow?.update(camera, ground);
      fog.near = FOG_NEAR + h * 1.5;
      fog.far = FOG_FAR + h * 3;
      // Near plane grows with height so road layers stay crisp from high up.
      // Nothing past the fog's far distance is visible, so the far plane stops
      // just beyond it; whole chunks behind the fog are then culled. The sky
      // dome is scaled to stay inside the far plane.
      const near = THREE.MathUtils.clamp(h * 0.01, 0.3, 20);
      const far = fog.far * 1.05 + 10;
      group.scale.setScalar((far * 0.95) / R);
      if (Math.abs(camera.near - near) > 1e-3 || Math.abs(camera.far - far) > 1e-3) {
        camera.near = near;
        camera.far = far;
        camera.updateProjectionMatrix();
      }
    },
  };
}
