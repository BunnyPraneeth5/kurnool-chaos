import * as THREE from 'three';
import type { Look } from './daytime';

// What you see when you look up (Bunny, 2026-12-31): a smooth sky, drifting clouds lit by the sun
// or the moon, the sun with its glare, a moon with dark plains and craters, and twinkling stars.
// One dome and one set of points; the clouds and the moon's face come from one small noise picture
// made at the start. Low graphics leaves out the clouds' second layer and shading.

const NOISE = 256;
const STARS = 900;
/** Seconds for the clouds to drift over one picture of noise. Counted from the clock: a room sees the same clouds. */
const DRIFT_S = 1500;
/** How big they look: radians across half the disc. Larger than life, like the city's signs. */
export const SUN_R = 0.05;
export const MOON_R = 0.043;

/** Smooth noise that repeats without a seam, 0..1, in `size` x `size` values. `from`: how many of its largest lumps fit across; `keep`: how strong each finer layer is. */
export function cloudNoise(size = NOISE, from = 4, keep = 0.55): Float32Array {
  const out = new Float32Array(size * size);
  let seed = 11, sum = 0;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let cells = from, amp = 1; cells <= size / 4; cells *= 2, amp *= keep) {
    const grid = Float32Array.from({ length: cells * cells }, rnd), step = cells / size;
    sum += amp;
    for (let y = 0; y < size; y++) {
      const gy = Math.floor(y * step), fy = y * step - gy, ty = fy * fy * (3 - 2 * fy), r0 = gy * cells, r1 = ((gy + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const gx = Math.floor(x * step), fx = x * step - gx, tx = fx * fx * (3 - 2 * fx), g1 = (gx + 1) % cells;
        const a = grid[r0 + gx] + (grid[r0 + g1] - grid[r0 + gx]) * tx, b = grid[r1 + gx] + (grid[r1 + g1] - grid[r1 + gx]) * tx;
        out[y * size + x] += (a + (b - a) * ty) * amp;
      }
    }
  }
  return out.map((v) => v / sum);
}

const CLOUDS = `
uniform sampler2D uNoise;
uniform float uDrift;
vec2 cloudAt(vec3 d) { return d.xz / (d.y + 0.12); }
float cloudAmount(vec2 p) {
  float n = texture2D(uNoise, p * 0.11 + vec2(uDrift, 0.0)).r;
  #ifdef FINE
  n = n * 0.72 + texture2D(uNoise, p * 0.37 + vec2(uDrift * 3.0, uDrift)).r * 0.28;
  #endif
  return smoothstep(0.5, 0.72, n);
}`;

const SKY_FRAG = `
varying vec3 vDir;
uniform vec3 uSky[5];
uniform vec3 uGlow, uDisc, uLit, uShade, uTo, uRight, uUp;
uniform float uSun, uMoon, uCloud, uLow;
${CLOUDS}
vec3 gradient(float y) {
  vec3 c = mix(uSky[0], uSky[1], smoothstep(-0.2, 0.02, y));
  c = mix(c, uSky[2], clamp((y - 0.02) / 0.11, 0.0, 1.0));
  c = mix(c, uSky[3], clamp((y - 0.13) / 0.25, 0.0, 1.0));
  return mix(c, uSky[4], clamp((y - 0.38) / 0.62, 0.0, 1.0));
}
void main() {
  vec3 d = normalize(vDir);
  vec3 col = gradient(d.y);
  float near = max(0.0, dot(d, uTo));
  // The glare: wide and warm near the horizon, tight when the sun is high.
  col += uGlow * uSun * (pow(near, 12.0) * mix(0.10, 0.32, uLow) + pow(near, 180.0) * 0.45);
  col += uGlow * uMoon * (pow(near, 60.0) * 0.10 + pow(near, 700.0) * 0.22);
  float over = smoothstep(-0.012, 0.004, d.y);
  if (uSun > 0.0) {
    float r = acos(min(1.0, near)) / ${SUN_R.toFixed(3)};
    col = mix(col, uDisc, (1.0 - smoothstep(0.9, 1.04, r)) * uSun * over);
  }
  if (uMoon > 0.0 && near > 0.9) {
    vec2 q = vec2(dot(d, uRight), dot(d, uUp)) / ${MOON_R.toFixed(3)};
    float r = length(q);
    if (r < 1.05) {
      vec3 n = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
      vec2 face = q * (0.10 + 0.03 * r * r);
      float plains = smoothstep(0.47, 0.6, texture2D(uNoise, face + 0.31).r);
      float craters = texture2D(uNoise, face * 5.0 + 0.7).r - 0.5;
      float lit = smoothstep(-0.12, 0.45, dot(n, normalize(vec3(-0.62, 0.3, 0.72))));
      vec3 moon = uDisc * (0.92 - plains * 0.34 + craters * 0.5) * (0.05 + 0.95 * lit);
      col = mix(col, moon + col * 0.5 * (1.0 - lit), (1.0 - smoothstep(0.95, 1.03, r)) * uMoon * over);
    }
  }
  if (d.y > 0.015 && uCloud > 0.0) {
    vec2 p = cloudAt(d);
    float c = cloudAmount(p);
    if (c > 0.0) {
      #ifdef FINE
      // Thinner towards the light: that side of the cloud is bright.
      float light = clamp(0.55 + (c - cloudAmount(p + uTo.xz * 0.35)) * 0.9, 0.0, 1.0);
      #else
      float light = 1.0 - c * 0.3;
      #endif
      vec3 cloud = mix(uShade, uLit, light) + uGlow * (uSun + uMoon * 0.4) * pow(near, 24.0) * 0.35 * (1.0 - c * 0.6);
      col = mix(col, cloud, c * uCloud * smoothstep(0.015, 0.16, d.y));
    }
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // A grain too fine to see, so the slow colours show no stripes.
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}`;

export class SkyDome {
  readonly group = new THREE.Group();
  private readonly sky: THREE.ShaderMaterial;
  private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly a = new THREE.Color();

  /** `r`: the dome's radius before it is scaled to the camera. */
  constructor(r: number, fine: boolean) {
    const n = cloudNoise(), px = new Uint8Array(n.length);
    // Stretched to the whole range, so the clouds do not depend on how the noise happened to fall.
    let lo = 1, hi = 0;
    for (const v of n) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
    n.forEach((v, i) => (px[i] = ((v - lo) / (hi - lo)) * 255));
    const noise = new THREE.DataTexture(px, NOISE, NOISE, THREE.RedFormat);
    noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
    noise.magFilter = THREE.LinearFilter;
    noise.minFilter = THREE.LinearMipmapLinearFilter;
    noise.generateMipmaps = true;
    noise.needsUpdate = true;
    const shared = { uNoise: { value: noise }, uDrift: { value: 0 }, uCloud: { value: 1 }, uTo: { value: new THREE.Vector3(0, 1, 0) } };
    const colour = (): { value: THREE.Color } => ({ value: new THREE.Color() });
    const defines = fine ? { FINE: '' } : {};

    this.sky = new THREE.ShaderMaterial({
      name: 'sky',
      defines,
      uniforms: {
        ...shared,
        uSky: { value: Array.from({ length: 5 }, () => new THREE.Color()) },
        uGlow: colour(), uDisc: colour(), uLit: colour(), uShade: colour(),
        uRight: { value: new THREE.Vector3() }, uUp: { value: new THREE.Vector3() },
        uSun: { value: 0 }, uMoon: { value: 0 }, uLow: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), this.sky);
    dome.name = 'sky';
    dome.renderOrder = -2;
    dome.frustumCulled = false;

    const at: number[] = [], kind: number[] = [];
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < STARS; i++) {
      const y = 0.04 + 0.96 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2, f = Math.sqrt(1 - y * y); // more of them high up
      at.push(Math.cos(a) * f * r * 0.97, y * r * 0.97, Math.sin(a) * f * r * 0.97);
      kind.push(rnd() ** 5, rnd(), rnd() * 6.28); // how bright (few are), warm or blue, when it twinkles
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
    const mat = new THREE.ShaderMaterial({
      name: 'stars',
      defines,
      uniforms: { ...shared, uTime: { value: 0 }, uShow: { value: 0 }, uPx: { value: 1 }, uBright: { value: 1 } },
      vertexShader: `
attribute vec3 kind;
uniform float uTime, uShow, uPx, uBright;
uniform vec3 uTo;
uniform float uCloud;
varying vec4 vCol;
${CLOUDS.replaceAll('texture2D(uNoise, ', 'textureLod(uNoise, ').replace(/\)\.r/g, ', 0.0).r')}
void main() {
  vec3 d = normalize(position);
  float twinkle = 0.78 + 0.22 * sin(uTime * (1.5 + kind.z) + kind.z * 7.0);
  float a = (0.35 + 0.65 * kind.x) * twinkle * uShow * smoothstep(0.03, 0.2, d.y);
  a *= 1.0 - cloudAmount(cloudAt(d)) * uCloud;
  a *= smoothstep(${Math.cos(MOON_R * 1.1).toFixed(6)}, ${Math.cos(MOON_R * 2.2).toFixed(6)}, dot(d, uTo)); // none in front of the moon
  vCol = vec4(mix(vec3(1.0, 0.86, 0.7), vec3(0.75, 0.86, 1.0), kind.y) * uBright, a);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = (1.5 + 2.2 * kind.x) * uPx;
}`,
      fragmentShader: `
varying vec4 vCol;
void main() {
  gl_FragColor = vec4(vCol.rgb, vCol.a * (1.0 - smoothstep(0.2, 0.5, length(gl_PointCoord - 0.5))));
  #include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.stars = new THREE.Points(g, mat);
    this.stars.name = 'stars';
    this.stars.renderOrder = -1;
    this.stars.frustumCulled = false;
    this.stars.visible = false;
    this.group.add(dome, this.stars);
  }

  /** New colours for the time of day. `to`: where the disc stands. `boost`: how much brighter than white lamps may be. */
  setLook(look: Look, to: readonly [number, number, number], isSun: boolean, boost: (n: number) => number): void {
    const u = this.sky.uniforms;
    look.sky.forEach((c, i) => (u.uSky.value as THREE.Color[])[i].setHex(c));
    const dir = (u.uTo.value as THREE.Vector3).set(...to);
    (u.uRight.value as THREE.Vector3).set(-dir.z, 0, dir.x).normalize();
    (u.uUp.value as THREE.Vector3).crossVectors(u.uRight.value as THREE.Vector3, dir).normalize();
    const up = THREE.MathUtils.smoothstep(to[1], -0.06, 0.02);
    u.uSun.value = isSun ? up : 0;
    u.uMoon.value = isSun ? 0 : up * THREE.MathUtils.smoothstep(look.stars, 0.1, 0.5);
    u.uLow.value = 1 - THREE.MathUtils.smoothstep(to[1], 0.05, 0.45);
    (u.uGlow.value as THREE.Color).setHex(look.sunColour);
    // Golden as it goes down, nearly white high up.
    (u.uDisc.value as THREE.Color).setHex(isSun ? 0xfff3d6 : 0xe8edff).lerp(this.a.setHex(0xffc255), isSun ? (u.uLow.value as number) * 0.8 : 0).multiplyScalar(boost(isSun ? 5 - 2.4 * (u.uLow.value as number) : 1.15));
    // Clouds: white by day, pink and purple at dusk, a little lighter than the sky at night.
    const night = Math.min(1, look.stars), white = 0.55 * (1 - (u.uLow.value as number)) * (1 - night);
    (u.uLit.value as THREE.Color).setHex(look.sunColour).lerp(this.a.setHex(0xffffff), white).multiplyScalar(1 - 0.9 * night);
    (u.uShade.value as THREE.Color).setHex(look.sky[2]).lerp(this.a.setHex(look.sky[3]), 0.35).multiplyScalar(0.92 + 0.35 * night);
    this.stars.visible = look.stars > 0.01;
    this.stars.material.uniforms.uShow.value = look.stars;
    this.stars.material.uniforms.uBright.value = boost(1.6);
  }

  /** Once a frame: clouds drift and stars twinkle. */
  tick(nowMs: number, pixelRatio: number): void {
    this.sky.uniforms.uDrift.value = (nowMs / 1000 / DRIFT_S) % 1; // shared with the stars
    const s = this.stars.material.uniforms;
    s.uTime.value = (nowMs / 1000) % 3600;
    s.uPx.value = Math.max(1, pixelRatio);
  }
}
