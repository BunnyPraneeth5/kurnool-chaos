import * as THREE from 'three';
import { BLUR_GLSL, blurUniforms } from './speedBlur';

// The picture with high graphics (Bunny, 2026-12-30): HDR bloom and lit beams.
//  1. The scene goes into a buffer that keeps light brighter than white. The materials' own colour
//     grade (grade.ts) still runs, so everything that does not shine looks exactly as before.
//  2. Headlight beams and street lamps are added at half size (a third on sharp screens), from how far away everything is: how much
//     light hangs in the air (rgb) and how much falls on what is there (alpha). See beams.ts.
//     The distance is kept in the picture's alpha, which nothing else uses. (Copying the depth
//     buffer instead cost a quarter of a frame on a laptop's Intel chip.)
//  3. Only what is brighter than white is blurred, in ever smaller copies, so a lamp gets a small
//     strong glow and a wide faint one.
//  4. All of it goes to the screen.
// Phones (low graphics) never come here: they draw straight to the screen.

/** Smaller and smaller copies for the blur; the first is a quarter of the screen each way. */
const LEVELS = 4;
/** Light above this glows. By day sunlit white walls are above 1 too, so the bar is higher. */
export const GLOW_FROM = { night: 1.05, day: 3 } as const;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = position.xy * 0.5 + 0.5;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;
const TO_LINEAR = /* glsl */ `
vec3 toLinear( vec3 c ) {
	return mix( pow( c * 0.9478672986 + 0.0521327014, vec3( 2.4 ) ), c * 0.0773993808, vec3( lessThanEqual( c, vec3( 0.04045 ) ) ) );
}`;
// The brightest part of each 4 x 4 block of the picture.
const PICK = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uFrom;
${TO_LINEAR}
vec3 lamp( vec2 o ) {
	vec3 c = min( toLinear( max( texture2D( tMap, vUv + o * uTexel ).rgb, 0.0 ) ), vec3( 24.0 ) );
	float l = max( c.r, max( c.g, c.b ) );
	return c * max( l - uFrom, 0.0 ) / max( l, 1e-3 );
}
void main() {
	gl_FragColor = vec4( ( lamp( vec2( -1.0, -1.0 ) ) + lamp( vec2( 1.0, -1.0 ) ) + lamp( vec2( -1.0, 1.0 ) ) + lamp( vec2( 1.0, 1.0 ) ) ) * 0.25, 1.0 );
}`;
const DOWN = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
void main() {
	vec3 c = texture2D( tMap, vUv ).rgb * 4.0;
	c += texture2D( tMap, vUv + uTexel ).rgb + texture2D( tMap, vUv - uTexel ).rgb;
	c += texture2D( tMap, vUv + vec2( uTexel.x, -uTexel.y ) ).rgb + texture2D( tMap, vUv - vec2( uTexel.x, -uTexel.y ) ).rgb;
	gl_FragColor = vec4( c * 0.125, 1.0 );
}`;
const UP = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
uniform float uFrom;
void main() {
	vec2 d = uTexel;
	vec3 c = texture2D( tMap, vUv + vec2( -2.0 * d.x, 0.0 ) ).rgb + texture2D( tMap, vUv + vec2( 2.0 * d.x, 0.0 ) ).rgb
		+ texture2D( tMap, vUv + vec2( 0.0, -2.0 * d.y ) ).rgb + texture2D( tMap, vUv + vec2( 0.0, 2.0 * d.y ) ).rgb;
	c += 2.0 * ( texture2D( tMap, vUv + d ).rgb + texture2D( tMap, vUv - d ).rgb
		+ texture2D( tMap, vUv + vec2( d.x, -d.y ) ).rgb + texture2D( tMap, vUv - vec2( d.x, -d.y ) ).rgb );
	gl_FragColor = vec4( c / 12.0 * uFrom, 1.0 );
}`;
const FINAL = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform sampler2D tGlow;
uniform sampler2D tBeams;
uniform float uGlow;
uniform float uBeams;
uniform vec2 uTexelB;
uniform bool uBlur;
#define LOOKS 8
vec4 look( vec2 uv ) {
	vec4 c = texture2D( tMap, uv );
	return vec4( clamp( c.rgb, 0.0, 4.0 ), c.a );
}
${BLUR_GLSL}
${TO_LINEAR}
void main() {
	vec3 shown = max( texture2D( tMap, vUv ).rgb, 0.0 );
	if ( uBlur ) shown = blurred( vUv, texture2D( tMap, vUv ).a ).rgb; // speedBlur.ts
	// Brighter than white: a red lamp stays red instead of turning orange, with a little white in its middle.
	shown = min( mix( shown, shown / max( max( shown.r, max( shown.g, shown.b ) ), 1.0 ), 0.85 ), 1.0 );
	vec3 light = texture2D( tGlow, vUv ).rgb * uGlow;
	if ( uBeams <= 0.0 && max( light.r, max( light.g, light.b ) ) < 0.001 ) {
		gl_FragColor = vec4( shown, 1.0 );
		return;
	}
	vec3 c = toLinear( shown );
	if ( uBeams > 0.0 ) {
		// Four looks around even out the beams' 2 x 2 steps and soften their small picture's edges.
		vec4 b = 0.25 * ( texture2D( tBeams, vUv + uTexelB * vec2( 0.5, 0.5 ) ) + texture2D( tBeams, vUv + uTexelB * vec2( -0.5, 0.5 ) )
			+ texture2D( tBeams, vUv + uTexelB * vec2( 0.5, -0.5 ) ) + texture2D( tBeams, vUv - uTexelB * 0.5 ) );
		light += b.rgb;
		// The night has turned everything blue: go half way back to grey, then lamp-coloured.
		vec3 own = mix( c, vec3( dot( c, vec3( 0.3, 0.5, 0.2 ) ) ), 0.6 ) * vec3( 1.22, 0.98, 0.68 );
		c = 1.0 - ( 1.0 - c ) * exp( -own * b.a / ( 1.0 + 0.2 * b.a ) );
	}
	// Light on top of light eases towards white instead of clipping.
	c = 1.0 - ( 1.0 - c ) * exp( -light );
	c = mix( 1.055 * pow( c, vec3( 0.4166667 ) ) - 0.055, c * 12.92, vec3( lessThanEqual( c, vec3( 0.0031308 ) ) ) );
	// A grain too fine to see, or soft glows show rings in a dark sky.
	float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
	gl_FragColor = vec4( c + grain / 255.0, 1.0 );
}`;

/** Draws the lit beams; given the picture with distances (m) in its alpha. */
export interface BeamPass {
  /** Anything to draw this frame? */
  readonly busy: boolean;
  /** `step`: pixels of that picture per pixel drawn, each way. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, picture: THREE.Texture, step: number): void;
}

/**
 * Solid things write how far away they are into alpha, and see-through ones (glows, shade, marks)
 * leave alpha alone. On the plain screen alpha is not used. Call before the first picture.
 * Colours and see-through amounts are also kept in range here: on a triangle's edge they can go far
 * past it, which a normal screen cuts off by itself and this buffer does not (single glowing dots).
 */
export function keepDistance(renderer: THREE.WebGLRenderer): void {
  const chunk = THREE.ShaderChunk as { dithering_fragment: string };
  chunk.dithering_fragment += '\ngl_FragColor.rgb = clamp( gl_FragColor.rgb, 0.0, 16.0 );\n#ifdef OPAQUE\n\tgl_FragColor.a = 1.0 / gl_FragCoord.w;\n#else\n\tgl_FragColor.a = clamp( gl_FragColor.a, 0.0, 1.0 );\n#endif';
  const gl = renderer.getContext();
  const plain = gl.blendFuncSeparate.bind(gl);
  gl.blendFuncSeparate = (src, dst, srcA, dstA) => {
    const adds = src === gl.ONE && dst === gl.ONE; // our own passes, which count in alpha too
    plain(src, dst, adds ? srcA : gl.ZERO, adds ? dstA : gl.ONE);
  };
}

/** Can this device draw into a buffer brighter than white? (Asked before the renderer is made.) */
export function canGlow(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  const can = !!(gl.getExtension('EXT_color_buffer_float') ?? gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return can;
}

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, add = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: add ? THREE.CustomBlending : THREE.NoBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
}

export class GlowPainter {
  /** Off on a device that turned out slow: the picture only gets its smooth edges here. */
  glow = true;
  private readonly scene: THREE.WebGLRenderTarget;
  private readonly beams: THREE.WebGLRenderTarget;
  private readonly levels: THREE.WebGLRenderTarget[] = [];
  private readonly pick = pass(PICK, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uFrom: { value: 1 } });
  private readonly down = pass(DOWN, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } });
  private readonly up = pass(UP, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uFrom: { value: 1 } }, true);
  private readonly final = pass(FINAL, { tMap: { value: null }, tGlow: { value: null }, tBeams: { value: null }, uGlow: { value: 1 }, uBeams: { value: 0 }, uTexelB: { value: new THREE.Vector2() }, uBlur: { value: false }, ...blurUniforms });
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly size = new THREE.Vector2();
  private readonly clear = new THREE.Color();
  private readonly black = new THREE.Color(0);
  private step = 2;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, colorSpace: THREE.SRGBColorSpace, samples: 4, resolveDepthBuffer: false });
    // Three.js then uses the same shaders as for the screen, colour grade included.
    (this.scene as { isXRRenderTarget?: boolean }).isXRRenderTarget = true;
    this.beams = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    // The glows need no alpha: half the memory where the device can draw into it. (The picture and the beams keep distances there.)
    const small = renderer.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType };
    for (let i = 0; i < LEVELS; i++) this.levels.push(new THREE.WebGLRenderTarget(4, 4, { ...small, depthBuffer: false }));
    const tri = new THREE.BufferGeometry(); // one triangle over the whole screen
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new THREE.Mesh(tri, this.final);
    this.quad.frustumCulled = false;
  }

  /** `night`: 0 by day to 1 at night (the street lamps). `blur`: smear with speed (speedBlur.ts). */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, night: number, beams: BeamPass, blur = false): void {
    const r = this.renderer;
    this.fit();
    r.setRenderTarget(this.scene);
    r.render(scene, camera);

    const auto = r.autoClear, alpha = r.getClearAlpha();
    r.getClearColor(this.clear);
    r.autoClear = false;
    r.setClearColor(this.black, 0);
    const lit = this.glow && beams.busy;
    if (lit) {
      r.setRenderTarget(this.beams);
      r.clear(true, false, false);
      beams.draw(r, camera, this.scene.texture, this.step);
    }
    const k = THREE.MathUtils.clamp(night, 0, 1);
    this.pick.uniforms.uFrom.value = GLOW_FROM.day + (GLOW_FROM.night - GLOW_FROM.day) * k;
    if (this.glow) {
      this.blit(this.pick, this.scene, this.levels[0]);
      for (let i = 1; i < LEVELS; i++) this.blit(this.down, this.levels[i - 1], this.levels[i]);
      this.up.uniforms.uFrom.value = 0.85; // each wider glow a little fainter
      for (let i = LEVELS - 1; i > 0; i--) this.blit(this.up, this.levels[i], this.levels[i - 1]);
    }
    const f = this.final.uniforms;
    f.tGlow.value = this.levels[0].texture;
    f.tBeams.value = this.beams.texture;
    f.uGlow.value = this.glow ? 0.16 + 0.1 * k : 0;
    f.uBeams.value = lit ? 1 : 0;
    f.uBlur.value = blur;
    f.uTexelB.value.set(1 / this.beams.width, 1 / this.beams.height);
    this.blit(this.final, this.scene, null);
    r.setClearColor(this.clear, alpha);
    r.autoClear = auto;
  }

  private blit(mat: THREE.ShaderMaterial, from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null): void {
    mat.uniforms.tMap.value = from.texture;
    (mat.uniforms.uTexel?.value as THREE.Vector2 | undefined)?.set(1 / from.width, 1 / from.height);
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.quad, this.flat);
  }

  /** The buffers follow the screen's size. */
  private fit(): void {
    const s = this.renderer.getDrawingBufferSize(this.size);
    if (s.x === this.scene.width && s.y === this.scene.height) return;
    this.scene.setSize(s.x, s.y);
    this.step = this.renderer.getPixelRatio() > 1.2 ? 3 : 2;
    this.beams.setSize(Math.ceil(s.x / this.step), Math.ceil(s.y / this.step));
    let w = Math.max(1, s.x >> 2), h = Math.max(1, s.y >> 2);
    for (const l of this.levels) {
      l.setSize(w, h);
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
    }
  }
}
