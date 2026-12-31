import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapData, Pt } from '../map/types';
import { FlatMeshBuilder, drapePolygon } from '../map/meshBuilder';
import { groundY } from '../map/terrain';
import { roadInBox } from '../map/waterways';
import type { Kit } from '../police/kit';
import { fromPlot } from '../police/sites';
import { surface } from '../world/surfaces';
import { civicOf, civicShapes, type PlacedCivic } from './plans';
import type { CivicGroup } from './sites';

// Draws the hospitals, government buildings, schools and colleges (src/civic/plans.ts). A building is
// put together when the camera first comes within sight of it, one a frame, and hidden when it is
// farther than the fog.

const GLASS = 0x4a7488;
/** The yard round each kind of building. */
const YARD: Record<CivicGroup, number> = { hospital: 0xb9b4aa, office: 0xb7ab95, school: 0xb99a72 };
/** Put together this much (m) before it comes out of the fog. */
const AHEAD_M = 60;
/** The yard is drawn a little towards the camera so that the ground of the city does not show through. The buildings, lawns and paths get the same, or the yard would cover the low ones from far away. */
const NEARER = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

export class CivicMeshes extends THREE.Group {
  private readonly glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: GLASS, emissive: 0xffc36b, emissiveIntensity: 0, ...NEARER });
  private readonly paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true, ...NEARER }), 'wall');
  private readonly ground = surface(new THREE.MeshLambertMaterial({ vertexColors: true, ...NEARER }), 'wall');
  private readonly items: { at: PlacedCivic; x: number; z: number; r: number; group: THREE.Group | null }[];
  private readonly onRoad: ReturnType<typeof roadInBox>;

  /** `ready`: called with each building once it is made (sun shadows). */
  constructor(map: MapData, private readonly ready: (building: THREE.Object3D) => void = () => {}) {
    super();
    this.name = 'civic';
    this.onRoad = roadInBox(map);
    this.items = civicOf(map).map((at) => {
      const [w, d] = at.site.plot, [x, z] = fromPlot(at.site, 0, -d / 2);
      return { at, x, z, r: Math.hypot(w, d) / 2, group: null };
    });
  }

  /** Once a frame, before drawing. */
  update(camera: THREE.PerspectiveCamera): void {
    let made = false;
    for (const it of this.items) {
      const d = Math.hypot(camera.position.x - it.x, camera.position.z - it.z) - it.r;
      if (!it.group && !made && d < camera.far + AHEAD_M) {
        made = true;
        this.add((it.group = this.make(it.at)));
        it.group.updateMatrixWorld(true);
        this.ready(it.group);
      }
      if (it.group) it.group.visible = d < camera.far;
    }
  }

  /** Day and night: lit windows, 0 to 1. */
  setGlow(windows: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
  }

  private make({ site }: PlacedCivic): THREE.Group {
    const group = new THREE.Group(), { plan, y, sheet } = civicShapes(site), [w, d] = site.plot;
    group.name = site.id;
    const c = Math.cos(site.a), s = Math.sin(site.a);
    const place = (g: THREE.BufferGeometry, level?: number): THREE.BufferGeometry => {
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const [x, z] = fromPlot(site, p.getX(i), p.getZ(i)), nx = n.getX(i), nz = n.getZ(i);
        p.setXYZ(i, x, p.getY(i) + (level ?? groundY(x, z)), z);
        n.setXYZ(i, nx * c + nz * s, n.getY(i), nz * c - nx * s);
      }
      g.computeBoundingBox();
      g.computeBoundingSphere();
      return g;
    };
    const both = (get: (k: Kit) => THREE.BufferGeometry | null): THREE.BufferGeometry | null => {
      const parts = [[plan.house, y], [plan.yard, undefined]] as const;
      const g = parts.flatMap(([k, level]) => { const one = get(k); return one ? [place(one, level)] : []; });
      if (!g.length) return null;
      const all = g.length > 1 ? mergeGeometries(g) : g[0];
      if (!all) throw new Error(`Could not put ${site.name} together`);
      return all;
    };
    const board = new THREE.MeshBasicMaterial({ vertexColors: true, map: sheet.texture(), ...NEARER });
    for (const [g, mat] of [[both((k) => k.body()), this.paint], [both((k) => k.boards()), board], [both((k) => k.panes()), this.glass]] as const) if (g) group.add(new THREE.Mesh(g, mat));
    const flat = new FlatMeshBuilder(), ring: Pt[] = [fromPlot(site, -w / 2, 0), fromPlot(site, -w / 2, -d), fromPlot(site, w / 2, -d), fromPlot(site, w / 2, 0)];
    drapePolygon(() => flat, ring, [], (px, pz) => groundY(px, pz) + 0.03, new THREE.Color(YARD[site.group]), 6, 0.02, this.onRoad);
    group.add(new THREE.Mesh(flat.build(), this.ground));
    return group;
  }
}
