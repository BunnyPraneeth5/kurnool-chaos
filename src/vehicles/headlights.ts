import * as THREE from 'three';
import type { BeamPass } from '../world/glow';
import { softRound } from '../world/soft';
import { bodyHalf, eachBody, lampBrightness, underGlow } from './models';
import type { VehicleType } from './params';

// Headlights at night (Bunny, 2026-12-30: "volumetric lights"). No real Three.js lights and no
// shadows; the nearest vehicles with their lights on are picked once a frame.
//
// High graphics (`BeamPass`, drawn small by glow.ts, which knows how far away everything is): one box per
// vehicle round its beam. In it each pixel works out how much of the beam hangs in the air between
// the eye and what is there, and how much falls on it, so roads, walls, people and other vehicles
// light up and the beam stops at them. The nearest street lamps get a soft cone in the same draw.
// Phones: a lit patch on the road that follows the ground, and a simpler beam for the nearest few.

/** Vehicles whose beams are drawn, and how far from the camera (m). */
export const BEAM_MAX = { high: 16, low: 6 } as const;
const RANGE = { high: 85, low: 45 } as const;
const STREET_MAX = 8;
const STREET_RANGE = 60;
const MIN_LAMPS = 0.04;
/** How far a beam lights what it hits, and how far you see it in the air (m). */
const REACH = 42;
const AIR = 20;
const noBeam = new Set<VehicleType>(['bicycle', 'bullockCart']);
/** Older lamps are warm, newer ones white. */
const WARM = new THREE.Color(1, 0.82, 0.52), WHITE = new THREE.Color(0.86, 0.93, 1);
const whiteLamps = new Set<VehicleType>(['suv', 'sports', 'ambulance']);

export interface LampSpot {
  /** the nose, and the lamps' height and distance from the middle (0: one lamp) */
  z: number;
  y: number;
  side: number;
}
const heads = new WeakMap<THREE.BufferGeometry, LampSpot>(), tails = new WeakMap<THREE.BufferGeometry, LampSpot>();

/** Where a model's headlights are: the most forward of its lamp parts (else the front of the body). */
export const headlightSpot = (geo: THREE.BufferGeometry): LampSpot => lampSpot(geo, 2, 1, heads);
/** And its tail lamps, the furthest back. */
export const tailSpot = (geo: THREE.BufferGeometry): LampSpot => lampSpot(geo, 3, -1, tails);

function lampSpot(geo: THREE.BufferGeometry, kind: number, way: 1 | -1, known: WeakMap<THREE.BufferGeometry, LampSpot>): LampSpot {
  let s = known.get(geo);
  if (s) return s;
  const part = geo.attributes.part, pos = geo.attributes.position;
  let far = -Infinity;
  for (let i = 0; i < part.count; i++) if (Math.round(part.getX(i)) === kind) far = Math.max(far, pos.getZ(i) * way);
  if (far === -Infinity) s = { z: bodyHalf(geo).len * way, y: 0.7, side: bodyHalf(geo).wid * 0.68 };
  else {
    let y = 0, side = 0, n = 0;
    for (let i = 0; i < part.count; i++) {
      if (Math.round(part.getX(i)) !== kind || pos.getZ(i) * way < far - 0.3) continue;
      y += pos.getY(i);
      side += Math.abs(pos.getX(i));
      n++;
    }
    side /= n;
    s = { z: far * way, y: y / n, side: side < 0.2 ? 0 : side };
  }
  known.set(geo, s);
  return s;
}

/* ---------- shaders ---------- */

const BEAM_VERTEX = /* glsl */ `
attribute vec3 iPos;
attribute vec3 iDir;
attribute vec3 iUp;
attribute vec4 iShape; // lamps' distance from the middle, reach, spread, light on what it hits
attribute vec4 iLight; // colour in the air, lamps' height over the ground
varying vec3 vWorld;
varying vec3 vPos;
varying vec3 vDir;
varying vec3 vUp;
varying vec4 vShape;
varying vec4 vLight;
void main() {
	vPos = iPos; vDir = iDir; vUp = iUp; vShape = iShape; vLight = iLight;
	vec3 right = cross( iUp, iDir );
	float h = position.z * iShape.y;
	float r = iShape.x + 0.14 + h * iShape.z * 1.42;
	float up = r, down = r;
	#ifdef DEPTH
	if ( iShape.w > 0.0 ) { r = iShape.x + 0.3 + h * 0.55; up = 0.25 + h * 0.18; down = iLight.w + 0.3 + h * 0.1; }
	#endif
	vWorld = iPos + iDir * h + right * position.x * r + iUp * position.y * ( position.y > 0.0 ? up : down );
	gl_Position = projectionMatrix * viewMatrix * vec4( vWorld, 1.0 );
}`;
const BEAM_FRAGMENT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vPos;
varying vec3 vDir;
varying vec3 vUp;
varying vec4 vShape;
varying vec4 vLight;
#ifdef DEPTH
uniform sampler2D tPicture;
uniform float uFar;
uniform float uStep;
uniform vec3 uForward;
#endif
void main() {
	vec3 ray = normalize( vWorld - cameraPosition );
	float end = 1e4;
	float side = vShape.x, lit = 0.0;
	vec3 right = cross( vUp, vDir );
	#ifdef DEPTH
	float z = texelFetch( tPicture, ivec2( gl_FragCoord.xy * uStep ), 0 ).a;
	end = z / max( dot( ray, uForward ), 1e-3 );
	vec3 hit = cameraPosition + ray * end;
	vec3 n = normalize( cross( dFdx( hit ), dFdy( hit ) ) + vec3( 1e-6 ) );
	if ( vShape.w > 0.0 && z < uFar ) {
		// What the beam falls on: a hot middle, a wide soft edge, and little above lamp height (dipped lights).
		vec3 q = hit - vPos;
		float h = dot( q, vDir );
		if ( h > 0.05 && h < vShape.y ) {
			if ( dot( n, ray ) > 0.0 ) n = -n;
			float y = dot( q, vUp ) / ( h + 0.4 ), x = dot( q, right );
			vec2 a = vec2( x - side, x + side ) / ( h + 0.4 );
			vec2 g = exp( -a * a * 26.0 ) + 0.3 * exp( -a * a * 9.0 );
			float low = min( y + 0.05, 0.0 ) / 0.3;
			float cut = mix( 0.05, 1.0, smoothstep( 0.05, -0.02, y ) ) * exp( -low * low );
			float away = 1.0 - h / vShape.y;
			// Sides that face away stay dark. Not asked of the road and kerbs: seen so flat, the answer is a guess.
			float faces = max( smoothstep( -0.35, 0.05, -dot( n, normalize( q ) ) ), smoothstep( 0.5, 0.3, dot( q, vUp ) + vLight.w ) );
			lit = vShape.w * ( g.x + g.y ) * cut * away * away / ( 1.0 + h * h * 0.006 ) * faces;
		}
	}
	#else
	// The road, or the beam would show through it.
	vec3 foot = cameraPosition - ( vPos - vUp * vLight.w );
	float fall = dot( ray, vUp );
	if ( fall < 0.0 ) end = -dot( foot, vUp ) / fall;
	#endif
	// The stretch of the view inside the beam: a cone whose tip lies behind the lamps.
	vec3 axis = vShape.w > 0.0 ? normalize( vDir - vUp * 0.045 ) : vDir;
	float spread = vShape.z * 1.3, back = ( side + 0.1 ) / spread;
	float cc = 1.0 / ( 1.0 + spread * spread );
	vec3 o = cameraPosition - ( vPos - axis * back );
	float rd = dot( ray, axis ), od = dot( o, axis );
	float a = rd * rd - cc, b = rd * od - dot( o, ray ) * cc, c = od * od - dot( o, o ) * cc;
	float disc = b * b - a * c;
	vec3 air = vec3( 0.0 );
	if ( disc > 0.0 ) {
		// (Written so that it holds up where the view runs along the cone's side and a is almost 0.)
		float s = -( b + ( b < 0.0 ? -1.0 : 1.0 ) * sqrt( disc ) ), t0 = s / a, t1 = c / s;
		if ( t0 > t1 ) { float w = t0; t0 = t1; t1 = w; }
		if ( a > 0.0 ) { if ( rd > 0.0 ) { t0 = t1; t1 = 1e4; } else { t1 = t0; t0 = 0.0; } }
		float len = min( vShape.y, AIR_M );
		// Between the lamps and the beam's end.
		float ha = ( back - od ) / rd, hb = ( back + len - od ) / rd;
		t0 = max( max( t0, min( ha, hb ) ), 0.0 );
		t1 = min( min( t1, max( ha, hb ) ), end );
		if ( t1 > t0 ) {
			float dt = ( t1 - t0 ) / float( STEPS ), sum = 0.0;
			float t = t0 + dt * ( DITHER );
			vec3 up = cross( axis, right );
			for ( int i = 0; i < STEPS; i ++ ) {
				vec3 q = cameraPosition + ray * t - vPos;
				float h = max( dot( q, axis ), 0.0 ), w = 0.09 + h * vShape.z;
				float x = dot( q, right ), y = dot( q, up );
				vec2 r = ( vec2( x - side, x + side ) * vec2( x - side, x + side ) + y * y ) / ( w * w );
				float gone = 1.0 - h / len;
				sum += ( exp( -r.x * 2.2 ) + exp( -r.y * 2.2 ) ) * gone * gone / ( 0.35 + h * h * 0.11 );
				t += dt;
			}
			// Dust throws most light forwards: a beam coming at you is far brighter than your own.
			float at = max( -dot( ray, axis ), 0.0 );
			air = vLight.rgb * sum * dt * ( 0.7 + 2.6 * at * at * at );
		}
	}
	#ifdef DEPTH
	gl_FragColor = vec4( min( air, vec3( 4.0 ) ), lit );
	#else
	gl_FragColor = vec4( sqrt( min( air, vec3( 0.7 ) ) ) * 0.75, 1.0 );
	#endif
}`;

// Phones: a patch of warm light on the road, like the pools under the street lamps.
const PATCH_VERTEX = /* glsl */ `
attribute vec3 iPos;
attribute vec3 iDir;
attribute vec3 iUp;
attribute vec4 iShape;
attribute vec4 iLight;
attribute vec2 iRise; // the ground's height half way along and at the end, over the nose's
varying vec2 vAt;
varying vec4 vShape;
void main() {
	vShape = iShape;
	float t = position.z, h = t * PATCH_M;
	vAt = vec2( position.x * ( 1.6 + h * 0.42 ), h );
	vec3 flatDir = normalize( vec3( iDir.x, 0.0, iDir.z ) );
	vec3 p = iPos + flatDir * h + vec3( flatDir.z, 0.0, -flatDir.x ) * vAt.x;
	p.y = iPos.y - iLight.w + 0.07 + iRise.x * 4.0 * t * ( 1.0 - t ) + iRise.y * t * ( 2.0 * t - 1.0 );
	// A little nearer to the eye, on the same spot of the screen: bumps in the road do not cut it.
	vec3 eye = cameraPosition - p;
	p += eye * min( 0.9 / length( eye ), 0.3 );
	gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const PATCH_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vShape;
void main() {
	float h = vAt.y;
	vec2 a = vec2( vAt.x - vShape.x, vAt.x + vShape.x ) / ( h + 0.5 );
	vec2 g = exp( -a * a * 26.0 ) + 0.3 * exp( -a * a * 9.0 );
	float away = 1.0 - h / PATCH_M;
	float k = vShape.w * ( g.x + g.y ) * away * away * smoothstep( 0.0, 1.6, h ) / ( 1.0 + h * h * 0.003 );
	gl_FragColor = vec4( min( k * vec3( 0.4, 0.34, 0.23 ), vec3( 0.32, 0.29, 0.22 ) ), 1.0 );
}`;
const PATCH_M = 22;

// The coloured light on the road under some vehicles: strongest at the sills, gone a metre out.
const UNDER_OUT = 1.1;
const UNDER_VERTEX = /* glsl */ `
varying vec2 vAt;
varying vec2 vHalf;
varying vec3 vTint;
void main() {
	vec2 whole = vec2( length( instanceMatrix[ 0 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
	vAt = position.xz * whole;
	vHalf = whole - UNDER_OUT;
	vTint = instanceColor;
	vec3 p = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
	// A little nearer to the eye, as the lit road: bumps do not cut it.
	vec3 eye = cameraPosition - p;
	p += eye * min( 0.8 / length( eye ), 0.3 );
	gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`;
const UNDER_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec2 vHalf;
varying vec3 vTint;
void main() {
	float k = 1.0 - min( length( max( abs( vAt ) - vHalf, 0.0 ) ) / UNDER_OUT, 1.0 );
	gl_FragColor = vec4( vTint * k * k, 1.0 );
}`;

/** Height of the ground (or bridge) at a place, nearest to `near`. */
export type HeightAt = (x: number, z: number, near: number) => number;

export class Headlights implements BeamPass {
  /** In the scene: phones' beams and patches, and the shine round lamps for both. */
  readonly group = new THREE.Group();
  /** Vehicles lit this frame. */
  count = 0;
  private streets = 0;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly patchGeo = new THREE.InstancedBufferGeometry();
  private readonly at: Record<'iPos' | 'iDir' | 'iUp' | 'iShape' | 'iLight' | 'iRise', THREE.InstancedBufferAttribute>;
  private readonly deep: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly simple: THREE.Mesh;
  private readonly patch: THREE.Mesh;
  readonly glows: THREE.Points;
  readonly under: THREE.InstancedMesh;
  private readonly glowPos: THREE.BufferAttribute;
  private readonly glowCol: THREE.BufferAttribute;
  /** Street lamp bulbs, and the nearest few (looked up again after some metres). */
  private bulbs: readonly { x: number; y: number; z: number }[] = [];
  private near: { x: number; y: number; z: number }[] = [];
  private nearX = Infinity;
  private nearZ = Infinity;
  private readonly best: THREE.Mesh[] = [];
  private readonly bestD: number[] = [];
  private readonly cam = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly pos = new THREE.Vector3();
  private readonly quat = new THREE.Quaternion();
  private readonly euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor() {
    const max = BEAM_MAX.high + STREET_MAX;
    const attr = (n: number, size: number): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.at = { iPos: attr(max, 3), iDir: attr(max, 3), iUp: attr(max, 3), iShape: attr(max, 4), iLight: attr(max, 4), iRise: attr(max, 2) };
    const box = new THREE.BoxGeometry(2, 2, 1).translate(0, 0, 0.5);
    this.geo.setAttribute('position', box.attributes.position);
    this.geo.setIndex(box.index);
    const strip = new THREE.PlaneGeometry(2, 1, 6, 14).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.patchGeo.setAttribute('position', strip.attributes.position);
    this.patchGeo.setIndex(strip.index);
    for (const [name, a] of Object.entries(this.at)) {
      if (name !== 'iRise') this.geo.setAttribute(name, a);
      this.patchGeo.setAttribute(name, a);
    }

    const beam = (deep: boolean): THREE.ShaderMaterial => new THREE.ShaderMaterial({
      vertexShader: BEAM_VERTEX,
      fragmentShader: BEAM_FRAGMENT,
      defines: { ...(deep ? { DEPTH: '' } : {}), STEPS: 5,
        // High: each 2 x 2 square looks at four depths, evened out in glow.ts.
        DITHER: deep ? '0.125 + 0.25 * ( mod( floor( gl_FragCoord.x ), 2.0 ) + 2.0 * mod( floor( gl_FragCoord.y ), 2.0 ) )' : '0.5', AIR_M: AIR.toFixed(1) },
      uniforms: deep ? { tPicture: { value: null }, uFar: { value: 1 }, uStep: { value: 2 }, uForward: { value: new THREE.Vector3() } } : {},
      side: deep ? THREE.BackSide : THREE.FrontSide,
      depthTest: !deep,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      toneMapped: false,
    });
    this.deep = new THREE.Mesh(this.geo, beam(true));
    this.simple = new THREE.Mesh(this.geo, beam(false));
    this.simple.name = 'headlight beams';
    this.patch = new THREE.Mesh(this.patchGeo, new THREE.ShaderMaterial({
      vertexShader: PATCH_VERTEX,
      fragmentShader: PATCH_FRAGMENT,
      defines: { PATCH_M: PATCH_M.toFixed(1) },
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }));
    this.patch.name = 'lit road';
    this.patch.renderOrder = 2;
    this.simple.renderOrder = 4;

    // Two lamps in front and two behind per vehicle (a bike has one of each).
    const glowGeo = new THREE.BufferGeometry();
    this.glowPos = new THREE.BufferAttribute(new Float32Array(BEAM_MAX.high * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.glowCol = new THREE.BufferAttribute(new Float32Array(BEAM_MAX.high * 4 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    glowGeo.setAttribute('position', this.glowPos);
    glowGeo.setAttribute('color', this.glowCol);
    this.glows = new THREE.Points(glowGeo, new THREE.PointsMaterial({
      map: softRound(), size: 1.5, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.glows.name = 'vehicle lamp glow';
    this.glows.renderOrder = 3;
    this.under = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      vertexShader: UNDER_VERTEX,
      fragmentShader: UNDER_FRAGMENT,
      defines: { UNDER_OUT: UNDER_OUT.toFixed(1) },
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }), BEAM_MAX.high);
    this.under.setColorAt(0, WHITE);
    this.under.name = 'light under vehicles';
    this.under.renderOrder = 2;
    this.group.name = 'headlights';
    for (const m of [this.deep, this.simple, this.patch, this.glows, this.under]) {
      m.frustumCulled = false;
      m.visible = false;
    }
    this.deep.visible = true;
    this.group.add(this.patch, this.simple, this.glows, this.under);
  }

  /** Street lamps that get a cone of light (high graphics). */
  setStreetLamps(bulbs: readonly { x: number; y: number; z: number }[]): void {
    this.bulbs = bulbs;
    this.nearX = Infinity;
  }

  get busy(): boolean {
    return this.count + this.streets > 0;
  }

  /** Once a frame: pick the vehicles and lamps to light. `high`: drawn by glow.ts. */
  update(camera: THREE.Camera, high: boolean, heightAt: HeightAt, lamps = lampBrightness()): void {
    this.count = this.streets = 0;
    if (lamps < MIN_LAMPS) {
      this.simple.visible = this.patch.visible = this.glows.visible = this.under.visible = false;
      return;
    }
    camera.getWorldPosition(this.cam);
    const range = high ? RANGE.high : RANGE.low;
    this.pickBodies(range, high ? BEAM_MAX.high : BEAM_MAX.low);
    const { iRise } = this.at;
    let g = 0, n = 0;
    for (const m of this.best) {
      const i = this.count++;
      const type = m.userData.vehicle as VehicleType;
      const spot = headlightSpot(m.geometry);
      this.quat.setFromEuler(this.euler.set(m.rotation.x, m.rotation.y, 0));
      this.dir.set(0, 0, 1).applyQuaternion(this.quat);
      this.up.set(0, 1, 0).applyQuaternion(this.quat);
      this.pos.set(0, spot.y, spot.z + 0.02).applyQuaternion(this.quat).add(m.position);
      const k = lamps * (1 - THREE.MathUtils.smoothstep(this.bestD[i], range * 0.65, range));
      const colour = whiteLamps.has(type) ? WHITE : WARM;
      this.put(i, spot.side, high ? REACH : 14, 0.15, k * (high ? 9 : 1.5), colour, k * (high ? 0.12 : 0.05), spot.y);
      if (!high) {
        const y = this.pos.y - spot.y, fx = this.dir.x, fz = this.dir.z;
        const rise = (d: number): number => THREE.MathUtils.clamp(heightAt(this.pos.x + fx * d, this.pos.z + fz * d, y + 0.5) - y, -d * 0.35, d * 0.35);
        iRise.setXY(i, rise(PATCH_M / 2), rise(PATCH_M));
      }
      const tint = underGlow(m);
      if (tint) {
        // Fainter as it leaves the ground.
        const half = bodyHalf(m.geometry), up = m.position.y - heightAt(m.position.x, m.position.z, m.position.y + 0.5);
        this.v.copy(m.position).addScaledVector(this.up, 0.06);
        this.under.setMatrixAt(n, this.mat.compose(this.v, this.quat, this.scale.set(half.wid + UNDER_OUT, 1, half.len + UNDER_OUT)));
        this.under.setColorAt(n++, this.tint.copy(tint).multiplyScalar(k * (high ? 0.27 : 0.21) * (1 - THREE.MathUtils.smoothstep(up, 0.3, 1.5))));
      }
      // The shine round a lamp is for whoever it points at.
      const see = this.dir.dot(this.v.subVectors(this.cam, this.pos).normalize());
      const shine = (v: number): number => k * (0.12 + 0.88 * THREE.MathUtils.smoothstep(v, 0.1, 0.95));
      const front = shine(see) * (high ? 2.2 : 1), back = shine(-see);
      for (const nose of [true, false]) {
        const at = nose ? spot : tailSpot(m.geometry);
        for (let s = -1; s <= 1; s += 2) {
          if (!at.side && s > 0) continue;
          this.v.set(s * at.side, at.y, at.z + (nose ? 0.12 : -0.12)).applyQuaternion(this.quat).add(m.position);
          this.glowPos.setXYZ(g, this.v.x, this.v.y, this.v.z);
          if (nose) this.glowCol.setXYZ(g, colour.r * front, colour.g * front, colour.b * front);
          else this.glowCol.setXYZ(g, 0.55 * back, 0.05 * back, 0.03 * back);
          g++;
        }
      }
    }
    if (high) this.pickStreets(lamps);
    this.geo.instanceCount = this.count + this.streets;
    this.patchGeo.instanceCount = this.count;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
    this.glows.geometry.setDrawRange(0, g);
    this.glows.visible = g > 0;
    this.under.count = n;
    this.under.visible = n > 0;
    this.under.instanceMatrix.needsUpdate = this.under.instanceColor!.needsUpdate = true;
    this.glowPos.needsUpdate = this.glowCol.needsUpdate = true;
    this.simple.visible = this.patch.visible = !high && this.count > 0;
  }

  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, picture: THREE.Texture, step: number): void {
    const u = this.deep.material.uniforms;
    u.tPicture.value = picture;
    u.uStep.value = step;
    u.uFar.value = camera.far * 0.8; // past this is the sky
    camera.getWorldDirection(u.uForward.value);
    renderer.render(this.deep, camera);
  }

  private readonly v = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly mat = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  private put(i: number, side: number, reach: number, spread: number, light: number, colour: THREE.Color, air: number, height: number): void {
    const { iPos, iDir, iUp, iShape, iLight } = this.at;
    iPos.setXYZ(i, this.pos.x, this.pos.y, this.pos.z);
    iDir.setXYZ(i, this.dir.x, this.dir.y, this.dir.z);
    iUp.setXYZ(i, this.up.x, this.up.y, this.up.z);
    iShape.setXYZW(i, side, reach, spread, light);
    iLight.setXYZW(i, colour.r * air, colour.g * air, colour.b * air, height);
  }

  /** The nearest vehicles with their lights on, nearest first. */
  private pickBodies(range: number, max: number): void {
    const { best, bestD } = this;
    best.length = bestD.length = 0;
    eachBody((m) => {
      if (!m.parent || !m.visible || m.userData.blown || m.userData.lightsOff || noBeam.has(m.userData.vehicle as VehicleType)) return;
      const d = Math.hypot(m.position.x - this.cam.x, m.position.z - this.cam.z);
      if (d > range || (best.length >= max && d >= bestD[best.length - 1])) return;
      let at = best.length;
      while (at > 0 && bestD[at - 1] > d) at--;
      best.splice(at, 0, m);
      bestD.splice(at, 0, d);
      if (best.length > max) best.length = bestD.length = max;
    });
  }

  private pickStreets(lamps: number): void {
    const { cam } = this;
    if (Math.hypot(cam.x - this.nearX, cam.z - this.nearZ) > 4) {
      this.nearX = cam.x;
      this.nearZ = cam.z;
      const d = (b: { x: number; z: number }): number => Math.hypot(b.x - cam.x, b.z - cam.z);
      this.near = this.bulbs.filter((b) => d(b) < STREET_RANGE).sort((a, b) => d(a) - d(b)).slice(0, STREET_MAX);
    }
    for (const b of this.near) {
      const k = lamps * (1 - THREE.MathUtils.smoothstep(Math.hypot(b.x - cam.x, b.z - cam.z), STREET_RANGE * 0.6, STREET_RANGE));
      this.pos.set(b.x, b.y, b.z);
      this.dir.set(0, -1, 0);
      this.up.set(1, 0, 0);
      this.put(this.count + this.streets++, 0, 9.5, 0.55, 0, WARM, k * 0.05, 0);
    }
  }
}
