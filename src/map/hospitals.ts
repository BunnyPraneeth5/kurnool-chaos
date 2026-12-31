import * as THREE from 'three';
import type { MapData } from './types';
import type { CollisionWorld } from './collision';
import { groundY } from './terrain';
import { fromPlot } from '../police/sites';
import { loadTeluguFont, TELUGU_FONT } from '../util/fonts';

// Hospitals (task M.7): the map build exports ten hospitals from OSM (84 until 2027-01-01) with a spot at the road
// in front of each (since then the gate of its own building, src/civic). A player whose health runs out gets up there. Each spot has a small
// white HOSPITAL signboard (English + Telugu, a red cross); all signs share one texture and
// are two instanced meshes, so they cost two draw calls.

/** Telugu for "hospital" (Bunny check). */
export const HOSPITAL_TE = 'ఆసుపత్రి';

export interface Hospital {
  name: string;
  x: number;
  z: number;
  /** the way the sign faces (towards the road) */
  a: number;
}

export function hospitals(map: MapData): Hospital[] {
  return map.hospitals ?? [];
}

/** The hospital nearest a point (null if the map has none). */
export function nearestHospital(map: MapData, x: number, z: number): Hospital | null {
  let best: Hospital | null = null;
  let bd = Infinity;
  for (const h of hospitals(map)) {
    const d = Math.hypot(h.x - x, h.z - z);
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return best;
}

// Comeback spots (task P.2). The map's spot is the road nearest each hospital, which at the
// General Hospital is a lane inside the campus, boxed in by buildings. So the spot you get up
// at is picked again here: a point on a public road (no service lanes, no flyovers or
// bridges) joined to the city's road network, clear of buildings and walls. Smaller roads
// count as MINOR_EXTRA_M further away, so a main road just outside the gate beats a lane
// inside the grounds. The map has no hospital outlines or gates, so this is the best guess.

const MAX_M = 250;
const MINOR = /^(residential|living_street|unclassified|road)$/;
const MINOR_EXTRA_M = 50;
const DEAD_END_EXTRA_M = 40;
const CLEAR_R = 1.2;

export interface ComebackSpot extends Hospital {
  /** the road the spot is on (index into map.roads) */
  road: number;
}

const spotCache = new WeakMap<MapData, ComebackSpot[]>();

/** Graph nodes in the biggest joined-up part of the road network. */
function mainNodes(map: MapData): Uint8Array {
  const { nodes, edges } = map.graph;
  const adj: number[][] = nodes.map(() => []);
  for (const e of edges) {
    if (map.roads[e.road].id === -1) continue;
    adj[e.a].push(e.b);
    adj[e.b].push(e.a);
  }
  const comp = new Int32Array(nodes.length).fill(-1);
  const sizes: number[] = [];
  for (let s = 0; s < nodes.length; s++) {
    if (comp[s] >= 0 || !adj[s].length) continue;
    const id = sizes.length;
    let n = 0;
    const stack = [s];
    comp[s] = id;
    while (stack.length) {
      const v = stack.pop()!;
      n++;
      for (const w of adj[v]) if (comp[w] < 0) (comp[w] = id), stack.push(w);
    }
    sizes.push(n);
  }
  const big = sizes.indexOf(Math.max(...sizes));
  const out = new Uint8Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) out[i] = comp[i] === big ? 1 : 0;
  return out;
}

/** Every hospital's comeback spot, in the same order as hospitals(map). Worked out once. */
export function comebackSpots(map: MapData, world: CollisionWorld): ComebackSpot[] {
  const hit = spotCache.get(map);
  if (hit) return hit;
  const main = mainNodes(map);
  const degree = new Uint16Array(map.graph.nodes.length);
  for (const e of map.graph.edges) degree[e.a]++, degree[e.b]++;
  const usable = map.graph.edges.filter((e) => {
    const r = map.roads[e.road];
    return r.id !== -1 && !r.bridge && !r.lift && r.kind !== 'service' && main[e.a] && main[e.b];
  });
  const out = hospitals(map).map((h): ComebackSpot => {
    const tries: { cost: number; x: number; z: number; ux: number; uz: number; hw: number; road: number }[] = [];
    for (const e of usable) {
      const r = map.roads[e.road];
      const extra = (MINOR.test(r.kind) ? MINOR_EXTRA_M : 0) + (degree[e.a] === 1 || degree[e.b] === 1 ? DEAD_END_EXTRA_M : 0);
      for (let k = e.i0; k < e.i1; k++) {
        const [ax, az] = r.pts[k];
        const dx = r.pts[k + 1][0] - ax, dz = r.pts[k + 1][1] - az;
        const l = Math.hypot(dx, dz);
        if (l < 1e-6) continue;
        const t = Math.max(0, Math.min(1, ((h.x - ax) * dx + (h.z - az) * dz) / (l * l)));
        const x = ax + dx * t, z = az + dz * t;
        const d = Math.hypot(h.x - x, h.z - z);
        if (d > MAX_M) continue;
        tries.push({ cost: d + extra, x, z, ux: dx / l, uz: dz / l, hw: r.width / 2, road: e.road });
      }
    }
    tries.sort((p, q) => p.cost - q.cost);
    for (const c of tries.slice(0, 40)) {
      // Left of forward (ux, uz) is (uz, -ux); stand on the hospital's side, near the verge.
      const side = (h.x - c.x) * c.uz - (h.z - c.z) * c.ux >= 0 ? 1 : -1;
      const off = Math.max(0, c.hw - 1.5) * side;
      for (const along of [0, 6, -6, 12, -12]) {
        const x = c.x + c.ux * along + c.uz * off;
        const z = c.z + c.uz * along - c.ux * off;
        if (world.collide(x, z, CLEAR_R).hit) continue;
        // Face the road (away from the hospital); along the road if right on it.
        const a = Math.hypot(x - h.x, z - h.z) > 1 ? Math.atan2(x - h.x, z - h.z) : Math.atan2(c.ux, c.uz);
        return { name: h.name, x, z, a, road: c.road };
      }
    }
    // Nothing clear within 250 m: the map's own spot (a test checks this never happens).
    return { ...h, road: -1 };
  });
  spotCache.set(map, out);
  return out;
}

/** The comeback spot nearest a point (null if the map has no hospitals). */
export function nearestComeback(map: MapData, world: CollisionWorld, x: number, z: number): ComebackSpot | null {
  let best: ComebackSpot | null = null;
  let bd = Infinity;
  for (const h of comebackSpots(map, world)) {
    const d = Math.hypot(h.x - x, h.z - z);
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return best;
}

function drawBoard(c: HTMLCanvasElement): void {
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas not available for the hospital signs');
  g.fillStyle = '#f6f3ec';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#c8302c';
  g.lineWidth = 8;
  g.strokeRect(8, 8, c.width - 16, c.height - 16);
  // Red cross on the left.
  g.fillStyle = '#d6342e';
  g.fillRect(44, 58, 84, 28);
  g.fillRect(72, 30, 28, 84);
  g.fillStyle = '#c8302c';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 48px system-ui, sans-serif';
  g.fillText('HOSPITAL', 300, 52);
  g.font = `bold 40px "${TELUGU_FONT}", "Nirmala UI", sans-serif`;
  g.fillText(HOSPITAL_TE, 300, 108);
}

export function buildHospitals(map: MapData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hospitals';
  // At the corner of the hospital's plot: its middle is the gate.
  const list = hospitals(map).map((h) => {
    const s = map.civic?.find((c) => c.name === h.name);
    if (!s) return h;
    const [x, z] = fromPlot(s, s.plot[0] / 2 - 1.2, 0.8);
    return { ...h, x, z };
  });
  if (!list.length) return group;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  drawBoard(c);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  void loadTeluguFont().then((ok) => {
    if (!ok) return;
    drawBoard(c);
    tex.needsUpdate = true;
  });
  const face = new THREE.MeshBasicMaterial({ map: tex });
  const back = new THREE.MeshLambertMaterial({ color: 0xf6f3ec });
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.8, 0.1), [back, back, back, back, face, face], list.length);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), new THREE.MeshLambertMaterial({ color: 0x5b5b66 }), list.length * 2);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  list.forEach((h, i) => {
    const y = groundY(h.x, h.z);
    q.setFromAxisAngle(up, h.a);
    panels.setMatrixAt(i, m.compose(p.set(h.x, y + 2.5, h.z), q, one));
    for (const [k, side] of [[0, -1.2], [1, 1.2]] as const) {
      p.set(h.x + Math.cos(h.a) * side, y + 1.3, h.z - Math.sin(h.a) * side);
      posts.setMatrixAt(i * 2 + k, m.compose(p, q, one));
    }
  });
  group.add(panels, posts);
  return group;
}
