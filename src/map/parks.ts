import * as THREE from 'three';
import { surface } from '../world/surfaces';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapData, Pt } from './types';
import { FlatMeshBuilder, drapePolygon } from './meshBuilder';
import { groundY } from './terrain';
import { makeRng, pointInRing } from '../util/rng';
import { roadInBox, roadNear } from './waterways';
import { keepsClear } from './realPlaces';
import { onPlot } from '../police/sites';
import { GROVE } from '../civic/campusLand';

// Green park patches plus low-poly trees, instanced per 500 m chunk. The trees are the same on
// every quality level: their trunks are solid (task N.4), so everyone must see all of them.

const PARK_Y = 0.02;
const M2_PER_TREE = 140;
const MAX_TREES_PER_PARK = 40;
const TREE_CHUNK = 500;

function area(r: Pt[]): number {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const p = r[i];
    const q = r[(i + 1) % r.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a / 2);
}

function treeGeometry(): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute('uv');
    const c = new THREE.Color(hex);
    const cols = new Float32Array(ng.attributes.position.count * 3);
    for (let i = 0; i < cols.length; i += 3) {
      cols[i] = c.r;
      cols[i + 1] = c.g;
      cols[i + 2] = c.b;
    }
    ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return ng;
  };
  // Open four-sided trunk (8 triangles); its top is hidden inside the canopy.
  const trunk = paint(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 4, 1, true).translate(0, 1.1, 0), 0x6b4a35);
  const canopy = paint(new THREE.IcosahedronGeometry(1.9, 0).translate(0, 3.5, 0), 0x55804c);
  const merged = mergeGeometries([trunk, canopy]);
  if (!merged) throw new Error('Could not build the tree model');
  return merged;
}

export interface ParkTree {
  x: number;
  z: number;
  /** size */
  s: number;
  r: number;
  tint: number;
}

const treeCache = new WeakMap<MapData, ParkTree[]>();

/** Every park tree, at random spots inside its park but never on a road. */
export function parkTrees(map: MapData): readonly ParkTree[] {
  const known = treeCache.get(map);
  if (known) return known;
  const trees: ParkTree[] = [];
  const onRoad = roadNear(map);
  map.parks.forEach((park, i) => {
    const ring = park.pts;
    if (ring.length < 3 || park.field) return;
    const rng = parkRng(i);
    rng(); // the first two colour the grass (buildParks)
    rng();
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of ring) {
      x0 = Math.min(x0, x); z0 = Math.min(z0, z);
      x1 = Math.max(x1, x); z1 = Math.max(z1, z);
    }
    const want = Math.floor(Math.min(MAX_TREES_PER_PARK, area(ring) / M2_PER_TREE));
    for (let t = 0, placed = 0; t < want * 6 && placed < want; t++) {
      const x = x0 + rng() * (x1 - x0);
      const z = z0 + rng() * (z1 - z0);
      if (!pointInRing(x, z, ring)) continue;
      const tree = { x, z, s: 0.8 + rng() * 0.6, r: rng() * Math.PI * 2, tint: rng() };
      placed++;
      if (!onRoad(x, z) && !keepsClear(map, x, z) && !map.civic?.some((s) => onPlot(s, x, z, 2.5))) trees.push(tree);
    }
  });
  treeCache.set(map, trees);
  return trees;
}

const parkRng = (i: number): (() => number) => makeRng((i * 2246822519 + 7) >>> 0);

export function buildParks(map: MapData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'parks';

  const mb = new FlatMeshBuilder();
  const onRoad = roadInBox(map);
  // At the cricket ground and in the old grove of the medical college the grass hugs the ground too.
  const plots = (map.civic ?? []).filter((s) => s.id === 'sportsGround').map((s) => ({ x: s.x - (Math.sin(s.a) * s.plot[1]) / 2, z: s.z - (Math.cos(s.a) * s.plot[1]) / 2, w: (Math.abs(Math.cos(s.a)) * s.plot[0] + Math.abs(Math.sin(s.a)) * s.plot[1]) / 2, d: (Math.abs(Math.sin(s.a)) * s.plot[0] + Math.abs(Math.cos(s.a)) * s.plot[1]) / 2 }));
  if (plots.length) plots.push(GROVE);
  const hug = (x0: number, z0: number, x1: number, z1: number): boolean => onRoad(x0, z0, x1, z1) || plots.some((p) => x1 > p.x - p.w && x0 < p.x + p.w && z1 > p.z - p.d && z0 < p.z + p.d);
  const green = new THREE.Color();

  map.parks.forEach((park, i) => {
    const ring = park.pts;
    if (ring.length < 3) return;
    const rng = parkRng(i);
    green.setHSL(0.27 + rng() * 0.06, park.field ? 0.19 : 0.32, 0.3 + rng() * 0.06);
    drapePolygon(() => mb, ring, [], (x, z) => groundY(x, z) + PARK_Y, green, 20, undefined, hug);
  });

  if (!mb.empty) {
    const mat = surface(new THREE.MeshLambertMaterial({
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }), 'ground');
    const grass = new THREE.Mesh(mb.build(), mat);
    grass.name = 'park ground';
    group.add(grass);
  }

  // One instanced mesh per 500 m chunk, so trees out of view are culled.
  const byChunk = new Map<string, ParkTree[]>();
  for (const t of parkTrees(map)) {
    const k = `${Math.floor(t.x / TREE_CHUNK)},${Math.floor(t.z / TREE_CHUNK)}`;
    let list = byChunk.get(k);
    if (!list) byChunk.set(k, (list = []));
    list.push(t);
  }
  if (byChunk.size) {
    const geo = treeGeometry();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const c = new THREE.Color();
    for (const [key, list] of byChunk) {
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((t, i) => {
        q.setFromAxisAngle(up, t.r);
        p.set(t.x, groundY(t.x, t.z), t.z);
        s.setScalar(t.s);
        mesh.setMatrixAt(i, m.compose(p, q, s));
        mesh.setColorAt(i, c.setHSL(0.25 + t.tint * 0.1, 0.25, 0.85 + t.tint * 0.3));
      });
      mesh.computeBoundingSphere();
      mesh.name = `trees ${key}`;
      group.add(mesh);
    }
  }
  return group;
}
