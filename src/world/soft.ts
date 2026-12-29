import * as THREE from 'three';

// Small soft textures made in code: a round glow and a soft-edged box, white with the shape in
// alpha. Shared by the lamp glows, the shade under vehicles and people, dust and smoke.

function make(size: number, alpha: (u: number, v: number) => number): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = ((i + 0.5) / size) * 2 - 1, v = ((j + 0.5) / size) * 2 - 1;
      const k = (j * size + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = 255;
      data[k + 3] = Math.round(255 * Math.min(1, Math.max(0, alpha(u, v))));
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const smooth = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

let round: THREE.DataTexture | undefined;
let box: THREE.DataTexture | undefined;

/** Bright in the middle, fading to nothing at the rim. */
export function softRound(): THREE.DataTexture {
  return (round ??= make(32, (u, v) => smooth(1 - Math.hypot(u, v)) ** 1.4));
}

/** Full in the middle, soft towards all four sides. */
export function softBox(): THREE.DataTexture {
  return (box ??= make(32, (u, v) => smooth((1 - Math.abs(u)) / 0.55) * smooth((1 - Math.abs(v)) / 0.35)));
}

/** A glow round each lamp: one draw call for all of them. Additive, so it only ever brightens. */
export function glowPoints(at: readonly { x: number; y: number; z: number }[], size: number, colour: number): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.computeBoundingSphere();
  const pts = new THREE.Points(g, new THREE.PointsMaterial({
    map: softRound(),
    color: colour,
    size,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  pts.visible = false;
  pts.renderOrder = 3;
  return pts;
}

/** Set how strongly a glowPoints() shines, 0 (off, not drawn) to 1. */
export function setGlow(points: THREE.Points, k: number): void {
  (points.material as THREE.PointsMaterial).opacity = k;
  points.visible = k > 0.02;
}
