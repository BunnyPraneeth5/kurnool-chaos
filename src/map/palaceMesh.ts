import * as THREE from 'three';
import type { MapData, Pt } from './types';
import { FlatMeshBuilder, SolidMeshBuilder } from './meshBuilder';
import type { QualitySettings } from '../world/quality';
import { lampBoost } from '../world/hdr';
import { glowPoints, setGlow } from '../world/soft';
import type { Mat, Part } from './villaKit';
import { bake, shape } from './villasMesh';
import { BACK_GATE, DRIVE_END, GATE_HALF, HALF_A, HALF_B, LAMP_POSTS, PALACE_NAME, palaceAt, palaceDecks, palacePlan, yardY } from './palace';

// Draws the boss's palace (plan in palace.ts, furniture in palaceFurniture.ts): one mesh each for
// the outside, the inside (only drawn when you are near), windows, lamps, water, the yard's
// paving and the name over the gate, plus the lamp glow at night: at most nine draw calls.

const YARD = 0xa9845a, YARD_B = 0x9a774f, LAWN = 0x5f9a48, LAWN_B = 0x6aa650, ROAD = 0x8a7a68, EDGE = 0xe9d6ad;
/** The inside is only drawn this near to the middle of the palace (m). */
const INSIDE_M = 110;
const POOL_OPACITY = 0.5;
const LAMP_DAY = new THREE.Color(0.86, 0.86, 0.84), LAMP_NIGHT = new THREE.Color(1, 1, 1);
/** The light in the rooms by day and with the lamps on: warm, and much brighter than the night outside. */
const ROOM_DAY = new THREE.Color(1.05, 1.02, 0.96), ROOM_NIGHT = new THREE.Color(7.4, 4.5, 2.1);

export class PalaceMeshes extends THREE.Group {
  private readonly glass = new THREE.MeshLambertMaterial({ color: 0x3a6074, emissive: 0xffc36b, emissiveIntensity: 0 });
  private readonly lamp = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly water = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1f9ec0, emissiveIntensity: 0 });
  private readonly rooms = new THREE.MeshLambertMaterial({ vertexColors: true });
  private readonly pool = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  private inside: THREE.Mesh | null = null;
  private pools: THREE.Mesh | null = null;
  private halos: THREE.Points | null = null;
  private readonly middle: Pt = [0, 0];

  /** Day and night: lit windows, rooms and lamps, 0 to 1. */
  setGlow(windows: number, lamps: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
    this.water.emissiveIntensity = lamps * 0.75;
    this.lamp.color.copy(LAMP_DAY).lerp(LAMP_NIGHT, lamps).multiplyScalar(1 + (lampBoost(4) - 1) * lamps);
    this.rooms.color.copy(ROOM_DAY).lerp(ROOM_NIGHT, lamps);
    this.pool.opacity = POOL_OPACITY * lamps;
    if (this.pools) this.pools.visible = lamps > 0.02;
    if (this.halos) setGlow(this.halos, lamps * 0.7);
  }

  /** Once a frame: the rooms are left out when the camera is far away. */
  update(camera: THREE.Camera): void {
    if (this.inside) this.inside.visible = Math.hypot(camera.position.x - this.middle[0], camera.position.z - this.middle[1]) < INSIDE_M;
  }

  constructor(map: MapData, quality: QualitySettings) {
    super();
    this.name = 'palace';
    if (!map.palace) return;
    const low = quality.level === 'low';
    this.middle = [map.palace.x, map.palace.z];
    const { outer, inner, plates } = palacePlan(map);
    const lit: Record<Exclude<Mat, 'solid'>, SolidMeshBuilder> = { glass: new SolidMeshBuilder(), lamp: new SolidMeshBuilder(), water: new SolidMeshBuilder() };
    const walls = new SolidMeshBuilder(), rooms = new SolidMeshBuilder();
    const heading = new THREE.Matrix4().makeRotationY(map.palace.heading), place = new THREE.Matrix4(), turn = new THREE.Matrix4();
    const colour = new THREE.Color();
    const put = (q: Part, painted: SolidMeshBuilder): void => {
      if (q.fine && low) return;
      const [x, z] = palaceAt(map, q.u, q.v);
      const out = q.out && new THREE.Vector3(q.out[0], 0, q.out[1]).transformDirection(heading);
      const show = out && ((m: THREE.Vector3): boolean => m.dot(out) > (low ? 0.9 : -0.9));
      place.multiplyMatrices(heading, turn.makeRotationY(q.rot)).setPosition(x, q.y0, z);
      bake(q.mat === 'solid' ? painted : lit[q.mat], shape(q, low), place, colour.setHex(q.c), show || undefined);
    };
    for (const q of outer) put(q, walls);
    for (const q of inner) put(q, rooms);

    const add = (mb: SolidMeshBuilder | FlatMeshBuilder, mat: THREE.Material, name: string): THREE.Mesh => {
      const m = new THREE.Mesh(mb.build(), mat);
      m.name = name;
      this.add(m);
      return m;
    };
    add(walls, new THREE.MeshLambertMaterial({ vertexColors: true }), 'palace walls');
    this.inside = add(rooms, this.rooms, 'palace rooms');
    add(lit.glass, this.glass, 'palace windows');
    add(lit.lamp, this.lamp, 'palace lamps');
    add(lit.water, this.water, 'palace water');
    add(this.paving(map), new THREE.MeshLambertMaterial({ vertexColors: true }), 'palace yard');
    for (const q of plates) this.board(map, q.u, q.v, q.y, q.w, q.h);

    const y = yardY(map), posts = LAMP_POSTS.flatMap(([a, b]): Pt[] => [[a, b], [-a, b]]);
    this.pools = this.lightPools(map, posts, y);
    this.halos = glowPoints(posts.map((p) => {
      const [x, z] = palaceAt(map, ...p);
      return { x, y: y + 3.9, z };
    }), 3, 0xffc46a);
    this.halos.name = 'palace lamp glow';
    this.add(this.halos);
  }

  /** The yard, its lawns and drive, and the two sloping ways down, each just above the one below. */
  private paving(map: MapData): FlatMeshBuilder {
    const mb = new FlatMeshBuilder(), c = new THREE.Color(), y = yardY(map);
    const quad = (col: number, a0: number, a1: number, b0: number, b1: number, y0: number, y1 = y0): void => {
      c.setHex(col);
      const v = [[a0, b0, y0], [a1, b0, y0], [a1, b1, y1], [a0, b1, y1]].map(([a, b, h]) => {
        const [x, z] = palaceAt(map, a, b);
        return mb.vertex(x, h, z, c);
      });
      mb.tri(v[0], v[1], v[2]);
      mb.tri(v[0], v[2], v[3]);
    };
    const flat = (col: number, a0: number, a1: number, b0: number, b1: number, layer: number): void => quad(col, a0, a1, b0, b1, y - 0.02 + layer * 0.015);
    flat(YARD, -HALF_A, HALF_A, -HALF_B, HALF_B, 0);
    for (let a = -HALF_A + 2; a < HALF_A; a += 4) flat(YARD_B, a, a + 2, 9, HALF_B, 1);
    flat(EDGE, -4.3, 4.3, 11.4, HALF_B, 2);
    flat(ROAD, -4, 4, 11.4, HALF_B, 3);
    for (const s of [-1, 1]) {
      const side = (col: number, a0: number, a1: number, b0: number, b1: number, layer: number): void => flat(col, Math.min(s * a0, s * a1), Math.max(s * a0, s * a1), b0, b1, layer);
      side(LAWN, 16.6, HALF_A, -HALF_B, 7.5, 2);
      for (let b = -20; b < 7; b += 4) side(LAWN_B, 16.6, HALF_A, b, b + 2, 3);
      side(LAWN, 9.5, 21.5, 15.6, 20.5, 2);
    }
    flat(ROAD, -HALF_A, -17, BACK_GATE.b - 1.2, BACK_GATE.b + 1.2, 4);
    flat(ROAD, -17, -3.6, B_BACK - 1, B_BACK + 1, 4);
    flat(ROAD, -18.2, -16, BACK_GATE.b - 1.2 - 5, BACK_GATE.b + 1.2, 5);
    // The ways down.
    const [, drive, path] = palaceDecks(map);
    quad(ROAD, -GATE_HALF, GATE_HALF, HALF_B, DRIVE_END, drive.ya, drive.yb);
    c.setHex(ROAD);
    const { b, half, end } = BACK_GATE;
    const v = ([[-HALF_A, b - half, path.ya], [-HALF_A, b + half, path.ya], [-end, b + half, path.yb], [-end, b - half, path.yb]] as const).map(([a, bb, h]) => {
      const [x, z] = palaceAt(map, a, bb);
      return mb.vertex(x, h, z, c);
    });
    mb.tri(v[0], v[1], v[2]);
    mb.tri(v[0], v[2], v[3]);
    return mb;
  }

  /** The palace's name over the gate. */
  private board(map: MapData, a: number, b: number, y: number, w: number, h: number): void {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 80;
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the palace sign');
    g.fillStyle = '#5a1f1c';
    g.fillRect(0, 0, 512, 80);
    g.strokeStyle = '#e0b64c';
    g.lineWidth = 5;
    g.strokeRect(5, 5, 502, 70);
    g.fillStyle = '#ffd98a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 50px system-ui, sans-serif';
    g.fillText(PALACE_NAME.toUpperCase(), 256, 43, 470);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const [x, z] = palaceAt(map, a, b);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(x, y, z);
    m.rotation.y = map.palace?.heading ?? 0;
    m.name = 'palace sign';
    this.add(m);
  }

  /** Soft light on the yard under each lamp post, only drawn when it is dark. */
  private lightPools(map: MapData, posts: readonly Pt[], y: number): THREE.Mesh {
    const R = 6, mb = new FlatMeshBuilder();
    const mid = new THREE.Color(1, 0.86, 0.6), rim = new THREE.Color(0, 0, 0);
    for (const [a, b] of posts) {
      const at = (da: number, db: number, c: THREE.Color): number => {
        const u = Math.max(-HALF_A + 0.4, Math.min(HALF_A - 0.4, a + da)), v = Math.max(-HALF_B + 0.4, Math.min(HALF_B - 0.4, b + db));
        const [x, z] = palaceAt(map, u, v);
        return mb.vertex(x, y + 0.09, z, c);
      };
      const hub = at(0, 0, mid);
      const edge = Array.from({ length: 14 }, (_, i) => at(Math.sin((i * Math.PI) / 7) * R, Math.cos((i * Math.PI) / 7) * R, rim));
      edge.forEach((e, i) => mb.tri(hub, e, edge[(i + 1) % 14]));
    }
    const m = new THREE.Mesh(mb.build(), this.pool);
    m.name = 'palace light pools';
    m.renderOrder = 1;
    m.visible = false;
    this.add(m);
    return m;
  }
}

/** Middle of the path behind the house. */
const B_BACK = -20.4;
