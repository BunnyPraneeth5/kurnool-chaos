import * as THREE from 'three';
import type { RoadGraph } from '../ai/graph';
import type { WayGuide } from '../ui/wayTo';

// Arrows on the road in front of you, along the way to the place you picked (Bunny, 2026-12-31).
// They lie on the left lane and stay where they are while you drive over them.

export const ARROW_GAP_M = 9;
/** The first and the last one, metres along the way from you. */
const NEAR_M = 5;
const FAR_M = 95;
const MAX = Math.ceil((FAR_M - NEAR_M) / ARROW_GAP_M) + 1;
/** They grow from nothing over this many metres at the far end, and shrink away at the near one. */
const FADE_M = 12;
const LIFT = 0.2; // the road's surface lies up to 0.18 m above the ground it is measured from
const COLOUR = 0x38b6ff; // the line on the maps

export interface ArrowSpot {
  x: number;
  z: number;
  /** the way it points: (sin, cos) of the heading */
  ux: number;
  uz: number;
}

/** Where the arrow `s` metres from the start of what is left lies, on the lane you should be in. */
export function arrowSpot(guide: WayGuide, graph: RoadGraph, s: number): ArrowSpot {
  const a = guide.pointAt(s - 4), b = guide.pointAt(s + 4), p = guide.pointAt(s);
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
  // The road is looked up in the middle of its stretch, where no other road crosses it.
  const on = graph.nearest(p.mx, p.mz, 5);
  const road = on && graph.map.roads[graph.map.graph.edges[on.edge].road];
  const off = road ? road.width * (road.oneway ? 0.15 : 0.25) : 0;
  return { x: p.x + uz * off, z: p.z - ux * off, ux, uz }; // left of forward (ux, uz) is (uz, -ux)
}

/** Long and thick: from behind a vehicle the road is seen at a flat angle. */
function chevron(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const at = [[0, 2.1], [1.15, -0.2], [1.15, -2], [0, 0.3], [-1.15, -2], [-1.15, -0.2]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([x, z]) => [x, 0, z]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  return g;
}

export class WayArrows {
  readonly mesh: THREE.InstancedMesh;
  /** While you take a photo. */
  hidden = false;
  /** Placed once each, by their number from the end of the way. */
  private readonly placed = new Map<number, { m: THREE.Matrix4; y: number }>();
  private guide: WayGuide | null = null;
  private turn = -1;
  private readonly m = new THREE.Matrix4();
  private readonly size = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private readonly graph: RoadGraph,
    private readonly height: (x: number, z: number, near: number) => number,
  ) {
    const mat = new THREE.MeshBasicMaterial({ color: COLOUR, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.mesh = new THREE.InstancedMesh(chevron(), mat, MAX);
    this.mesh.name = 'way arrows';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Once a frame. `y`: your height, so on a flyover they lie on it and not under it. */
  update(guide: WayGuide | null, y: number): void {
    this.mesh.visible = !!guide && !this.hidden;
    if (!guide) return;
    if (guide !== this.guide || guide.turn !== this.turn) {
      this.placed.clear();
      this.guide = guide;
      this.turn = guide.turn;
    }
    const left = guide.roadLeft;
    const first = Math.floor((left - NEAR_M) / ARROW_GAP_M);
    let n = 0, near = y;
    for (const k of this.placed.keys()) if (k > first) this.placed.delete(k);
    for (let k = first; k > 0 && n < MAX; k--) {
      const s = left - k * ARROW_GAP_M;
      if (s > FAR_M) break;
      let a = this.placed.get(k);
      if (!a) this.placed.set(k, (a = this.place(arrowSpot(guide, this.graph, s), near)));
      near = a.y;
      const size = Math.min(1, (FAR_M - s) / FADE_M, (s - NEAR_M) / 3 + 0.2);
      this.mesh.setMatrixAt(n++, this.m.copy(a.m).scale(this.size.setScalar(Math.max(0.01, size))));
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Flat on the road, also on a slope. */
  private place(p: ArrowSpot, near: number): { m: THREE.Matrix4; y: number } {
    const y = this.height(p.x, p.z, near);
    const rise = this.height(p.x + p.ux, p.z + p.uz, y) - this.height(p.x - p.ux, p.z - p.uz, y);
    const f = new THREE.Vector3(p.ux, Math.max(-0.6, Math.min(0.6, rise / 2)), p.uz).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(f).normalize(), up = f.clone().cross(side);
    return { m: new THREE.Matrix4().makeBasis(side, up, f).setPosition(p.x, y + LIFT, p.z), y };
  }
}
