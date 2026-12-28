import * as THREE from 'three';
import type { MapData, Pt } from './types';
import { FlatMeshBuilder, SolidMeshBuilder, drapePolygon } from './meshBuilder';
import { groundY } from './terrain';
import {
  AVENUE_HALF, BENCHES, CABIN, CIRCLE, DEPTH, GATE_HALF, HALF, LAMPS, LOTS, PALMS, POOL, TREES, VILLAS_NAME, WALK_U, WALL_H,
  HOUSE_V, lotPoint, villaAt, type VillaLot,
} from './villas';

// Draws the villas (plan in villas.ts): one mesh for everything solid, one for the glass (lit at
// night), one for the lamps, one for the ground, one for the sign and one for the light pools at
// night, so the whole colony is six draw calls. Outsides only.

const WALL = 0xe9dcc0, CAP = 0xa8553a, WHITE = 0xf4f1ea, STONE = 0xb9ad98, DARK = 0x3c4147, WOOD = 0x7a4a2c, METAL = 0x55585e;
const HEDGE = 0x3f7a3a, TRUNK = 0x7a5a3c, LEAF = 0x4c9a45, PALM = 0x4f9a3e, WATER = 0x3fa9d6;
const LAWN = 0x5f9a48, ROAD = 0x645e6f, PAVE = 0xc9b48f, DRIVE = 0xb7a58a;
/** Wall, second colour and stone panel of the three house looks. */
const LOOKS = [
  { wall: 0xf3efe6, second: 0xd8c7a6, panel: 0x9a5b3c },
  { wall: 0xe8d3ab, second: 0xf4efe4, panel: 0x4a5a62 },
  { wall: 0xd7dcdf, second: 0xf5f3ee, panel: 0xb07a3a },
];
const GLASS_LIT = 0xffc36b;
const LAMP_DAY = 0xe6dfc4, LAMP_NIGHT = new THREE.Color(0xffe6a0);
const POOL_OPACITY = 0.5;

export class VillaMeshes extends THREE.Group {
  private readonly glass = new THREE.MeshLambertMaterial({ color: 0x2f4654, emissive: GLASS_LIT, emissiveIntensity: 0 });
  private readonly lamp = new THREE.MeshBasicMaterial({ color: LAMP_DAY });
  private readonly pool = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  private pools: THREE.Mesh | null = null;

  /** Day and night: lit windows and street lamps, 0 to 1. */
  setGlow(windows: number, lamps: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
    this.lamp.color.setHex(LAMP_DAY).lerp(LAMP_NIGHT, lamps);
    this.pool.opacity = POOL_OPACITY * lamps;
    if (this.pools) this.pools.visible = lamps > 0.02;
  }

  constructor(map: MapData) {
    super();
    this.name = 'villas';
    if (!map.villas) return;
    const solid = new SolidMeshBuilder(), glass = new SolidMeshBuilder(), lamps = new SolidMeshBuilder();
    const colour = new THREE.Color();
    const place = new THREE.Matrix4();
    const n = new THREE.Vector3(), p = new THREE.Vector3();
    /** Add a shape standing at plan (u, v), its own origin at height y, turned by `rot`. */
    const put = (mb: SolidMeshBuilder, g: THREE.BufferGeometry, u: number, v: number, y: number, c: number, rot = 0): void => {
      const [x, z] = villaAt(map, u, v);
      place.makeRotationY(rot).setPosition(x, y, z);
      colour.setHex(c);
      const pos = g.attributes.position, nor = g.attributes.normal, from = mb.count;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(place);
        n.fromBufferAttribute(nor, i).transformDirection(place);
        mb.vertex(p.x, p.y, p.z, n.x, n.y, n.z, 0, 0, colour);
      }
      const idx = g.index;
      const count = idx ? idx.count : pos.count;
      const at = (i: number): number => from + (idx ? idx.getX(i) : i);
      for (let i = 0; i < count; i += 3) mb.tri(at(i), at(i + 1), at(i + 2));
      g.dispose();
    };
    const box = (mb: SolidMeshBuilder, u: number, v: number, y0: number, y1: number, wu: number, wv: number, c: number): void =>
      put(mb, new THREE.BoxGeometry(wu, y1 - y0, wv), u, v, (y0 + y1) / 2, c);
    const ground = (u: number, v: number): number => groundY(...villaAt(map, u, v));

    // Outer wall in 8 m lengths with a cap and posts, so it follows the ground.
    const wallRun = (a: Pt, b: Pt, railing = false): void => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.ceil(len / 8);
      const alongU = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
      for (let i = 0; i <= k; i++) {
        const u = a[0] + ((b[0] - a[0]) * i) / k, v = a[1] + ((b[1] - a[1]) * i) / k, y = ground(u, v);
        box(solid, u, v, y - 0.5, y + (railing ? 1.2 : WALL_H + 0.25), railing ? 0.3 : 0.5, railing ? 0.3 : 0.5, railing ? WHITE : STONE);
        if (i === k) continue;
        const mu = u + (b[0] - a[0]) / k / 2, mv = v + (b[1] - a[1]) / k / 2, my = ground(mu, mv), l = len / k;
        const piece = (y0: number, y1: number, w: number, c: number): void => box(solid, mu, mv, my + y0, my + y1, alongU ? l : w, alongU ? w : l, c);
        if (railing) {
          piece(-0.5, 0.25, 0.3, STONE);
          for (const h of [0.6, 1.05]) piece(h - 0.04, h + 0.04, 0.08, METAL);
        } else {
          piece(-0.5, WALL_H, 0.25, WALL);
          piece(WALL_H, WALL_H + 0.14, 0.42, CAP);
        }
      }
    };
    for (const s of [-1, 1]) {
      wallRun([0, s * (GATE_HALF + 1.2)], [0, s * HALF]);
      wallRun([0, s * HALF], [DEPTH, s * HALF]);
    }
    wallRun([DEPTH, -HALF], [DEPTH, HALF], true);

    // Gate: two pillars, a beam with the name, the guard's cabin, a raised barrier and the guard.
    const gy = ground(0, 0);
    for (const s of [-1, 1]) {
      const v = s * (GATE_HALF + 0.6);
      box(solid, 0, v, gy - 0.5, gy + 5.4, 1.2, 1.2, WALL);
      box(solid, 0, v, gy + 5.4, gy + 5.7, 1.5, 1.5, CAP);
      box(lamps, 0, v, gy + 5.7, gy + 6.15, 0.45, 0.45, WHITE);
      box(solid, 0, v, gy, gy + 1, 1.34, 1.34, STONE);
    }
    box(solid, 0, 0, gy + 5.05, gy + 6.35, 0.5, GATE_HALF * 2, WOOD);
    box(solid, 0, 0, gy + 6.35, gy + 6.5, 0.9, GATE_HALF * 2 + 0.6, CAP);
    const { u: cu, v: cv, h: ch } = CABIN;
    const cy = ground(cu, cv);
    box(solid, cu, cv, cy - 0.5, cy + 2.6, ch * 2, ch * 2, WHITE);
    box(solid, cu, cv, cy + 2.6, cy + 2.8, ch * 2 + 0.8, ch * 2 + 0.8, CAP);
    box(glass, cu, cv + ch, cy + 1, cy + 2.1, 2, 0.06, WHITE);
    box(glass, cu - ch, cv, cy + 1, cy + 2.1, 0.06, 2, WHITE);
    box(solid, 1.6, -5.5, gy, gy + 1.05, 0.3, 0.3, DARK);
    for (let i = 0; i < 6; i++) box(solid, 1.6, -5.5, gy + 1.05 + i * 0.75, gy + 1.8 + i * 0.75, 0.12, 0.12, i % 2 ? WHITE : 0xd13b32);
    const guard = (u: number, v: number): void => {
      const y = ground(u, v);
      for (const s of [-0.13, 0.13]) box(solid, u, v + s, y, y + 0.8, 0.22, 0.2, 0x2b3142);
      box(solid, u, v, y + 0.8, y + 1.45, 0.3, 0.52, 0x5a78a8);
      for (const s of [-0.34, 0.34]) box(solid, u, v + s, y + 0.75, y + 1.42, 0.16, 0.15, 0x5a78a8);
      box(solid, u, v, y + 1.47, y + 1.8, 0.3, 0.3, 0xb98260);
      box(solid, u - 0.05, v, y + 1.76, y + 1.88, 0.44, 0.36, 0x2b3142);
    };
    guard(1.4, -6.6);

    for (const l of LOTS) this.house(l, solid, glass, box, ground);

    // Hedges, in 6 m lengths.
    const hedge = (a: Pt, b: Pt): void => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(len / 6));
      const alongU = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
      for (let i = 0; i < k; i++) {
        const u = a[0] + ((b[0] - a[0]) * (i + 0.5)) / k, v = a[1] + ((b[1] - a[1]) * (i + 0.5)) / k, y = ground(u, v);
        box(solid, u, v, y - 0.3, y + 0.95, alongU ? len / k : 0.6, alongU ? 0.6 : len / k, HEDGE);
      }
    };
    for (const l of LOTS) for (const [a, b] of [[-22, -3], [0, 4], [10, 22]]) hedge(lotPoint(l, a, 38), lotPoint(l, b, 38));
    for (const u of [56, 104]) for (const s of [-1, 1]) hedge([u, s * 9], [u, s * (HALF - 1)]);

    // Fountain in the circle.
    const fy = ground(CIRCLE.u, 0);
    put(solid, new THREE.CylinderGeometry(CIRCLE.fountain, CIRCLE.fountain, 1.1, 16), CIRCLE.u, 0, fy + 0.1, STONE);
    put(solid, new THREE.CylinderGeometry(CIRCLE.fountain - 0.4, CIRCLE.fountain - 0.4, 0.06, 16), CIRCLE.u, 0, fy + 0.67, WATER);
    put(solid, new THREE.CylinderGeometry(0.35, 0.5, 1.6, 8), CIRCLE.u, 0, fy + 1.4, WHITE);
    put(solid, new THREE.CylinderGeometry(1.5, 0.5, 0.35, 12), CIRCLE.u, 0, fy + 2.2, WHITE);
    put(solid, new THREE.CylinderGeometry(1.35, 1.35, 0.06, 12), CIRCLE.u, 0, fy + 2.4, WATER);
    put(solid, new THREE.ConeGeometry(0.4, 1.3, 8), CIRCLE.u, 0, fy + 3, 0xcfeaf5);

    PALMS.forEach(([u, v], i) => {
      const y = ground(u, v), h = 5.2 + (i % 3) * 0.5;
      put(solid, new THREE.CylinderGeometry(0.13, 0.22, h + 0.4, 6), u, v, y + h / 2 - 0.2, TRUNK);
      for (let k = 0; k < 7; k++) {
        // A frond: a flat leaf out and down, thin enough to read from below too.
        const g = new THREE.BoxGeometry(0.5, 0.07, 1.5).translate(0, 0, 0.75).rotateX(-0.25);
        const tip = new THREE.BoxGeometry(0.36, 0.07, 1.4).translate(0, 0, 0.7).rotateX(0.65).translate(0, 0.35, 1.42);
        const turn = (k / 7) * Math.PI * 2 + i;
        put(solid, g, u, v, y + h, PALM, turn);
        put(solid, tip, u, v, y + h, PALM, turn);
      }
    });
    TREES.forEach(([u, v], i) => {
      const y = ground(u, v), s = 1 + (i % 4) * 0.12;
      put(solid, new THREE.CylinderGeometry(0.16, 0.24, 2.6, 6), u, v, y + 1, TRUNK);
      put(solid, new THREE.IcosahedronGeometry(1.9 * s, 0), u, v, y + 3.4, LEAF, i);
      put(solid, new THREE.IcosahedronGeometry(1.3 * s, 0), u + 0.7, v + 0.4, y + 4.7, LEAF, i * 2);
    });
    for (const [u, v] of LAMPS) {
      const y = ground(u, v);
      box(solid, u, v, y - 0.3, y + 4.2, 0.14, 0.14, METAL);
      box(solid, u, v, y + 4.62, y + 4.72, 0.6, 0.6, METAL);
      box(lamps, u, v, y + 4.2, y + 4.62, 0.36, 0.36, WHITE);
    }
    for (const [u, v] of BENCHES) {
      const y = ground(u, v);
      box(solid, u, v, y + 0.42, y + 0.5, 0.5, 1.9, WOOD);
      box(solid, u - 0.24, v, y + 0.55, y + 0.95, 0.07, 1.9, WOOD);
      for (const s of [-0.7, 0.7]) box(solid, u, v + s, y - 0.2, y + 0.42, 0.4, 0.12, METAL);
    }

    const add = (mb: SolidMeshBuilder | FlatMeshBuilder, mat: THREE.Material, name: string): THREE.Mesh => {
      const m = new THREE.Mesh(mb.build(), mat);
      m.name = name;
      this.add(m);
      return m;
    };
    add(solid, new THREE.MeshLambertMaterial({ vertexColors: true }), 'villa walls and houses');
    add(glass, this.glass, 'villa windows');
    add(lamps, this.lamp, 'villa lamps');

    // Ground, from the bottom layer up.
    const flat = new FlatMeshBuilder();
    // Split all over to the same size (no tolerance): uneven pieces leave hairline gaps.
    const lay = (c: number, lift: number, ring: Pt[]): void => {
      colour.setHex(c);
      drapePolygon(() => flat, ring.map(([u, v]) => villaAt(map, u, v)), [], (x, z) => groundY(x, z) + lift, colour, 9, -1);
    };
    const rect = (u0: number, u1: number, v0: number, v1: number): Pt[] => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    lay(LAWN, 0.12, rect(0, DEPTH, -HALF, HALF));
    lay(PAVE, 0.15, rect(WALK_U, DEPTH, -HALF, HALF));
    lay(PAVE, 0.15, rect(0, CIRCLE.u - 8, -AVENUE_HALF - 2, AVENUE_HALF + 2));
    const round = (r: number): Pt[] => Array.from({ length: 24 }, (_, i): Pt => [CIRCLE.u + Math.sin((i * Math.PI) / 12) * r, Math.cos((i * Math.PI) / 12) * r]);
    lay(PAVE, 0.16, round(CIRCLE.r + 2));
    lay(PAVE, 0.15, rect(CIRCLE.u, WALK_U + 1, -3, 3));
    for (const l of LOTS) {
      const [u0, v0] = lotPoint(l, 4.4, 12), [u1, v1] = lotPoint(l, 9.6, HOUSE_TO_ROAD);
      lay(DRIVE, 0.17, rect(Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1)));
      const [p0, q0] = lotPoint(l, -2.6, 7), [p1, q1] = lotPoint(l, -0.6, HOUSE_TO_ROAD - 2);
      lay(PAVE, 0.17, rect(Math.min(p0, p1), Math.max(p0, p1), Math.min(q0, q1), Math.max(q0, q1)));
    }
    // The way in from the road outside (under the road's own surface), the avenue and the circle.
    lay(ROAD, 0.06, [[-24, -AVENUE_HALF - 3], [-17, -AVENUE_HALF], [0, -AVENUE_HALF], [0, AVENUE_HALF], [-17, AVENUE_HALF], [-28, AVENUE_HALF + 3]]);
    lay(ROAD, 0.19, rect(0, CIRCLE.u - 8, -AVENUE_HALF, AVENUE_HALF));
    lay(ROAD, 0.2, round(CIRCLE.r));
    add(flat, new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }), 'villa ground');

    this.sign(map, gy);
    this.pools = this.lightPools(map);
  }

  private house(
    l: VillaLot,
    solid: SolidMeshBuilder,
    glass: SolidMeshBuilder,
    box: (mb: SolidMeshBuilder, u: number, v: number, y0: number, y1: number, wu: number, wv: number, c: number) => void,
    ground: (u: number, v: number) => number,
  ): void {
    const look = LOOKS[l.look];
    const corners = [[-10, -7.5], [10, -7.5], [10, 12], [-10, 12]].map(([a, b]) => ground(...lotPoint(l, a, b)));
    const f = Math.max(...corners) + 0.35; // the floor
    /** A block of the house: across a0..a1, forward b0..b1, up y0..y1 from the floor. */
    const put = (mb: SolidMeshBuilder, a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, c: number): void => {
      const [u, v] = lotPoint(l, (a0 + a1) / 2, (b0 + b1) / 2);
      box(mb, u, v, f + y0, f + y1, a1 - a0, b1 - b0, c);
    };
    const low = Math.min(...corners) - f - 0.5;
    put(solid, -10.3, 10.3, -7.8, 6.3, low, 0, STONE); // plinth
    put(solid, -3, -0.2, 6.3, 7.2, low, -0.17, STONE); // front step
    put(solid, -10, 4, -7.5, 6, 0, 3.3, look.wall);
    put(solid, 4, 10, -7.5, 3, 0, 3.3, look.second);
    // Car porch.
    put(solid, 3.4, 10.6, 3, 12.1, 3, 3.35, WHITE);
    for (const a of [4, 10]) put(solid, a - 0.2, a + 0.2, 11.3, 11.7, low, 3, look.panel);
    // Upstairs, its balcony and the flat roof.
    put(solid, -9, 7, -7, 3.6, 3.3, 6.5, look.second);
    put(solid, -10.2, 4, 3.6, 6.5, 3.3, 3.5, WHITE);
    put(solid, -9.7, 7.7, -7.7, 5, 6.5, 6.8, WHITE);
    put(solid, -9.7, 7.7, -7.7, -7.45, 6.8, 7.4, WHITE);
    for (const a of [-9.7, 7.45]) put(solid, a, a + 0.25, -7.7, 5, 6.8, 7.4, WHITE);
    put(solid, 0.4, 2.6, 3.5, 6.35, 0, 7.6, look.panel); // the stone fin beside the door
    put(solid, 3, 6.5, -6, -2.5, 6.8, 9, look.wall); // stair room
    put(solid, 2.8, 6.7, -6.2, -2.3, 9, 9.2, WHITE);
    put(solid, -7, -5, -6, -4, 6.8, 8.2, DARK); // water tank
    // Balcony glass and rail.
    put(glass, -10, 0.3, 6.3, 6.36, 3.5, 4.3, WHITE);
    put(solid, -10.1, 0.4, 6.26, 6.4, 4.3, 4.38, METAL);
    // Door and windows.
    put(solid, -2.4, -0.8, 6, 6.08, 0, 2.45, WOOD);
    put(glass, -9.2, -3.4, 6, 6.06, 0.7, 2.6, WHITE);
    put(glass, -8, -1.2, 3.6, 3.66, 3.7, 5.9, WHITE);
    put(glass, 3.6, 6.2, 3.6, 3.66, 4.3, 5.8, WHITE);
    put(glass, 5, 9, 3, 3.06, 0.2, 2.5, WHITE);
    put(glass, -10.06, -10, -5, 3, 1, 2.5, WHITE);
    put(glass, 10, 10.06, -6, 0, 1, 2.5, WHITE);
    put(glass, -9.06, -9, -5, 1.5, 4.2, 5.8, WHITE);
    put(glass, 7, 7.06, -5, 1.5, 4.2, 5.8, WHITE);
    put(glass, -7, 7, -7.56, -7.5, 1, 2.5, WHITE);
    put(glass, -6, 5, -7.06, -7, 4.2, 5.8, WHITE);
    // Pool behind the house.
    const [pu, pv] = lotPoint(l, POOL.a, POOL.b);
    const py = ground(pu, pv);
    box(solid, pu, pv, py - 0.6, py + 0.35, (POOL.w + 0.3) * 2, (POOL.d + 0.3) * 2, WHITE);
    box(solid, pu, pv, py + 0.3, py + 0.38, POOL.w * 2, POOL.d * 2, WATER);
  }

  /** The name on both sides of the gate beam. */
  private sign(map: MapData, gy: number): void {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 128;
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the villa sign');
    g.fillStyle = '#5a3420';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#ffd98a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 84px system-ui, sans-serif';
    g.fillText(VILLAS_NAME.toUpperCase(), c.width / 2, c.height / 2 + 4);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const [x, z] = villaAt(map, 0, 0);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.05), mat);
      m.name = 'villa sign';
      m.position.set(x + s * 0.27, gy + 5.7, z);
      m.rotation.y = (s * Math.PI) / 2;
      this.add(m);
    }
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

/** Forward from a house's middle to the edge of the avenue. */
const HOUSE_TO_ROAD = HOUSE_V - AVENUE_HALF;
