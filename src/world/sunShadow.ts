import * as THREE from 'three';

// Real shadows from the sun and the moon (Bunny, 2026-12-31), high graphics only: one shadow
// picture round the place you look at. Far away it fades out; the drawn soft shade (shade.ts)
// stays under everything, also here, as the darkness right where things touch the ground.

/** Half the width of the ground it covers, and how far ahead of the camera its middle lies (m). */
const HALF = 80, AHEAD = 48;
const SIZE = 2048;
const TEXEL = (HALF * 2) / SIZE;
/** How far up the light stands from the middle (m): taller than any building near. */
const AWAY = 260;
/** Things that only lie flat: drawing them into the shadow picture is wasted work. */
const FLAT = /^((ground|roads|water|river banks|aqueduct water|kerbs)( -?\d.*|$)|ground skirt|park ground|place ground|palace (yard|water)|villa ground)/;

/** How dark the shadows are, by how high the light stands (0 horizon .. 1 overhead). Nothing at the horizon: there the sun gives way to the moon. */
export function shadowStrength(height: number, isSun: boolean): number {
  return THREE.MathUtils.smoothstep(height, 0.13, 0.3) * (isSun ? 0.92 : 0.7);
}

export class SunShadow {
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly fwd = new THREE.Vector3();
  private readonly dir = new THREE.Vector3(0, 1, 0);

  constructor(private readonly renderer: THREE.WebGLRenderer, scene: THREE.Scene, private readonly sun: THREE.DirectionalLight) {
    // Shadows end softly instead of at a hard line.
    const chunk = THREE.ShaderChunk as { shadowmap_pars_fragment: string };
    const end = 'return mix( 1.0, shadow, shadowIntensity );';
    if (!chunk.shadowmap_pars_fragment.includes(end)) throw new Error('Sun shadows: three.js changed its shadow shader');
    // Three soft looks at the shadow picture for each point instead of five.
    const five = /texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 2, 5, phi \) \* radius, shadowCoord\.z \) \) \+[\s\S]*?\) \* 0\.2;/;
    if (!five.test(chunk.shadowmap_pars_fragment)) throw new Error('Sun shadows: three.js changed its shadow shader');
    chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace(five, 'texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) )\n\t\t\t\t) / 3.0;').replace(end, 'vec2 rim = abs( shadowCoord.xy - 0.5 ) * 2.0;\n\t\t\treturn mix( 1.0, shadow, shadowIntensity * ( 1.0 - smoothstep( 0.75, 1.0, max( rim.x, rim.y ) ) ) );');
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const s = sun.shadow;
    s.mapSize.set(SIZE, SIZE);
    Object.assign(s.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: AWAY * 2 });
    s.camera.updateProjectionMatrix();
    s.bias = -0.0004;
    s.normalBias = 0.12;
    s.radius = 1.6;
    sun.castShadow = true;
    scene.add(sun.target);
  }

  get on(): boolean {
    return this.sun.castShadow;
  }

  /** Off for good on a device that turned out slow. */
  off(): void {
    this.sun.castShadow = false;
    this.renderer.shadowMap.enabled = false;
  }

  /** The light's direction (a unit vector towards it) and height, when the time of day moves. */
  setSun(dir: readonly [number, number, number], height: number, isSun: boolean): void {
    this.dir.set(dir[0], dir[1], dir[2]);
    this.sun.shadow.intensity = shadowStrength(height, isSun);
    this.right.set(dir[2], 0, -dir[0]).normalize();
    this.up.crossVectors(this.dir, this.right);
  }

  /** Before every picture: put the shadow picture where the camera looks, in whole steps of its own points so edges do not crawl. */
  update(camera: THREE.Camera, groundHeight: number): void {
    const f = this.fwd.set(0, 0, -1).applyQuaternion(camera.quaternion).setY(0);
    if (f.lengthSq() > 1e-6) f.normalize();
    const at = this.at.copy(camera.position).addScaledVector(f, AHEAD).setY(groundHeight);
    const r = at.dot(this.right), u = at.dot(this.up);
    at.addScaledVector(this.right, Math.round(r / TEXEL) * TEXEL - r).addScaledVector(this.up, Math.round(u / TEXEL) * TEXEL - u);
    this.sun.target.position.copy(at);
    this.sun.position.copy(at).addScaledVector(this.dir, AWAY);
    this.sun.target.updateMatrixWorld();
    this.sun.updateMatrixWorld();
  }

  /** Which pieces of the city throw shadows and which have them fall on them. Glows, glass and paint on the ground do neither. */
  static city(root: THREE.Object3D): void {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.Material[];
      if (!mats.some((m) => m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshPhongMaterial)) return;
      o.receiveShadow = true;
      o.castShadow = !FLAT.test(o.name) && !mats.some((m) => m.transparent);
    });
  }
}
