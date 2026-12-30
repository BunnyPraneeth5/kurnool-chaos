import * as THREE from 'three';

// Colour grade (2026-12-29): a little more colour and contrast, done in the last step of every
// material's own shader, so it needs no extra pass over the screen (that would be slow on phones).
// The sky and the fog are left as daytime.ts sets them, or the horizon would show a seam.

/** Contrast curve: darks a touch deeper, brights a touch brighter (about 0.4 stays as it was). */
export function curve(x: number): number {
  return (x * (x * 1.6 + 0.84)) / (x * 1.35 + 0.95);
}
export const SATURATION = 1.14;

const GRADE = /* glsl */ `vec3 CustomToneMapping( vec3 color ) {
	float grey = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	vec3 c = max( mix( vec3( grey ), color, ${SATURATION.toFixed(2)} ), 0.0 );
	return c * ( c * 1.6 + 0.84 ) / ( c * 1.35 + 0.95 ); // may be brighter than white: glow.ts
}`;

/** Switch the grade on. Call before the first picture. */
export function useGrade(renderer: THREE.WebGLRenderer): void {
  const chunk = THREE.ShaderChunk as { tonemapping_pars_fragment: string };
  const plain = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
  if (!chunk.tonemapping_pars_fragment.includes(plain)) throw new Error('Colour grade: three.js changed its tone mapping hook');
  chunk.tonemapping_pars_fragment = chunk.tonemapping_pars_fragment.replace(plain, GRADE);
  renderer.toneMapping = THREE.CustomToneMapping;
}
