import * as THREE from 'three';
import type { Look } from './daytime';
import { cloudNoise } from './skyDome';

// Light PBR surfaces (Bunny, 2026-12-31), high graphics only. Every solid thing in the game is a
// Lambert material, so instead of swapping about 50 materials this changes the light sums inside
// Lambert itself: a GGX highlight from the sun or moon, Fresnel, roughness, and a reflection of
// the sky's own colours. Roads, ground, walls and vehicles say what they are made of (`surface`);
// roads, ground and walls then get relief, hollows, wear and cracks from one small noise picture
// made at the start and laid on by world position, so nothing is downloaded and no mesh needs
// texture coordinates. Low graphics never calls `usePbr`: phones keep the plain shader.

export type Surface = 'road' | 'ground' | 'wall' | 'vehicle';

/** Say what a material is made of. Does nothing on low graphics. Call before it is first drawn. */
export function surface<T extends THREE.Material>(mat: T, kind: Surface): T {
  mat.defines = { ...mat.defines, [`SURF_${kind.toUpperCase()}`]: '' };
  return mat;
}

/** A solid thing that moves (vehicles, people): throws a sun shadow and has shadows fall on it. */
export function solid<T extends THREE.Object3D>(mesh: T): T {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

const SIZE = 512;

/** Slopes in x and y, hollows and large patches: four bytes a point, and it repeats without a seam. */
export function surfaceNoise(size = SIZE): Uint8Array {
  const grain = cloudNoise(size, size / 16, 0.8), wide = cloudNoise(size);
  const spread = (n: Float32Array): ((i: number) => number) => {
    let lo = 1, hi = 0;
    for (const v of n) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    return (i) => (n[i] - lo) / (hi - lo);
  };
  const g = spread(grain), w = spread(wide);
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const up = ((y + size - 1) % size) * size, down = ((y + 1) % size) * size, row = y * size;
    for (let x = 0; x < size; x++) {
      const i = row + x, k = i * 4;
      const sx = g(row + ((x + 1) % size)) - g(row + ((x + size - 1) % size)), sy = g(down + x) - g(up + x);
      out[k] = Math.round(THREE.MathUtils.clamp(0.5 + sx * 2, 0, 1) * 255);
      out[k + 1] = Math.round(THREE.MathUtils.clamp(0.5 + sy * 2, 0, 1) * 255);
      out[k + 2] = Math.round(g(i) * 255);
      out[k + 3] = Math.round(w(i) * 255);
    }
  }
  return out;
}

/** Every material gets its own copy of the shader's values; this one picture stays shared. */
class SharedPicture extends THREE.DataTexture {
  override clone(): this {
    return this;
  }
}

// Plain objects, not THREE.Color: three.js copies its own kinds per material, and these must stay live.
const sky = { x: 0.3, y: 0.5, z: 0.8 }, haze = { x: 0.7, y: 0.75, z: 0.8 }, floor = { x: 0.2, y: 0.16, z: 0.12 };
const c = new THREE.Color();
function put(to: { x: number; y: number; z: number }, hex: number, k: number): void {
  c.setHex(hex);
  to.x = c.r * k;
  to.y = c.g * k;
  to.z = c.b * k;
}

/** What surfaces mirror: the sky as it looks now. */
export function setSurfaceSky(look: Look): void {
  put(sky, look.sky[3], 0.9);
  put(haze, look.sky[2], 0.5); // houses and trees hide much of it down there
  put(floor, look.hemiGround, 0.12 * look.hemi);
}

const PARS = /* glsl */ `
varying vec3 vViewPosition;
uniform sampler2D surfNoise; // slopes in rg, hollows in b, large patches in a
uniform vec3 surfSky;
uniform vec3 surfHaze;
uniform vec3 surfFloor;

struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
	float rough;
	float f0;
	float shiny;
};

void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float nl = saturate( dot( geometryNormal, directLight.direction ) );
	if ( nl <= 0.0 ) return;
	vec3 irradiance = nl * directLight.color;
	// Soil, plaster and cloth hardly shine: only what does pays for it.
	if ( material.shiny < 0.5 ) {
		reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
		return;
	}
	// GGX, Smith-Schlick and Schlick's Fresnel.
	vec3 h = normalize( directLight.direction + geometryViewDir );
	float nh = saturate( dot( geometryNormal, h ) ), nv = saturate( dot( geometryNormal, geometryViewDir ) ), vh = saturate( dot( geometryViewDir, h ) );
	float a = material.rough * material.rough, a2 = a * a, d = nh * nh * ( a2 - 1.0 ) + 1.0, k = a * 0.5;
	float shine = a2 / ( PI * d * d ) * 0.25 / ( ( nl * ( 1.0 - k ) + k ) * ( nv * ( 1.0 - k ) + k ) );
	float f = material.f0 + ( 1.0 - material.f0 ) * exp2( ( -5.55473 * vh - 6.98316 ) * vh );
	reflectedLight.directDiffuse += irradiance * ( ( 1.0 - f ) * BRDF_Lambert( material.diffuseColor ) + min( shine * f, 4.0 ) );
}

void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}

#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert
`;

const SETUP = /* glsl */ `
LambertMaterial material;
material.specularStrength = specularStrength;
material.rough = 0.8;
material.f0 = 0.04;
material.shiny = 0.0;
vec3 surfEye = normalize( vViewPosition );
float surfHollow = 1.0; // ambient occlusion in the small hollows
#if defined( SURF_ROAD ) || defined( SURF_GROUND ) || defined( SURF_WALL )
	vec3 surfAt = cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz;
#endif
#ifdef SURF_ROAD
	// Asphalt: small stones, darker and lighter stretches, cracks here and there, worn paint.
	vec4 grit = texture2D( surfNoise, surfAt.xz * 0.43 );
	vec4 wide = texture2D( surfNoise, vec2( surfAt.x * 0.021 + surfAt.z * 0.009, surfAt.z * 0.021 - surfAt.x * 0.009 ) );
	float paint = smoothstep( 0.2, 0.32, dot( diffuseColor.rgb, vec3( 0.35, 0.55, 0.1 ) ) );
	float worn = paint * smoothstep( 0.5, 0.75, grit.b * 0.6 + wide.a * 0.5 );
	diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.12, 0.115, 0.13 ), worn * 0.7 );
	paint *= 1.0 - worn * 0.7;
	float crackAt = texture2D( surfNoise, surfAt.xz * 0.057 ).a + ( grit.a - 0.5 ) * 0.05;
	float crack = ( 1.0 - smoothstep( 0.0, 0.006, abs( crackAt - 0.52 ) ) ) * smoothstep( 0.52, 0.66, wide.a );
	diffuseColor.rgb *= mix( mix( 0.78, 1.25, wide.a ) * mix( 0.84, 1.18, grit.b ), 1.0, paint * 0.6 ) * ( 1.0 - 0.55 * crack );
	surfHollow = mix( 0.72, 1.0, smoothstep( 0.1, 0.55, grit.b ) ) * ( 1.0 - 0.4 * crack );
	vec2 slope = ( grit.rg - 0.5 ) * mix( 1.1, 0.5, paint );
	normal = normalize( normal - slope.x * viewMatrix[ 0 ].xyz - slope.y * viewMatrix[ 2 ].xyz );
	material.rough = mix( mix( 0.68, 0.5, wide.a ), 0.45, paint );
	material.shiny = step( vViewPosition.z, 90.0 );
#endif
#ifdef SURF_GROUND
	vec4 grit = texture2D( surfNoise, surfAt.xz * 0.19 );
	vec4 wide = texture2D( surfNoise, vec2( surfAt.x * 0.017 + surfAt.z * 0.007, surfAt.z * 0.017 - surfAt.x * 0.007 ) );
	diffuseColor.rgb *= mix( 0.86, 1.24, wide.a ) * mix( 0.84, 1.2, grit.b );
	surfHollow = mix( 0.7, 1.0, smoothstep( 0.1, 0.55, grit.b ) );
	vec2 slope = ( grit.rg - 0.5 ) * 1.5;
	normal = normalize( normal - slope.x * viewMatrix[ 0 ].xyz - slope.y * viewMatrix[ 2 ].xyz );
	material.rough = 0.92;
#endif
#ifdef SURF_WALL
	// Plaster and concrete: laid on from the side each wall faces, with rain marks running down.
	vec3 facing = ( vec4( normal, 0.0 ) * viewMatrix ).xyz;
	bool flatTop = abs( facing.y ) > 0.7;
	vec3 along = flatTop ? vec3( 1.0, 0.0, 0.0 ) : normalize( vec3( facing.z, 0.0, - facing.x ) );
	vec3 across = flatTop ? vec3( 0.0, 0.0, 1.0 ) : vec3( 0.0, 1.0, 0.0 );
	vec2 at = vec2( dot( surfAt, along ), dot( surfAt, across ) );
	vec4 grit = texture2D( surfNoise, at * 0.31 );
	float marks = texture2D( surfNoise, flatTop ? at * 0.05 : vec2( at.x * 0.13, at.y * 0.021 ) ).a;
	#ifdef USE_EMISSIVEMAP
		// Window panes: where the night picture has a light behind the wall.
		float pane = step( 0.04, emissiveColor.r + emissiveColor.g ) * ( 1.0 - atlasUntint );
	#else
		float pane = 0.0;
	#endif
	diffuseColor.rgb *= mix( mix( 0.84, 1.1, marks ) * mix( 0.93, 1.05, grit.b ), 1.0, pane );
	surfHollow = mix( mix( 0.86, 1.0, smoothstep( 0.1, 0.5, grit.b ) ), 1.0, pane );
	vec2 slope = ( grit.rg - 0.5 ) * 0.55 * ( 1.0 - pane );
	normal = normalize( normal - ( viewMatrix * vec4( along * slope.x + across * slope.y, 0.0 ) ).xyz );
	material.rough = mix( 0.86, 0.12, pane );
	material.f0 = mix( 0.04, 0.12, pane );
	material.shiny = pane;
#endif
#ifdef SURF_VEHICLE
	// Lacquered paint; dark blue glass is smoother, black rubber is dull.
	float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
	float glass = step( diffuseColor.r * 1.5, diffuseColor.b ) * ( 1.0 - smoothstep( 0.08, 0.12, lum ) );
	float rubber = ( 1.0 - smoothstep( 0.015, 0.03, lum ) ) * ( 1.0 - glass );
	material.rough = mix( mix( 0.3, 0.1, glass ), 0.8, rubber );
	material.f0 = mix( 0.05, 0.1, glass );
	material.shiny = 1.0;
#endif
material.diffuseColor = diffuseColor.rgb;
if ( material.shiny > 0.5 ) {
	// The sky mirrored in it: blurred by roughness, weakest straight on (Karis' fit of the BRDF).
	vec3 up = ( vec4( reflect( - surfEye, normal ), 0.0 ) * viewMatrix ).xyz;
	float soft = material.rough * 0.7;
	vec3 seen = mix( surfFloor, mix( surfHaze, surfSky, smoothstep( 0.0, 0.7, up.y ) ), smoothstep( - 0.05 - soft, 0.08 + soft, up.y ) );
	float nv = saturate( dot( normal, surfEye ) );
	vec4 r = material.rough * vec4( - 1.0, - 0.0275, - 0.572, 0.022 ) + vec4( 1.0, 0.0425, 1.04, - 0.04 );
	float g = min( r.x * r.x, exp2( - 9.28 * nv ) ) * r.x + r.y;
	reflectedLight.indirectDiffuse += seen * surfHollow * max( material.f0 * ( - 1.04 * g + r.z ) + 1.04 * g + r.w, 0.0 );
}
`;

let on = false;
/** Are the light PBR surfaces on? */
export function pbrOn(): boolean {
  return on;
}

/** Switch the surfaces on for the whole game. Call once, before the first picture. */
export function usePbr(anisotropy: number): void {
  if (on) return;
  const chunk = THREE.ShaderChunk as { lights_lambert_pars_fragment: string; lights_lambert_fragment: string; aomap_fragment: string };
  if (!chunk.lights_lambert_pars_fragment.includes('RE_Direct_Lambert') || !chunk.lights_lambert_fragment.includes('LambertMaterial material;')) {
    throw new Error('Light PBR: three.js changed its Lambert shader');
  }
  chunk.lights_lambert_pars_fragment = PARS;
  chunk.lights_lambert_fragment = SETUP;
  chunk.aomap_fragment += '\n#ifdef LAMBERT\n\treflectedLight.indirectDiffuse *= surfHollow;\n#endif';
  const tex = new SharedPicture(surfaceNoise(), SIZE, SIZE, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.min(2, anisotropy);
  tex.needsUpdate = true;
  Object.assign(THREE.ShaderLib.lambert.uniforms, {
    surfNoise: { value: tex },
    surfSky: { value: sky },
    surfHaze: { value: haze },
    surfFloor: { value: floor },
  });
  on = true;
}
