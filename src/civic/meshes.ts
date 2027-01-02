import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapData, Pt } from '../map/types';
import { FlatMeshBuilder, drapePolygon } from '../map/meshBuilder';
import { groundY } from '../map/terrain';
import { roadInBox } from '../map/waterways';
import type { Kit } from '../police/kit';
import { fromPlot, toPlot } from '../police/sites';
import { surface } from '../world/surfaces';
import { policeFine } from '../police/fleet';
import { personMaterial, standing } from '../people/figure';
import { farShape, together } from './far';
import { civicOf, civicShapes, type PlacedCivic } from './plans';
import { fade, Wear, wearMaterial } from './wear';
import type { CivicGroup } from './sites';

// Draws the hospitals, government buildings, schools and colleges (src/civic/plans.ts). A building is
// put together when the camera first comes within sight of it, one a frame, and hidden when it is
// farther than the fog. From afar it is a light shape (civic/far.ts); the full one shows only when
// you are near, and its stains, cracks and still people only when you are nearer still.

const GLASS = 0x4a7488;
/** The yard round each kind of building. */
const YARD: Record<CivicGroup, number> = { hospital: 0xb9b4aa, office: 0xb7ab95, school: 0xb99a72, campus: 0xb7a88c };
/** Put together this much (m) before it comes out of the fog. */
const AHEAD_M = 60;
/** The full building shows within this much (m) of its plot, on high and low graphics; going away it stays a little longer, so it never flickers. */
const FULL_M = { high: 130, low: 85 }, STAYS_M = 10;
/** The wear and the people within this much. */
const CLOSE_M = { high: 65, low: 40 };
/** Old boards are not bright white any more. */
const OLD_BOARD = 0xe6dfd2;
/** The yard is drawn a little towards the camera so that the ground of the city does not show through. The buildings, lawns and paths get the same, or the yard would cover the low ones from far away. */
const NEARER = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

/** One building: always drawn in sight (the yard), from afar, near, and very near. */
interface Shown { group: THREE.Group; far: THREE.Group; full: THREE.Group; close: THREE.Group }

export class CivicMeshes extends THREE.Group {
  private readonly glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: GLASS, emissive: 0xffc36b, emissiveIntensity: 0, ...NEARER });
  private readonly paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true, ...NEARER }), 'wall');
  private readonly ground = surface(new THREE.MeshLambertMaterial({ vertexColors: true, ...NEARER }), 'wall');
  private readonly items: { at: PlacedCivic; x: number; z: number; r: number; shown: Shown | null }[];
  private readonly onRoad: ReturnType<typeof roadInBox>;

  /** `ready`: called with each building once it is made (sun shadows). */
  constructor(map: MapData, private readonly ready: (building: THREE.Object3D) => void = () => {}) {
    super();
    this.name = 'civic';
    this.onRoad = roadInBox(map);
    this.items = civicOf(map).map((at) => {
      const [w, d] = at.site.plot, [x, z] = fromPlot(at.site, 0, -d / 2);
      return { at, x, z, r: Math.hypot(w, d) / 2, shown: null };
    });
  }

  /** Once a frame, before drawing. */
  update(camera: THREE.PerspectiveCamera): void {
    let made = false;
    const full = policeFine() ? FULL_M.high : FULL_M.low, close = policeFine() ? CLOSE_M.high : CLOSE_M.low, { x: cx, z: cz } = camera.position;
    for (const it of this.items) {
      const d = Math.hypot(cx - it.x, cz - it.z) - it.r;
      if (!it.shown && !made && d < camera.far + AHEAD_M) {
        made = true;
        this.add((it.shown = this.make(it.at)).group);
        it.shown.group.updateMatrixWorld(true);
        this.ready(it.shown.group);
      }
      const q = it.shown;
      if (!q) continue;
      q.group.visible = d < camera.far;
      if (!q.group.visible) continue;
      // How far you are from the plot itself (0 on it).
      const [px, pz] = toPlot(it.at.site, cx, cz), [w, l] = it.at.site.plot, away = Math.hypot(Math.max(0, Math.abs(px) - w / 2), Math.max(0, pz, -pz - l));
      q.full.visible = away < full + (q.full.visible ? STAYS_M : 0);
      q.far.visible = !q.full.visible;
      q.close.visible = away < close;
    }
  }

  /** Day and night: lit windows, 0 to 1. */
  setGlow(windows: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
  }

  private make({ site }: PlacedCivic): Shown {
    const group = new THREE.Group(), far = new THREE.Group(), full = new THREE.Group(), close = new THREE.Group(), { plan, y, sheet } = civicShapes(site), [w, d] = site.plot;
    group.name = site.id;
    group.add(far, full, close);
    const rough = farShape(plan), old = <G extends THREE.BufferGeometry | null>(g: G): G => { if (g && plan.dust) fade(g, plan.dust, 0.95); return g; };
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
      const g = parts.flatMap(([k, level]) => { const one = get(k as Kit); return one ? [place(one, level)] : []; });
      if (!g.length) return null;
      const all = g.length > 1 ? mergeGeometries(g) : g[0];
      if (!all) throw new Error(`Could not put ${site.name} together`);
      return all;
    };
    const board = new THREE.MeshBasicMaterial({ vertexColors: true, map: sheet.texture(), color: plan.dust ? OLD_BOARD : 0xffffff, ...NEARER });
    for (const [g, mat] of [[old(both((k) => k.body())), this.paint], [both((k) => k.boards()), board], [both((k) => k.panes()), this.glass]] as const) if (g) full.add(new THREE.Mesh(g, mat));
    for (const [g, mat] of [[old(together([place(rough.house, y), rough.yard && place(rough.yard)])), this.paint], [rough.panes && place(rough.panes, y), this.glass]] as const) if (g) far.add(new THREE.Mesh(g, mat));
    // Stains and cracks: on the walls, and on what follows the ground.
    for (const yard of [false, true]) {
      const wear = new Wear();
      for (const m of plan.marks) if (!!m.yard === yard) wear.put(m.kind, m.x, m.y, m.z, m.w, m.h, m);
      const g = wear.shape();
      if (!g) continue;
      const mesh = new THREE.Mesh(place(g, yard ? undefined : y), wearMaterial());
      mesh.renderOrder = 2;
      close.add(mesh);
    }
    if (plan.people.length) {
      const all = mergeGeometries(plan.people.map(({ look, x, z, turn }) => {
        const [X, Z] = fromPlot(site, x, z);
        return standing(look).rotateY(site.a + turn).translate(X, groundY(X, Z) + 0.1, Z);
      }));
      if (!all) throw new Error(`Could not put the people of ${site.name} together`);
      close.add(new THREE.Mesh(all, personMaterial));
    }
    const flat = new FlatMeshBuilder(), ring: Pt[] = [fromPlot(site, -w / 2, 0), fromPlot(site, -w / 2, -d), fromPlot(site, w / 2, -d), fromPlot(site, w / 2, 0)];
    drapePolygon(() => flat, ring, [], (px, pz) => groundY(px, pz) + 0.03, new THREE.Color(YARD[site.group]), 6, 0.02, this.onRoad);
    group.add(new THREE.Mesh(flat.build(), this.ground));
    return { group, far, full, close };
  }
}
