import * as THREE from 'three';
import { civicShells } from '../civic/plans';
import { stationShells } from './stationPlans';
import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { decode, poleSpots } from './props';
import { parkTrees } from './parks';
import { boardPosts, cityBoards, isReplaced } from './cityBoards';

// Soft shade on the ground round everything that stands still (2026-12-29): a dark edge that
// fades out from each building, and a soft round patch under each tree, pole and billboard. Not
// real shadows: the patches are plain see-through triangles made once, one mesh per map chunk, so
// phones can draw them too. A corner is 8 bytes (three positions and how dark it is, as 16-bit
// whole numbers), because the city has about 340,000 walls.

const CHUNK = 500;
/** Above the ground: over every road layer (roads.ts goes up to 0.16). */
const LIFT = 0.2;
/** Chunk positions run from -SPAN to +SPAN metres round the chunk's middle. */
const SPAN = 420;
const Q = 32767;
/** How dark right against a wall, 0..1 (times the material's opacity). */
const WALL_DARK = 0.95;
const TREE_R = 3.1;

class ShadeBuilder {
  private readonly data: number[] = [];
  private readonly idx: number[] = [];

  constructor(private readonly cx: number, private readonly cy: number, private readonly cz: number) {}

  vertex(x: number, z: number, dark: number, lift = LIFT): number {
    const q = (v: number): number => Math.max(-Q, Math.min(Q, Math.round((v / SPAN) * Q)));
    this.data.push(q(x - this.cx), q(groundY(x, z) + lift - this.cy), q(z - this.cz), Math.round(dark * Q));
    return this.data.length / 4 - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  mesh(mat: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    const ib = new THREE.InterleavedBuffer(new Int16Array(this.data), 4);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0, true));
    g.setAttribute('dark', new THREE.InterleavedBufferAttribute(ib, 1, 3, true));
    g.setIndex(this.data.length / 4 > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.position.set(this.cx, this.cy, this.cz);
    m.scale.setScalar(SPAN);
    m.renderOrder = 1; // before the light pools and headlights
    return m;
  }
}

function ringArea(r: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

/** The ring pushed outwards by `d` metres (corners at most twice that, so sharp ones stay short). */
export function grow(ring: readonly Pt[], d: number): Pt[] {
  const n = ring.length;
  const s = ringArea(ring) >= 0 ? 1 : -1;
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n];
    const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    // Outward normals of the two walls that meet here.
    const n1: Pt = [(s * (p[1] - a[1])) / l1, (-s * (p[0] - a[0])) / l1];
    const n2: Pt = [(s * (b[1] - p[1])) / l2, (-s * (b[0] - p[0])) / l2];
    const mx = n1[0] + n2[0], mz = n1[1] + n2[1];
    const m2 = mx * mx + mz * mz;
    // Miter: the point that is d away from both walls.
    const k = m2 < 1e-6 ? 0 : Math.min((2 * d) / m2, (2 * d) / Math.sqrt(m2));
    return m2 < 1e-6 ? [p[0] + n1[0] * d, p[1] + n1[1] * d] : [p[0] + mx * k, p[1] + mz * k];
  });
}

/** How far a building's shade reaches: taller ones a little further. */
export function reach(height: number): number {
  return Math.min(3.4, 1.1 + height * 0.13);
}

const NIGHT_SHARE = 0.55;

export class ShadeMeshes extends THREE.Group {
  private readonly mat: THREE.MeshBasicMaterial;

  constructor(map: MapData) {
    super();
    this.name = 'soft shade';
    this.mat = new THREE.MeshBasicMaterial({
      color: 0x1a1220,
      transparent: true,
      opacity: OPACITY,
      side: THREE.DoubleSide, // building outlines run both ways round
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float dark;\nvarying float vDark;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDark = dark;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vDark;')
        // Squared, so it is soft at the outer edge.
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vDark * vDark;');
    };
    this.mat.customProgramCacheKey = () => 'soft shade';

    const chunks = new Map<string, ShadeBuilder>();
    const at = (x: number, z: number): ShadeBuilder => {
      const i = Math.floor(x / CHUNK), j = Math.floor(z / CHUNK);
      const k = `${i},${j}`;
      let b = chunks.get(k);
      if (!b) {
        const cx = (i + 0.5) * CHUNK, cz = (j + 0.5) * CHUNK;
        chunks.set(k, (b = new ShadeBuilder(cx, groundY(cx, cz), cz)));
      }
      return b;
    };

    for (const b of [...map.buildings, ...stationShells(map), ...civicShells(map)]) {
      const n = b.pts.length;
      if (n < 3) continue;
      const mb = at(b.pts[0][0], b.pts[0][1]);
      const outer = grow(b.pts, reach(b.h));
      const first = mb.vertex(b.pts[0][0], b.pts[0][1], WALL_DARK);
      mb.vertex(outer[0][0], outer[0][1], 0);
      for (let i = 1; i < n; i++) {
        mb.vertex(b.pts[i][0], b.pts[i][1], WALL_DARK);
        mb.vertex(outer[i][0], outer[i][1], 0);
      }
      for (let i = 0; i < n; i++) {
        const p = first + i * 2, q = first + ((i + 1) % n) * 2;
        mb.tri(p, p + 1, q);
        mb.tri(q, p + 1, q + 1);
      }
    }

    /** A round patch: dark in the middle, nothing at the rim. */
    const patch = (x: number, z: number, r: number, dark: number, sides = 8): void => {
      const mb = at(x, z);
      const hub = mb.vertex(x, z, dark);
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        mb.vertex(x + Math.sin(a) * r, z + Math.cos(a) * r, 0);
      }
      for (let i = 0; i < sides; i++) mb.tri(hub, hub + 1 + i, hub + 1 + ((i + 1) % sides));
    };
    for (const [x, z] of decode(map.props.trees, 2)) patch(x / 10, z / 10, TREE_R, 1);
    for (const t of parkTrees(map)) patch(t.x, t.z, TREE_R * t.s, 1);
    for (const [x, z] of poleSpots(map)) patch(x, z, 0.8, 0.9, 6);
    for (const b of cityBoards(map)) for (const [x, z] of boardPosts(b)) patch(x, z, 1, 0.9, 6);
    for (const [xd, zd, deg] of decode(map.props.hoardings, 3)) {
      if (isReplaced(map, xd / 10, zd / 10)) continue;
      const a = (deg * Math.PI) / 180;
      for (const t of [-2.2, 2.2]) patch(xd / 10 + Math.cos(a) * t, zd / 10 - Math.sin(a) * t, 1, 0.9, 6);
    }

    for (const [key, b] of chunks) {
      const m = b.mesh(this.mat);
      m.name = `shade ${key}`;
      this.add(m);
    }
  }

  /** Night needs less: everything is dark already. `lamps` is 0 by day, 1 at night. */
  setNight(lamps: number): void {
    this.mat.opacity = OPACITY * (1 - (1 - NIGHT_SHARE) * lamps);
  }
}

const OPACITY = 0.6;
