import * as THREE from 'three';
import { surface } from '../world/surfaces';
import type { MapData, Pt } from './types';
import { FlatMeshBuilder, SolidMeshBuilder, drapePolygon } from './meshBuilder';
import { groundY } from './terrain';
import type { QualitySettings } from '../world/quality';
import { lampBoost } from '../world/hdr';
import { glowPoints, setGlow } from '../world/soft';
import type { Mat, Part, Plate } from './villaKit';
import { HOUSE_NAMES } from './villaHouses';
import { GARAGE, YARD } from './villaHome';
import {
  AVENUE_HALF, CIRCLE, COURT, DEPTH, GATE_HALF, HALF, HOUSE_V, LAMPS, LOTS, PALMS, POND, VILLAS_NAME, WALK_U,
  lotPoint, palmHeight, villaAt, villaPlan,
} from './villas';

// Draws the villas (plan in villas.ts, houses in villaHouses.ts): one mesh each for everything
// painted (cut in six, a lot each, so the ones behind you are skipped), the glass (lit at night),
// the lamps, the water, the ground, the name boards and the light pools at night: at most fourteen
// draw calls for the whole colony. The rooms of a house are one more mesh, drawn when you are near it.

const PALM = 0x4f9a3e;
const LAWN = 0x5f9a48, LAWN_B = 0x6aa650, SHADE = 0x4b7f3b, ROAD = 0x625f64, LINE = 0xe9e6dc, PAVE = 0xc9b48f, PAVE_B = 0xb7a07a, DRIVE = 0xa89a86, DECK = 0xb98d5f;
const GLASS_LIT = 0xffc36b;
/** Lamps by day (a little dull) and at night (their own colour). */
const LAMP_DAY = new THREE.Color(0.86, 0.86, 0.84), LAMP_NIGHT = new THREE.Color(1, 1, 1);
const POOL_OPACITY = 0.5;
/** The light in rooms (here and in the palace) by day and with the lamps on: warm, and much brighter than the night outside. */
export const ROOM_DAY = new THREE.Color(1.05, 1.02, 0.96), ROOM_NIGHT = new THREE.Color(7.4, 4.5, 2.1);
/** The villas' rooms with the lamps on: whiter than in the palace, so each house keeps its own colours. */
const HOME_NIGHT = new THREE.Color(5.6, 4.1, 2.6);
/** The rooms of a house are only drawn this near to its middle (m): the ones you are in or next to. */
const INSIDE_M = 46;

export class VillaMeshes extends THREE.Group {
  private readonly glass = new THREE.MeshLambertMaterial({ color: 0x3a6074, emissive: GLASS_LIT, emissiveIntensity: 0 });
  private readonly lamp = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly water = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1f9ec0, emissiveIntensity: 0 });
  private readonly rooms = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall');
  private readonly pool = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  private pools: THREE.Mesh | null = null;
  private halos: THREE.Points | null = null;
  /** the rooms of each house, and its middle */
  private readonly insides: { mesh: THREE.Mesh; x: number; z: number }[] = [];

  /** Day and night: lit windows, pools and street lamps, 0 to 1. */
  setGlow(windows: number, lamps: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
    this.water.emissiveIntensity = lamps * 0.75;
    this.lamp.color.copy(LAMP_DAY).lerp(LAMP_NIGHT, lamps).multiplyScalar(1 + (lampBoost(4) - 1) * lamps);
    this.rooms.color.copy(ROOM_DAY).lerp(HOME_NIGHT, lamps);
    this.pool.opacity = POOL_OPACITY * lamps;
    if (this.pools) this.pools.visible = lamps > 0.02;
    if (this.halos) setGlow(this.halos, lamps * 0.7);
  }

  /** Once a frame: the rooms are left out when the camera is far away. */
  update(camera: THREE.Camera): void {
    for (const { mesh, x, z } of this.insides) mesh.visible = Math.hypot(camera.position.x - x, camera.position.z - z) < INSIDE_M;
  }

  constructor(map: MapData, quality: QualitySettings) {
    super();
    this.name = 'villas';
    if (!map.villas) return;
    const low = quality.level === 'low';
    const { parts, inner, plates } = villaPlan(map);
    const rooms = LOTS.map(() => new SolidMeshBuilder());
    const builders: Record<Exclude<Mat, 'solid'>, SolidMeshBuilder> = { glass: new SolidMeshBuilder(), lamp: new SolidMeshBuilder(), water: new SolidMeshBuilder() };
    const painted = Array.from({ length: 6 }, () => new SolidMeshBuilder());
    const paintedAt = (u: number, v: number): SolidMeshBuilder => painted[(u < 56 ? 0 : u < 104 ? 2 : 4) + (v < 0 ? 0 : 1)];
    const colour = new THREE.Color();
    const place = new THREE.Matrix4();
    /** Add a shape standing at plan (u, v), its own origin at height y, turned by `rot`; only the faces `show` wants. */
    const put = (mb: SolidMeshBuilder, g: THREE.BufferGeometry, u: number, v: number, y: number, c: number, rot = 0, show?: (n: THREE.Vector3) => boolean): void => {
      const [x, z] = villaAt(map, u, v);
      bake(mb, g, place.makeRotationY(rot).setPosition(x, y, z), colour.setHex(c), show);
    };
    const draw = (q: Part, painted: (u: number, v: number) => SolidMeshBuilder): void => {
      if (q.fine && low) return;
      // Leave out what nobody sees: undersides near the ground, the back of what is fixed to a
      // wall (on Low all but its front) and on Low the ends of thin poles.
      const { out } = q, under = q.fine || q.y0 < groundY(...villaAt(map, q.u, q.v)) + 0.1, pole = low && q.shape === 'cyl' && q.wu < 0.3;
      const show = (m: THREE.Vector3): boolean => {
        if (out) return low ? m.x * out[0] + m.z * out[1] > 0.9 : m.x * out[0] + m.z * out[1] > -0.9;
        return !(under && m.y < -0.9) && !(pole && Math.abs(m.y) > 0.99);
      };
      put(q.mat === 'solid' ? painted(q.u, q.v) : builders[q.mat], shape(q, low), q.u, q.v, q.y0, q.c, q.rot, show);
    };
    for (const q of parts) draw(q, paintedAt);
    for (const q of inner) draw(q, (u, v) => rooms[LOTS.findIndex((l) => Math.abs(u - l.u) < 24.1 && v * l.side > 0)]);

    PALMS.forEach(([u, v], i) => {
      const y = groundY(...villaAt(map, u, v)) + palmHeight(i);
      for (let k = 0; k < 8; k++) {
        // A frond: a flat leaf out and down, thin enough to read from below too.
        const g = new THREE.BoxGeometry(0.5, 0.07, 1.5).translate(0, 0, 0.75).rotateX(-0.25);
        const tip = new THREE.BoxGeometry(0.36, 0.07, 1.4).translate(0, 0, 0.7).rotateX(0.65).translate(0, 0.35, 1.42);
        const turn = (k / 8) * Math.PI * 2 + i;
        put(paintedAt(u, v), g, u, v, y, k % 2 ? PALM : 0x5cab49, turn);
        put(paintedAt(u, v), tip, u, v, y, k % 2 ? PALM : 0x5cab49, turn);
      }
      for (let k = 0; k < 3; k++) put(paintedAt(u, v), new THREE.IcosahedronGeometry(0.19, 0), u + Math.sin(k * 2.1) * 0.27, v + Math.cos(k * 2.1) * 0.27, y - 0.2, 0x8a9a3a);
    });

    const add = (mb: SolidMeshBuilder | FlatMeshBuilder, mat: THREE.Material, name: string): THREE.Mesh => {
      const m = new THREE.Mesh(mb.build(), mat);
      m.name = name;
      this.add(m);
      return m;
    };
    const paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall');
    for (const mb of painted) add(mb, paint, 'villa walls and houses');
    LOTS.forEach((l, i) => {
      const [x, z] = villaAt(map, ...lotPoint(l, 0, 0));
      this.insides.push({ mesh: add(rooms[i], this.rooms, 'villa rooms'), x, z });
    });
    add(builders.glass, this.glass, 'villa windows');
    add(builders.lamp, this.lamp, 'villa lamps');
    add(builders.water, this.water, 'villa water');
    add(this.ground(map, low), surface(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }), 'ground'), 'villa ground');
    this.boards(map, plates);
    this.pools = this.lightPools(map);
    this.halos = glowPoints(LAMPS.flatMap(([u, v]) => {
      const [x, z] = villaAt(map, u, v);
      const mid = u >= WALK_U ? 0 : v > 0 ? -0.45 : 0.45; // the two lanterns (villas.ts)
      return [mid - 0.7, mid + 0.7].map((s) => ({ x, y: groundY(x, z) + 4.3, z: z + s }));
    }), 3, 0xffc46a);
    this.halos.name = 'villa lamp glow';
    this.add(this.halos);
  }

  /** Lawns, paths, drives, the court and the avenue, from the bottom layer up. */
  private ground(map: MapData, low: boolean): FlatMeshBuilder {
    const flat = new FlatMeshBuilder(), colour = new THREE.Color();
    // Split all over to the same size (no tolerance): uneven pieces leave hairline gaps.
    const lay = (c: number, lift: number, ring: Pt[]): void => {
      colour.setHex(c);
      drapePolygon(() => flat, ring.map(([u, v]) => villaAt(map, u, v)), [], (x, z) => groundY(x, z) + lift, colour, 9, -1);
    };
    const rect = (u0: number, u1: number, v0: number, v1: number): Pt[] => {
      const a = Math.min(u0, u1), b = Math.max(u0, u1), c = Math.min(v0, v1), d = Math.max(v0, v1);
      return [[a, c], [b, c], [b, d], [a, d]];
    };
    const round = (u: number, v: number, r: number): Pt[] => Array.from({ length: 24 }, (_, i): Pt => [u + Math.sin((i * Math.PI) / 12) * r, v + Math.cos((i * Math.PI) / 12) * r]);
    lay(LAWN, 0.12, rect(0, DEPTH, -HALF, HALF));
    lay(PAVE, 0.15, rect(WALK_U, DEPTH, -HALF, HALF));
    if (!low) for (let v = -HALF + 4; v < HALF; v += 8) lay(PAVE_B, 0.16, rect(WALK_U, DEPTH, v, v + 1));
    lay(PAVE, 0.15, rect(0, CIRCLE.u - 8, -AVENUE_HALF - 2, AVENUE_HALF + 2));
    lay(PAVE, 0.16, round(CIRCLE.u, 0, CIRCLE.r + 2));
    lay(PAVE, 0.15, rect(CIRCLE.u, WALK_U + 1, -3, 3));
    for (const l of LOTS) {
      const at = (a0: number, a1: number, b0: number, b1: number): Pt[] => rect(...pair(lotPoint(l, a0, b0), lotPoint(l, a1, b1)));
      // Mown stripes, a soft shade round the house, the pool deck, the drive and the path.
      for (let a = -22; a < 22; a += 6) lay(LAWN_B, 0.135, at(a, a + 3, 13.5, 37.4));
      lay(SHADE, 0.14, at(-19.5, 14, -11.5, 13));
      lay(DECK, 0.15, at(-17.8, 11, -30, -12));
      if (!low) for (let a = -17; a < 11; a += 2) lay(0xa87c50, 0.16, at(a, a + 0.25, -30, -12));
      lay(DRIVE, 0.17, at(4.4, 9.8, 2, HOUSE_V - AVENUE_HALF));
      if (!low) for (let b = 13; b < 41; b += 3) lay(0x968874, 0.18, at(4.4, 9.8, b, b + 0.3));
      lay(PAVE, 0.17, at(-2.8, -0.4, 9, HOUSE_V - AVENUE_HALF - 2));
      if (!low) for (let b = 14; b < 39; b += 1.6) lay(PAVE_B, 0.18, at(-2.8, -0.4, b, b + 0.25));
    }
    // The yard and the floor of each garage.
    for (const l of LOTS) {
      const home = (c: number, lift: number, [a0, a1, b0, b1]: readonly [number, number, number, number]): void => lay(c, lift, rect(...pair(lotPoint(l, a0, b0), lotPoint(l, a1, b1))));
      home(DRIVE, 0.18, YARD);
      if (!low) for (let b = 1; b < YARD[3]; b += 3) home(0x968874, 0.185, [12, YARD[1], b, b + 0.3]);
      home(0x8e8a84, 0.19, GARAGE);
    }
    // The badminton court, the play area's sand and the paths to them.
    lay(PAVE, 0.15, rect(163.5, 168.5, -80, -13));
    lay(PAVE, 0.15, rect(164.5, 167.5, 13, 72));
    lay(0xd9bd84, 0.17, rect(157, 175, -69, -50));
    const { u, v, hu, hv } = COURT;
    lay(0x2f7d5a, 0.17, rect(u - 5, u + 5, v - 9, v + 9));
    lay(0x3f9f7a, 0.18, rect(u - hu, u + hu, v - hv, v + hv));
    for (const s of [-1, 1]) {
      lay(LINE, 0.2, rect(u + s * hu - 0.06, u + s * hu + 0.06, v - hv, v + hv));
      lay(LINE, 0.2, rect(u - hu, u + hu, v + s * hv - 0.06, v + s * hv + 0.06));
      lay(LINE, 0.2, rect(u - hu, u + hu, v + s * 1.98 - 0.06, v + s * 1.98 + 0.06));
    }
    lay(PAVE, 0.16, round(POND.u, POND.v, POND.r + 2));
    // The way in from the road outside (under the road's own surface), the avenue and the circle.
    lay(ROAD, 0.06, [[-24, -AVENUE_HALF - 3], [-17, -AVENUE_HALF], [0, -AVENUE_HALF], [0, AVENUE_HALF], [-17, AVENUE_HALF], [-28, AVENUE_HALF + 3]]);
    lay(ROAD, 0.19, rect(0, CIRCLE.u - 8, -AVENUE_HALF, AVENUE_HALF));
    lay(ROAD, 0.2, round(CIRCLE.u, 0, CIRCLE.r));
    for (let x = 9; x < CIRCLE.u - 14; x += 6) lay(LINE, 0.215, rect(x, x + 2.6, -0.08, 0.08));
    for (let k = 0; k < 7; k++) lay(LINE, 0.215, rect(4, 6.6, -3.6 + k * 1.1, -3.05 + k * 1.1));
    return flat;
  }

  /** The gate's name on both sides of its beam and a board at each house: one picture, one mesh. */
  private boards(map: MapData, plates: readonly Plate[]): void {
    const texts = [VILLAS_NAME.toUpperCase(), ...HOUSE_NAMES.map((t, i) => `${i + 1}  ${t}`), 'Seema Club', 'Garage'];
    const W = 1024, H = 128;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H * texts.length;
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the villa signs');
    texts.forEach((t, i) => {
      g.fillStyle = i ? '#23272e' : '#5a3420';
      g.fillRect(0, i * H, W, H);
      g.strokeStyle = '#e0b64c';
      g.lineWidth = 6;
      g.strokeRect(6, i * H + 6, W - 12, H - 12);
      g.fillStyle = '#ffd98a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold ${i ? 92 : 84}px system-ui, sans-serif`;
      // House boards are shorter than the picture is wide: squeeze the text to match.
      const k = i ? 1.9 : 1;
      g.save();
      g.translate(W / 2, i * H + H / 2 + 4);
      g.scale(k, 1);
      g.fillText(t, 0, 0, (W - 60) / k);
      g.restore();
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mb = new SolidMeshBuilder(), white = new THREE.Color(0xffffff);
    const quad = (x: number, y: number, z: number, rot: number, w: number, h: number, i: number): void => {
      const sx = Math.cos(rot), sz = -Math.sin(rot), nx = Math.sin(rot), nz = Math.cos(rot);
      const v = (s: number, t: number): number =>
        mb.vertex(x + (sx * s * w) / 2, y + (t * h) / 2, z + (sz * s * w) / 2, nx, 0, nz, (s + 1) / 2, 1 - (i + (1 - t) / 2) / texts.length, white);
      const a = v(-1, -1), b = v(1, -1), d = v(1, 1), e = v(-1, 1);
      mb.tri(a, b, d);
      mb.tri(a, d, e);
    };
    const [gx, gz] = villaAt(map, 0, 0);
    for (const s of [-1, 1]) quad(gx + s * 0.37, groundY(gx, gz) + 5.85, gz, (s * Math.PI) / 2, GATE_HALF * 1.72, 1.27, 0);
    for (const q of plates) {
      const [x, z] = villaAt(map, q.u, q.v);
      quad(x, q.y, z, q.rot, q.w, q.h, q.text);
    }
    const m = new THREE.Mesh(mb.build(), new THREE.MeshBasicMaterial({ map: tex }));
    m.name = 'villa signs';
    this.add(m);
  }

  /** Soft light on the ground under each lamp, only drawn when it is dark. */
  private lightPools(map: MapData): THREE.Mesh {
    const R = 8;
    const mb = new FlatMeshBuilder();
    const mid = new THREE.Color(1, 0.86, 0.6), rim = new THREE.Color(0, 0, 0);
    for (const [u, v] of LAMPS) {
      const at = (du: number, dv: number, c: THREE.Color): number => {
        const [x, z] = villaAt(map, u + du, v + dv);
        return mb.vertex(x, groundY(x, z) + 0.24, z, c);
      };
      const hub = at(0, 0, mid);
      const edge = Array.from({ length: 16 }, (_, i) => at(Math.sin((i * Math.PI) / 8) * R, Math.cos((i * Math.PI) / 8) * R, rim));
      edge.forEach((e, i) => mb.tri(hub, e, edge[(i + 1) % 16]));
    }
    const m = new THREE.Mesh(mb.build(), this.pool);
    m.name = 'villa light pools';
    m.renderOrder = 1;
    m.visible = false;
    this.add(m);
    return m;
  }
}

/** Two corners as [u0, u1, v0, v1]. */
function pair(p: Pt, q: Pt): [number, number, number, number] {
  return [p[0], q[0], p[1], q[1]];
}

const n = new THREE.Vector3(), p = new THREE.Vector3();

/** Add a shape to a mesh, moved by `place`, in one colour; only the faces `show` wants (it gets their placed normal). */
export function bake(mb: SolidMeshBuilder, g: THREE.BufferGeometry, place: THREE.Matrix4, colour: THREE.Color, show?: (n: THREE.Vector3) => boolean): void {
  const pos = g.attributes.position, nor = g.attributes.normal, from = mb.count;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(place);
    n.fromBufferAttribute(nor, i).transformDirection(place);
    mb.vertex(p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, colour);
  }
  const idx = g.index;
  const count = idx ? idx.count : pos.count;
  const at = (i: number): number => from + (idx ? idx.getX(i) : i);
  for (let i = 0; i < count; i += 3) if (!show || show(n.fromBufferAttribute(nor, idx ? idx.getX(i) : i).transformDirection(place))) mb.tri(at(i), at(i + 1), at(i + 2));
  g.dispose();
}

/** The geometry of a part, its bottom at height 0. */
export function shape(q: Part, low: boolean): THREE.BufferGeometry {
  const h = q.y1 - q.y0;
  const seg = low ? Math.max(5, Math.round(q.seg * 0.7)) : q.seg;
  switch (q.shape) {
    case 'box':
      return new THREE.BoxGeometry(q.wu, h, q.wv).translate(0, h / 2, 0);
    case 'cyl':
      return new THREE.CylinderGeometry(q.tu, q.wu, h, seg).translate(0, h / 2, 0);
    case 'dome':
      return new THREE.SphereGeometry(q.wu, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / q.wu, 1);
    case 'ball':
      return new THREE.IcosahedronGeometry(q.wu, 0).translate(0, h / 2, 0);
    case 'arch': {
      // Two curves meeting in a point, cut out of the slab's underside.
      const w = q.wu / 2, o = Math.min(w, q.tu / 2), k = low ? 3 : 6;
      const s = new THREE.Shape().moveTo(w, h).lineTo(-w, h).lineTo(-w, 0);
      if (o < w) s.lineTo(-o, 0);
      for (let i = 1; i < k * 2; i++) {
        const t = i / k - 1; // -1 at the left foot, 0 at the point, 1 at the right foot
        const m = Math.abs(t);
        s.lineTo(t * o, q.tv * (1 - m) * (0.45 + 0.55 * Math.sqrt(1 - m * m)) / (1 - m * 0.45));
      }
      if (o < w) s.lineTo(o, 0);
      s.lineTo(w, 0);
      return new THREE.ExtrudeGeometry(s, { depth: q.wv, bevelEnabled: false }).translate(0, 0, -q.wv / 2);
    }
    case 'frustum': {
      const g = new THREE.BoxGeometry(q.wu, h, q.wv).translate(0, h / 2, 0).toNonIndexed();
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) > h / 2) pos.setXYZ(i, (pos.getX(i) * q.tu) / q.wu, h, (pos.getZ(i) * q.tv) / q.wv);
      g.computeVertexNormals();
      return g;
    }
  }
}
