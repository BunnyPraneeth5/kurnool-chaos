import * as THREE from 'three';
import { VEHICLES, type VehicleType } from '../vehicles/params';

// Motion blur at speed (Bunny, 2026-12-31): the road and what is beside it smear past, the way a
// camera sees it. How far each point smears comes from how the picture really moves: the road under
// you a lot, buildings a little, the sky not at all. Your own vehicle stays sharp.
//  - High graphics: inside the last step of glow.ts, which knows how far away everything is.
//  - Low graphics (phones): the finished picture is copied and drawn once more with a few looks per
//    point; how far away things are is guessed: flat road below the horizon, houses 12 m beside you.
// Slow driving, walking, the map and photos never pay for it: then nothing here runs.

/** From this speed (m/s) it starts; all of it at the second (about 40 and 100 km/h). */
const FROM = 11, FULL = 28;
/** How long the "shutter" stays open (s). */
const SHUTTER = 0.024;

/** 0 slow to 1 fast. */
export function blurAt(speed: number): number {
  const k = Math.min(1, Math.max(0, (Math.abs(speed) - FROM) / (FULL - FROM)));
  return k * k * (3 - 2 * k);
}

/** The vehicle we are in, as it moves: `way` is where it is going, `a` where its nose points. */
export interface Moving {
  type: VehicleType;
  x: number;
  y: number;
  z: number;
  a: number;
  way: number;
  speed: number;
}

/** Values both ways of drawing share. */
export const blurUniforms = {
  /** how the camera moves while the shutter is open: right, up, forward (m; right and up times the lens) */
  uMove: { value: new THREE.Vector3() },
  uTurn: { value: 0 },
  /** our vehicle on the screen: middle and half size (-1 to 1), kept sharp */
  uOwn: { value: new THREE.Vector4(0, -0.3, 0.3, 0.4) },
  /** nothing of our vehicle is further from the camera than this (m) */
  uOwnFar: { value: 12 },
};

/** `blurred(uv, z, near)`: the picture `tMap` smeared for a point `z` metres away. LOOKS and look( uv ) are given by the user of it. */
export const BLUR_GLSL = /* glsl */ `
uniform vec3 uMove;
uniform float uTurn;
uniform vec4 uOwn;
uniform float uOwnFar;
bool ours( vec2 uv, float z ) {
	vec2 q = ( uv * 2.0 - 1.0 - uOwn.xy ) / uOwn.zw;
	return z < uOwnFar && dot( q, q ) < 1.0;
}
vec2 smear( vec2 uv, float z ) {
	vec2 s = 0.5 * ( ( ( uv * 2.0 - 1.0 ) * uMove.z - uMove.xy ) / max( z, 3.0 ) + vec2( uTurn, 0.0 ) );
	return s * min( 1.0, 0.05 / max( length( s ), 1e-5 ) );
}
vec4 blurred( vec2 uv, float z ) {
	vec4 here = look( uv );
	if ( ours( uv, z ) ) return here;
	vec2 s = smear( uv, z );
	if ( dot( s, s ) < 1e-6 ) return here;
	float at = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	vec3 sum = here.rgb;
	float n = 1.0;
	for ( int i = 0; i < LOOKS; i ++ ) {
		vec2 p = clamp( uv + s * ( ( float( i ) + at ) / float( LOOKS ) - 0.5 ), 0.001, 0.999 );
		vec4 c = look( p );
		if ( ours( p, c.a ) ) continue; // our vehicle must not leave a ghost of itself on the road
		sum += c.rgb;
		n += 1.0;
	}
	return vec4( sum / n, here.a );
}`;

// Low graphics: the copied screen, with a guessed distance. Alpha of a look is not a distance here,
// so what is our vehicle is told by its place alone.
const LOW = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec3 uRoom;
#define LOOKS 8
vec4 look( vec2 uv ) {
	return vec4( texture2D( tMap, uv ).rgb, 0.0 );
}
${BLUR_GLSL}
void main() {
	vec2 p = vUv * 2.0 - 1.0;
	float side = uRoom.y / max( abs( p.x ), 0.02 );
	float road = uRoom.x / max( uRoom.z - p.y, 0.02 );
	float z = min( min( side, road ), 400.0 );
	if ( ours( vUv, 0.0 ) ) discard;
	gl_FragColor = vec4( blurred( vUv, z ).rgb, 1.0 );
}`;
const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = position.xy * 0.5 + 0.5;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

export class SpeedBlur {
  /** Blurring this frame. */
  busy = false;
  /** Off for good on a device that turned out slow. */
  allowed = !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  private readonly fwd = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  private readonly size = new THREE.Vector2();
  private lastWay: number | null = null;
  private turn = 0;
  private copy: THREE.FramebufferTexture | null = null;
  private quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly room = new THREE.Vector3();

  /** Once per frame, after the camera is placed. `m`: the vehicle we are in, or null for no blur. */
  update(m: Moving | null, camera: THREE.PerspectiveCamera, dt: number): void {
    const k = m && this.allowed ? blurAt(m.speed) : 0;
    this.busy = k > 0;
    if (!m || !this.busy) {
      this.lastWay = null;
      this.turn = 0;
      return;
    }
    camera.updateMatrixWorld();
    camera.matrixWorld.extractBasis(this.right, this.up, this.fwd);
    this.fwd.negate();
    const fx = camera.projectionMatrix.elements[0], fy = camera.projectionMatrix.elements[5];
    // Which way the camera turns: only gently, or a quick swipe would smear everything.
    const way = Math.atan2(this.fwd.x, this.fwd.z);
    const d = this.lastWay === null ? 0 : Math.atan2(Math.sin(way - this.lastWay), Math.cos(way - this.lastWay));
    this.lastWay = way;
    this.turn += (d / Math.max(dt, 1 / 120) - this.turn) * Math.min(1, dt * 10);

    const far = Math.abs(m.speed) * SHUTTER * k, sign = Math.sign(m.speed);
    this.v.set(Math.sin(m.way) * sign, 0, Math.cos(m.way) * sign);
    const u = blurUniforms;
    u.uMove.value.set(this.v.dot(this.right) * far * fx, this.v.dot(this.up) * far * fy, this.v.dot(this.fwd) * far);
    u.uTurn.value = THREE.MathUtils.clamp(this.turn * SHUTTER * fx, -0.05, 0.05) * k;

    // Our own vehicle on the screen.
    const t = VEHICLES[m.type], tall = t.roof;
    this.v.set(m.x, m.y + tall / 2, m.z);
    const dist = Math.max(2, this.v.distanceTo(camera.position));
    this.v.project(camera);
    const sideways = Math.abs(Math.sin(m.a - way)), long = t.len / 2;
    const w = (t.w / 2) * Math.abs(Math.cos(m.a - way)) + long * sideways + 0.35;
    const h = tall / 2 + long * Math.abs(this.fwd.y) + 0.3;
    // An ellipse round a box: 1.25 times its half size.
    u.uOwn.value.set(this.v.x, this.v.y, (1.25 * w * fx) / dist, (1.25 * h * fy) / dist);
    u.uOwnFar.value = dist + long + 0.6;
    // Low graphics' guess: height over the road, houses beside it, and where the horizon is.
    const level = Math.max(0.3, Math.hypot(this.fwd.x, this.fwd.z));
    this.room.set(Math.max(1.5, camera.position.y - m.y) * fy, 12 * fx, (-this.fwd.y / level) * fy);
  }

  /** Low graphics: smear what is on the screen. */
  paint(r: THREE.WebGLRenderer): void {
    if (!this.busy) return;
    const s = r.getDrawingBufferSize(this.size);
    if (!this.copy || this.copy.image.width !== s.x || this.copy.image.height !== s.y) {
      this.copy?.dispose();
      this.copy = new THREE.FramebufferTexture(s.x, s.y);
      this.copy.minFilter = this.copy.magFilter = THREE.LinearFilter;
    }
    if (!this.quad) {
      const tri = new THREE.BufferGeometry(); // one triangle over the whole screen
      tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      this.quad = new THREE.Mesh(tri, new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: LOW, uniforms: { tMap: { value: null }, uRoom: { value: this.room }, ...blurUniforms },
        depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      }));
      this.quad.frustumCulled = false;
    }
    r.copyFramebufferToTexture(this.copy);
    this.quad.material.uniforms.tMap.value = this.copy;
    const auto = r.autoClear;
    r.autoClear = false;
    r.render(this.quad, this.flat);
    r.autoClear = auto;
  }
}
