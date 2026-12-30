import * as THREE from 'three';
import { groundY } from '../map/terrain';
import { lampBoost, whenHdr } from './hdr';
import { CYCLE_MS, dayPhase, fixedPhase, lookAt, sunAt, type Look } from './daytime';

// Sky, sun, fog and the light over the city. The dusk look was ported from
// reference/port-meridian-demo.html (gradient sky dome, low sun disc, warm fog,
// hemisphere + directional light); since 2026-12-13 it moves through dawn, day,
// dusk and night (daytime.ts). Light intensities are higher than the demo's because
// current Three.js uses physical light units (see DECISIONS.md 2026-11-11).

// Fog at street level, as in the demo (far distance comes from the quality
// setting). It is pushed out as the camera rises.
const FOG_NEAR = 90;

const R = 1000; // sky dome radius before it is scaled to the camera's far plane
const STARS = 700;
/** Re-colour the sky dome when the day has moved on this much (about 0.3 s at 10 min). */
const DOME_STEP = 0.0005;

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
  /** Jump to a time of day; the clock runs on from there (sleeping at home, only when you play alone). */
  skipTo(phase: number): void;
}

export function createSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer, fogFar: number): Sky {
  const FOG_FAR = fogFar;
  let held = fixedPhase(location.search);
  const fog = new THREE.Fog(0x000000, FOG_NEAR, FOG_FAR);
  scene.fog = fog;

  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  scene.add(sun);

  const group = new THREE.Group();
  scene.add(group);

  const dome = new THREE.SphereGeometry(R, 32, 20);
  const domePos = dome.attributes.position;
  const domeCols = new Float32Array(domePos.count * 3);
  dome.setAttribute('color', new THREE.BufferAttribute(domeCols, 3));
  const skyMesh = new THREE.Mesh(
    dome,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }),
  );
  skyMesh.renderOrder = -2;
  skyMesh.frustumCulled = false;
  group.add(skyMesh);

  // Stars: one draw call, only shown when it is dark enough.
  const starPos: number[] = [];
  let seed = 7;
  const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < STARS; i++) {
    const y = 0.08 + 0.92 * Math.sqrt(rnd()); // more of them high up
    const a = rnd() * Math.PI * 2;
    const f = Math.sqrt(1 - y * y);
    starPos.push(Math.cos(a) * f * R * 0.97, y * R * 0.97, Math.sin(a) * f * R * 0.97);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -1;
  stars.frustumCulled = false;
  stars.visible = false;
  group.add(stars);

  // The sun's disc by day; the same disc, smaller and pale, is the moon at night.
  const discMat = new THREE.MeshBasicMaterial({ color: 0xffe6b8, fog: false, depthWrite: false, toneMapped: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(64, 40), discMat);
  disc.renderOrder = -1;
  disc.frustumCulled = false;
  group.add(disc);

  const a = new THREE.Color();
  const b = new THREE.Color();
  const listeners: ((look: Look) => void)[] = [];
  let look = lookAt(0);
  let phase = -1;
  let ahead = 0; // ms the clock was put forward
  let domePhase = -1;

  const paintDome = (l: Look): void => {
    const stops: [number, number][] = [
      [-1, l.sky[0]],
      [0.02, l.sky[1]],
      [0.13, l.sky[2]],
      [0.38, l.sky[3]],
      [1, l.sky[4]],
    ];
    for (let i = 0; i < domePos.count; i++) {
      const t = domePos.getY(i) / R;
      let k = 0;
      while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
      const f = THREE.MathUtils.clamp((t - stops[k][0]) / (stops[k + 1][0] - stops[k][0]), 0, 1);
      a.setHex(stops[k][1]).lerp(b.setHex(stops[k + 1][1]), f);
      domeCols[i * 3] = a.r;
      domeCols[i * 3 + 1] = a.g;
      domeCols[i * 3 + 2] = a.b;
    }
    dome.attributes.color.needsUpdate = true;
  };

  const setTime = (p: number): void => {
    phase = p;
    look = lookAt(p);
    fog.color.setHex(look.fog);
    renderer.setClearColor(look.fog);
    hemi.color.setHex(look.hemiSky);
    hemi.groundColor.setHex(look.hemiGround);
    hemi.intensity = look.hemi;
    sun.color.setHex(look.sunColour);
    sun.intensity = look.sun;
    const s = sunAt(p);
    sun.position.set(s.dir[0], s.dir[1], s.dir[2]);
    // The disc sits lower than the light so the dusk sun still touches the horizon
    // as it always did; the moon stands where its light comes from.
    const dy = s.isSun ? s.dir[1] - 0.22 : s.dir[1] - 0.05;
    const flat = Math.hypot(s.dir[0], s.dir[2]) || 1;
    const fl = Math.sqrt(Math.max(0, 1 - dy * dy));
    disc.position.set((s.dir[0] / flat) * fl * 924, dy * 924, (s.dir[2] / flat) * fl * 924);
    disc.lookAt(0, 0, 0);
    disc.scale.setScalar(s.isSun ? 1 : 0.45);
    discMat.color.setHex(s.isSun ? 0xffe6b8 : 0xdfe6ff).multiplyScalar(lampBoost(s.isSun ? 5 : 1.8));
    disc.visible = dy > -0.03 && (s.isSun || look.stars > 0.2);
    starMat.opacity = look.stars;
    stars.visible = look.stars > 0.01;
    if (Math.abs(p - domePhase) > DOME_STEP) {
      domePhase = p;
      paintDome(look);
    }
    for (const cb of listeners) cb(look);
  };

  // Everything that shines is set again when the glow goes on or off.
  whenHdr(() => phase >= 0 && setTime(phase));

  return {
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
      domePhase = -1;
    },
    skipTo(p) {
      held = null;
      ahead = (p - dayPhase(Date.now())) * CYCLE_MS;
      domePhase = -1;
    },
    update(camera, nowMs = Date.now()) {
      const p = held ?? dayPhase(nowMs + ahead);
      if (p !== phase) setTime(p);
      group.position.copy(camera.position);
      // Height above the ground under the camera (hills included), not above sea level.
      const h = Math.max(0, camera.position.y - groundY(camera.position.x, camera.position.z));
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
