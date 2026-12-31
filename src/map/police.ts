import * as THREE from 'three';
import { surface } from '../world/surfaces';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { FlatMeshBuilder, drapePolygon } from './meshBuilder';
import { roadInBox } from './waterways';
import { fromPlot } from '../police/sites';
import { policeShape, type PoliceBody } from '../police/fleet';
import { beaconTex } from '../police/flash';
import { policeBoardMat } from '../vehicles/models';
import { stationsOf, type PlacedStation } from './stationPlans';

// The 8 police stations: where they are (you come out at the gate after an arrest) and how they are
// drawn (A.15b). The shapes are in src/police/stations.ts.

export interface Station {
  name: string;
  nameTe?: string;
  x: number;
  z: number;
  /** the way out (towards the road), forward = (sin, cos) */
  a: number;
}

export function policeStations(map: MapData): Station[] {
  return map.police ?? [];
}

/** The station nearest a point (null if the map has none). */
export function nearestStation(map: MapData, x: number, z: number): Station | null {
  let best: Station | null = null;
  let bd = Infinity;
  for (const s of policeStations(map)) {
    const d = Math.hypot(s.x - x, s.z - z);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

const YARD = 0xb7ab95, GLASS = 0x4a7488;

/** From the plot to the map: turned to the road, and on the ground (`level` for the building, or each point where it stands). */
function place(g: THREE.BufferGeometry, { site }: PlacedStation, level?: number): THREE.BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, c = Math.cos(site.a), s = Math.sin(site.a);
  for (let i = 0; i < p.count; i++) {
    const [x, z] = fromPlot(site, p.getX(i), p.getZ(i)), nx = n.getX(i), nz = n.getZ(i);
    p.setXYZ(i, x, p.getY(i) + (level ?? groundY(x, z)), z);
    n.setXYZ(i, nx * c + nz * s, n.getY(i), nz * c - nx * s);
  }
  // The bounds were those on the plot.
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

export class PoliceStations extends THREE.Group {
  private readonly glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: GLASS, emissive: 0xffc36b, emissiveIntensity: 0 });

  constructor(map: MapData) {
    super();
    this.name = 'police-stations';
    const { list, sheet } = stationsOf(map);
    if (!list.length) return;
    const paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall');
    const ground = surface(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'wall');
    const board = new THREE.MeshBasicMaterial({ vertexColors: true, map: sheet.texture() });
    // Lamps of a parked vehicle are off.
    const off = new THREE.MeshLambertMaterial({ map: beaconTex([110, 26, 26], [28, 52, 110]) });
    const onRoad = roadInBox(map), colour = new THREE.Color(YARD);
    for (const st of list) {
      const { site, plan, y } = st, [w, d] = site.plot;
      const both = (get: (k: PlacedStation['plan']['house']) => THREE.BufferGeometry | null): THREE.BufferGeometry | null => {
        const g = [[plan.house, y], [plan.yard, undefined]].flatMap(([k, level]) => {
          const one = get(k as PlacedStation['plan']['house']);
          return one ? [place(one, st, level as number | undefined)] : [];
        });
        if (!g.length) return null;
        const all = g.length > 1 ? mergeGeometries(g) : g[0];
        if (!all) throw new Error(`Could not put ${site.name} together`);
        return all;
      };
      for (const [g, mat] of [[both((k) => k.body()), paint], [both((k) => k.boards()), board], [both((k) => k.panes()), this.glass]] as const) if (g) this.add(new THREE.Mesh(g, mat));
      const flat = new FlatMeshBuilder(), ring: Pt[] = [fromPlot(site, -w / 2, 0), fromPlot(site, -w / 2, -d), fromPlot(site, w / 2, -d), fromPlot(site, w / 2, 0)];
      drapePolygon(() => flat, ring, [], (px, pz) => groundY(px, pz) + 0.03, colour, 6, 0.02, onRoad);
      this.add(new THREE.Mesh(flat.build(), ground));
      const park = (id: PoliceBody, [px, pz, turn]: readonly [number, number, number]): void => {
        const { body, flash } = policeShape(id), [X, Z] = fromPlot(site, px, pz);
        for (const m of [new THREE.Mesh(body, policeBoardMat()), ...(flash ? [new THREE.Mesh(flash, off)] : [])]) {
          m.position.set(X, groundY(X, Z), Z);
          m.rotation.y = site.a + turn;
          this.add(m);
        }
      };
      for (const p of plan.jeeps) park('policeJeep', p);
      for (const p of plan.bikes) park('policeBike', p);
    }
  }

  /** Day and night: lit windows, 0 to 1. */
  setGlow(windows: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
  }
}
