import * as THREE from 'three';
import { surface } from '../world/surfaces';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MapData, Pt } from './types';
import type { CollisionWorld } from './collision';
import type { QualitySettings } from '../world/quality';
import { SolidMeshBuilder } from './meshBuilder';
import { groundY } from './terrain';
import { ASPHALT } from './roads';
import { lampBoost } from '../world/hdr';
import { glowPoints, setGlow } from '../world/soft';
import { bordersOf, BOOTH as BOOTH_SIZE, dividerHeight, type BreakItem, type BreakKind, type Median } from './borders';

// Drawing the roads and borders (Phase R): static pieces merged per 500 m chunk (dividers,
// lights, flyover barriers, footpaths, islands, speed breakers, station walls, bridge
// railings, stone edges, embankments, ghats, road works, checkpost booths), and the
// breakable pieces (railings, fence panels, barricades, cones) as instanced meshes per chunk,
// so a broken one simply changes its matrix to lying on the ground.

const CHUNK = 250; // borders are dense near roads and water: smaller chunks cull more (checked: 15-35% fewer triangles)
const C = (hex: number): THREE.Color => new THREE.Color(hex);
const YELLOW = C(0xf2c230);
const BLACK = C(0x1c1c22);
const CONCRETE = C(0xb8b2a6);
const SOIL = C(0x4f6b34);
const BUSH = C(0x3f7a3a);
const PAVE_A = C(0xb09f91); // one paving for the whole city
const PAVE_B = C(0xa99688);
const POLE = C(0x8d9096);
const LAMP = C(0xfff1b8);
// Street lamps (day and night): unlit, so their colour is set by the time of day.
const LAMP_DAY = 0xd8cfa6;
const LAMP_NIGHT = new THREE.Color(0xffe9b0);
const POOL_R = 9; // m: the pool of light on the road round each pole
const POOL_OPACITY = 0.55;
const WALL = C(0xd9cfb8);
const WALL_CAP = C(0x9a5a40);
const STEEL = C(0xa7adb3);
const TAR = C(ASPHALT);
const STONE = C(0x8c8577);
const EARTH = C(0x6d7a45);
const EARTH_SIDE = C(0x7a6748);
const GHAT = C(0xc9bda3);
const DUG = C(0x6b4a2e);
const BOOTH = C(0xeceae4);
const BOOTH_ROOF = C(0x2c5aa8);

const up = (): [number, number, number] => [0, 1, 0];

export class BorderMeshes {
  readonly group = new THREE.Group();
  private readonly slots: { mesh: THREE.InstancedMesh; i: number; item: BreakItem }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  /** Street lamp heads (glow at night) and the light pools under them (day and night). */
  private readonly lampMat = new THREE.MeshBasicMaterial({ color: LAMP_DAY });
  private readonly poolMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  private pools: THREE.InstancedMesh | null = null;
  private halos: THREE.Points | null = null;
  private bright = 1;
  /** Where every street lamp shines from. */
  readonly bulbs: { x: number; y: number; z: number }[] = [];
  private glow = -1;

  constructor(
    map: MapData,
    private readonly world: CollisionWorld,
    quality: QualitySettings,
  ) {
    this.group.name = 'roads and borders';
    const b = bordersOf(map);
    const chunks = new Map<string, SolidMeshBuilder>();
    const at = (x: number, z: number): SolidMeshBuilder => {
      const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
      let mb = chunks.get(k);
      if (!mb) chunks.set(k, (mb = new SolidMeshBuilder()));
      return mb;
    };
    const low = quality.level === 'low';

    /* Dividers: striped black-and-yellow sides, planted or concrete top. */
    for (const md of b.medians) {
      const painted = md.finish === 'flowers' || md.finish === 'triangles' || md.style === 'highway';
      const h = dividerHeight(md);
      const base = (p: Pt): number => groundY(p[0], p[1]) + md.y - 0.05;
      if (md.finish) {
        decoratedDivider(at, md, base, h);
      } else band(at, md.l, md.r, base, h, md.planter ? SOIL : CONCRETE, !low);
      // A fenced divider has no room for plants.
      if ((md.planter || painted) && !md.fence) {
        // Small plants along the middle.
        const every = low ? 10 : 5;
        let next = every / 2;
        let along = 0;
        for (let i = 1; i < md.l.length; i++) {
          const c0: Pt = [(md.l[i - 1][0] + md.r[i - 1][0]) / 2, (md.l[i - 1][1] + md.r[i - 1][1]) / 2];
          const c1: Pt = [(md.l[i][0] + md.r[i][0]) / 2, (md.l[i][1] + md.r[i][1]) / 2];
          const L = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
          while (next <= along + L && L > 0) {
            const t = (next - along) / L;
            const x = c0[0] + (c1[0] - c0[0]) * t, z = c0[1] + (c1[1] - c0[1]) * t;
            const y = groundY(x, z) + md.y + h;
            const left = md.l[i], right = md.r[i];
            if (!painted || Math.hypot(left[0] - right[0], left[1] - right[1]) > 1) {
              const heading = Math.atan2(c1[0] - c0[0], c1[1] - c0[1]);
              if (painted) {
                const mb = at(x, z);
                hedge(mb, x, z, y - 0.06, heading, 1.05, 0.42, 0.62, BUSH);
                if (!low) {
                  const side = Math.floor(next / every) % 2 ? 1 : -1;
                  hedge(mb, x + Math.sin(heading) * 0.32, z + Math.cos(heading) * 0.32,
                    y + 0.3, heading, 0.39, 0.26, 0.34, side > 0 ? C(0xe98084) : C(0x97ba4c));
                }
              } else box(at(x, z), x, z, heading, 0.7, 0.55, y - 0.05, y + 0.45, BUSH);
            }
            next += every;
          }
          along += L;
        }
      }
    }
    for (const f of b.fills) {
      const y = (p: Pt): number => groundY(p[0], p[1]) + f.y - 0.012;
      const mb = at(f.l[0][0], f.l[0][1]);
      quad(mb, [f.l[0], y(f.l[0])], [f.l[1], y(f.l[1])], [f.r[1], y(f.r[1])], [f.r[0], y(f.r[0])], up(), TAR);
    }
    for (const n of b.noses) {
      // A striped board on a post, or a short yellow post on the small divider.
      const mb = at(n.x, n.z);
      const y = groundY(n.x, n.z) + n.y;
      const across = n.h + Math.PI / 2;
      if (n.tall) {
        box(mb, n.x, n.z, across, 0.1, 0.1, y - 0.1, y + 0.6, POLE);
        for (let k = 0; k < 4; k++) box(mb, n.x, n.z, across, 0.7, 0.08, y + 0.6 + k * 0.2, y + 0.8 + k * 0.2, k % 2 ? BLACK : YELLOW);
      } else {
        box(mb, n.x, n.z, across, 0.16, 0.16, y - 0.05, y + 0.45, YELLOW);
        box(mb, n.x, n.z, across, 0.17, 0.17, y + 0.45, y + 0.62, LAMP);
        box(mb, n.x, n.z, across, 0.16, 0.16, y + 0.62, y + 0.75, YELLOW);
      }
    }
    for (const l of b.lights) {
      const mb = at(l.x, l.z);
      const y = groundY(l.x, l.z) + l.y;
      box(mb, l.x, l.z, l.h, 0.2, 0.2, y, y + 9, POLE);
      box(mb, l.x, l.z, l.h + Math.PI / 2, 3.6, 0.12, y + 8.8, y + 9, POLE);
    }
    this.buildLamps(b.lights, quality.level === 'high');
    /* Flyover and bridge centre barriers. */
    for (const br of b.barriers) {
      for (let i = 1; i < br.pts.length; i++) {
        const [x0, z0] = br.pts[i - 1], [x1, z1] = br.pts[i];
        const L = Math.hypot(x1 - x0, z1 - z0);
        if (L < 0.01) continue;
        const h = Math.atan2(x1 - x0, z1 - z0);
        const mb = at(x0, z0);
        const y = Math.min(br.y[i - 1], br.y[i]);
        box(mb, (x0 + x1) / 2, (z0 + z1) / 2, h, L + 0.05, 0.55, y - 0.05, y + 0.8, CONCRETE);
      }
    }
    /* Footpaths: paving on top, a face down to the ground on the outside. */
    for (const f of b.footpaths) {
      const top = (p: Pt): number => groundY(p[0], p[1]) + f.y + 0.2;
      for (let i = 1; i < f.l.length; i++) {
        if (f.crossing && i % 2 === 0) continue;
        const mb = at(f.l[i][0], f.l[i][1]);
        const col = f.crossing ? LAMP : i % 2 ? PAVE_A : PAVE_B;
        quad(mb, [f.l[i - 1], top(f.l[i - 1])], [f.l[i], top(f.l[i])], [f.r[i], top(f.r[i])], [f.r[i - 1], top(f.r[i - 1])], up(), col);
        if (!f.crossing && f.y >= 0) face(mb, f.r[i - 1], f.r[i], (p) => groundY(p[0], p[1]), top, PAVE_B, f.l[i]);
      }
    }
    /* Zebra ends: a sloping concrete slab with yellow tiles people can feel underfoot. */
    for (const l of b.landings) {
      const mb = at(l.x, l.z), y = groundY(l.x, l.z);
      box(mb, l.x, l.z, l.h, 1.75, 3.4, y - 0.3, y + 0.375, C(0xa89d90));
      box(mb, l.x, l.z, l.h, 0.7, 3, y + 0.37, y + 0.39, YELLOW);
    }
    /* Junction islands: a raised green disc with a striped kerb. */
    for (const is of b.islands) {
      const r = is.ring;
      let cx = 0, cz = 0;
      for (const p of r) {
        cx += p[0];
        cz += p[1];
      }
      cx /= r.length;
      cz /= r.length;
      const mb = at(cx, cz);
      const y = (p: Pt): number => groundY(p[0], p[1]) + 0.32;
      const c = mb.vertex(cx, groundY(cx, cz) + 0.32, cz, 0, 1, 0, 0, 0, SOIL);
      for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length];
        const a = mb.vertex(p[0], y(p), p[1], 0, 1, 0, 0, 0, SOIL);
        const bb = mb.vertex(q[0], y(q), q[1], 0, 1, 0, 0, 0, SOIL);
        mb.tri(c, a, bb);
        face(mb, p, q, (pp) => groundY(pp[0], pp[1]), y, i % 2 ? YELLOW : BLACK, [cx, cz]);
      }
      if (is.splitter) {
        hedge(mb, cx, cz, groundY(cx, cz) + 0.3, 0, 0.86, 0.64, 0.58, BUSH);
        hedge(mb, cx, cz, groundY(cx, cz) + 0.59, 0, 0.47, 0.35, 0.32, C(0xe98084));
        for (let i = 0; i < r.length; i++) {
          const p = r[i], q = r[(i+1) % r.length];
          const edge = (a: Pt, t: number): V => {
            const x = a[0] + (cx - a[0]) * t, z = a[1] + (cz - a[1]) * t;
            return [[x,z], groundY(x,z) + 0.37];
          };
          const wide = (a: Pt): number => (is.bed ? Math.min(0.17, 0.25 / (Math.hypot(cx - a[0], cz - a[1]) || 1)) : 0.17);
          quad(mb, edge(p,0), edge(q,0), edge(q, wide(q)), edge(p, wide(p)), up(), PAVE_A);
        }
        continue;
      }
      if (is.garden) {
        rsGarden(mb, cx, cz, r);
        continue;
      }
      const size = Math.hypot(r[0][0] - cx, r[0][1] - cz);
      if (size < 3.5) hedge(mb, cx, cz, groundY(cx, cz) + 0.3, 0, 0.8, 0.7, 0.6, BUSH);
      else if (!low) for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const rad = Math.hypot(r[0][0] - cx, r[0][1] - cz) * 0.55;
        const x = cx + Math.sin(a) * rad, z = cz + Math.cos(a) * rad;
        box(mb, x, z, a, 0.8, 0.8, groundY(x, z) + 0.3, groundY(x, z) + 0.9, BUSH);
      }
    }
    /* Speed breakers: a low striped hump across the road. */
    for (const bp of b.bumps) {
      const mb = at(bp.x, bp.z);
      const n = Math.max(2, Math.round(bp.hw));
      for (let k = 0; k < n * 2; k++) {
        const t0 = -bp.hw + (k * bp.hw) / n, t1 = t0 + bp.hw / n;
        const tm = (t0 + t1) / 2;
        // Across the road is the right of the road heading: (-cos a, sin a).
        const x = bp.x - Math.cos(bp.a) * tm, z = bp.z + Math.sin(bp.a) * tm;
        const y = groundY(x, z) + 0.1;
        box(mb, x, z, bp.a, 1.2, bp.hw / n + 0.02, y - 0.05, y + 0.12, k % 2 ? YELLOW : BLACK);
      }
    }
    /* Station walls, bridge railings, stone edges by the water. */
    for (const w of b.stationWalls) {
      for (let i = 1; i < w.length; i++) {
        const [x0, z0] = w[i - 1], [x1, z1] = w[i];
        const L = Math.hypot(x1 - x0, z1 - z0);
        if (L < 0.01) continue;
        const x = (x0 + x1) / 2, z = (z0 + z1) / 2, h = Math.atan2(x1 - x0, z1 - z0);
        const g = Math.min(groundY(x0, z0), groundY(x1, z1));
        box(at(x, z), x, z, h, L + 0.05, 0.25, g - 0.3, g + 2.2, WALL);
        box(at(x, z), x, z, h, L + 0.05, 0.32, g + 2.2, g + 2.35, WALL_CAP);
      }
    }
    for (const { a, b: end, h, fence } of b.compoundWalls) {
      const x = (a[0] + end[0]) / 2, z = (a[1] + end[1]) / 2;
      const heading = Math.atan2(end[0] - a[0], end[1] - a[1]);
      const length = Math.hypot(end[0] - a[0], end[1] - a[1]);
      const bottom = Math.min(groundY(...a), groundY(...end));
      const top = Math.max(groundY(...a), groundY(...end)) + h;
      const mb = at(x, z);
      if (fence) {
        box(mb, x, z, heading, length + 0.03, 0.14, bottom - 0.18, bottom + 0.28, WALL);
        for (const y of [bottom + 0.38, top - 0.1]) box(mb, x, z, heading, length + 0.03, 0.06, y, y + 0.08, STEEL);
        const posts = Math.max(2, Math.ceil(length / (low ? 1.35 : 0.8)));
        for (let i = 0; i < posts; i++) {
          const t = i / posts;
          box(mb, a[0] + (end[0] - a[0]) * t, a[1] + (end[1] - a[1]) * t, heading, 0.1, 0.1, bottom, top, STEEL);
        }
      } else {
        box(mb, x, z, heading, length + 0.04, 0.26, bottom - 0.24, top - 0.12, WALL);
        box(mb, x, z, heading, length + 0.04, 0.32, top - 0.12, top, WALL_CAP);
      }
    }
    for (const rl of b.bridgeRails) {
      for (let i = 1; i < rl.pts.length; i++) {
        const [x0, z0] = rl.pts[i - 1], [x1, z1] = rl.pts[i];
        const L = Math.hypot(x1 - x0, z1 - z0);
        if (L < 0.01) continue;
        const x = (x0 + x1) / 2, z = (z0 + z1) / 2, h = Math.atan2(x1 - x0, z1 - z0);
        const y = (rl.y[i - 1] + rl.y[i]) / 2;
        const mb = at(x, z);
        box(mb, x, z, h, L + 0.02, 0.08, y + 0.85, y + 0.95, STEEL);
        box(mb, x, z, h, L + 0.02, 0.06, y + 0.45, y + 0.52, STEEL);
        const posts = Math.max(1, Math.round(L / 2.5));
        for (let k = 0; k < posts; k++) {
          const t = k / posts;
          box(mb, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, h, 0.1, 0.1, y - 0.05, y + 0.95, STEEL);
        }
      }
    }
    for (const [a, c] of b.stoneEdges) {
      const x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2;
      const dx = c[0] - a[0], dz = c[1] - a[1], length = Math.hypot(dx, dz);
      if (length < 0.01) continue;
      const nx = -dz / length, nz = dx / length, mb = at(x, z);
      const edge = (p: Pt, side: number, h: number): V =>
        [[p[0] + nx * side * 0.2, p[1] + nz * side * 0.2], groundY(...p) + h];
      for (const side of [-1, 1]) {
        quad(mb, edge(a, side, -0.4), edge(c, side, -0.4), edge(c, side, 0.8), edge(a, side, 0.8),
          [nx * side, 0, nz * side], STONE);
      }
      quad(mb, edge(a, -1, 0.8), edge(c, -1, 0.8), edge(c, 1, 0.8), edge(a, 1, 0.8), up(), STONE);
      for (const [p, sign] of [[a, -1], [c, 1]] as const) {
        quad(mb, edge(p, -1, -0.4), edge(p, 1, -0.4), edge(p, 1, 0.8), edge(p, -1, 0.8),
          [dx * sign / length, 0, dz * sign / length], STONE);
      }
    }
    /* Embankments: an earth mound along the river. */
    for (const [a, c] of b.bunds) {
      const mb = at(a[0], a[1]);
      const dx = c[0] - a[0], dz = c[1] - a[1];
      const L = Math.hypot(dx, dz) || 1;
      const nx = -dz / L, nz = dx / L;
      const prof: [number, number][] = [[-2.6, 0], [-1.1, 0.9], [1.1, 0.9], [2.6, 0]];
      for (let k = 1; k < prof.length; k++) {
        const [o0, h0] = prof[k - 1], [o1, h1] = prof[k];
        const p = (pt: Pt, o: number, hh: number): [Pt, number] => {
          const xx = pt[0] + nx * o, zz = pt[1] + nz * o;
          return [[xx, zz], groundY(xx, zz) + hh - 0.05];
        };
        quad(mb, p(a, o0, h0), p(c, o0, h0), p(c, o1, h1), p(a, o1, h1), up(), k === 2 ? EARTH : EARTH_SIDE);
      }
    }
    /* Ghats: stone steps down to the water, with two small pillars. */
    for (const gh of b.ghats) {
      const mb = at(gh.x, gh.z);
      const ux = Math.sin(gh.a), uz = Math.cos(gh.a); // towards the water
      const g = groundY(gh.x, gh.z);
      for (let k = 0; k < 6; k++) {
        const x = gh.x + ux * (k * 0.8 + 0.4), z = gh.z + uz * (k * 0.8 + 0.4);
        box(mb, x, z, gh.a, 0.85, 12, g - 0.3 * (k + 1) - 1.2, g - 0.3 * k + 0.05, GHAT);
      }
      for (const s of [-6.3, 6.3]) {
        const x = gh.x - uz * s, z = gh.z + ux * s;
        box(mb, x, z, gh.a, 0.6, 0.6, g, g + 1.6, GHAT);
      }
    }
    /* Road works: a dug patch; checkpost booths. */
    for (const w of b.works) {
      const mb = at(w[0][0], w[0][1]);
      const y = (p: Pt): number => groundY(p[0], p[1]) + 0.19;
      quad(mb, [w[0], y(w[0])], [w[1], y(w[1])], [w[2], y(w[2])], [w[3], y(w[3])], up(), DUG);
    }
    for (const bt of b.booths) {
      const mb = at(bt.x, bt.z);
      const g = groundY(bt.x, bt.z);
      box(mb, bt.x, bt.z, bt.a, BOOTH_SIZE, BOOTH_SIZE, g, g + 2.3, BOOTH);
      box(mb, bt.x, bt.z, bt.a, 2.4, 2.4, g + 2.3, g + 2.5, BOOTH_ROOF);
    }

    const mat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: dividerAtlas() }), 'wall');
    for (const mb of chunks.values()) if (!mb.empty) this.group.add(new THREE.Mesh(mb.build(), mat));
    this.buildBreakables(b.breakables);
  }

  /* ---------- breakable pieces ---------- */

  private buildBreakables(items: readonly BreakItem[]): void {
    const geos: Record<BreakKind, THREE.BufferGeometry> = {
      // Flat double-sided panels keep these cheap: 8 triangles each.
      rail: panelGeo([
        { kind: 'post', z: -1.95, y0: 0, y1: 1.0, w: 0.08, col: 0x9aa0a6 },
        { kind: 'bar', y0: 0.5, y1: 0.6, len: 4, col: 0xc9ced3 },
        { kind: 'bar', y0: 0.9, y1: 1.0, len: 4, col: 0xc9ced3 },
      ]),
      divider: panelGeo([
        { kind: 'post', z: -1.95, y0: 0, y1: 0.85, w: 0.12, col: 0xf4f1ea },
        { kind: 'post', z: 0, y0: 0, y1: 0.85, w: 0.12, col: 0xf4f1ea },
        { kind: 'bar', y0: 0.2, y1: 0.4, len: 4, col: 0x1f7a5c },
        { kind: 'bar', y0: 0.56, y1: 0.76, len: 4, col: 0xf2b32d },
      ]),
      fence: panelGeo([
        { kind: 'post', z: -1.95, y0: -0.1, y1: 1.8, w: 0.2, col: 0xb9b2a6 },
        { kind: 'bar', y0: 0.25, y1: 1.65, len: 3.9, col: 0x7f8f86 },
      ]),
      barrier: pieceGeo([
        [0.35, 0.3, 1.4, 0, 0.25, 0, 0xe2571e],
        [0.36, 0.25, 1.42, 0, 0.52, 0, 0xf4f1ea],
        [0.35, 0.3, 1.4, 0, 0.8, 0, 0xe2571e],
        [0.7, 0.1, 0.3, 0, 0.05, -0.55, 0x333333],
        [0.7, 0.1, 0.3, 0, 0.05, 0.55, 0x333333],
      ]),
      cone: (() => {
        const cone = paint(new THREE.ConeGeometry(0.22, 0.7, 8).translate(0, 0.35, 0), 0xf26a1b);
        const band = paint(new THREE.CylinderGeometry(0.15, 0.17, 0.1, 8).translate(0, 0.38, 0), 0xf4f1ea);
        const foot = paint(new THREE.BoxGeometry(0.45, 0.05, 0.45).translate(0, 0.025, 0), 0x222222);
        const g = mergeGeometries([cone, band, foot]);
        if (!g) throw new Error('Could not build the cone');
        return g;
      })(),
    };
    const nominal: Record<BreakKind, number> = { rail: 4, divider: 4, fence: 4, barrier: 1.4, cone: 1 };
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const groups = new Map<string, BreakItem[]>();
    for (const it of items) {
      const k = `${it.kind}:${Math.floor(it.x / CHUNK)},${Math.floor(it.z / CHUNK)}`;
      let l = groups.get(k);
      if (!l) groups.set(k, (l = []));
      l.push(it);
    }
    for (const [k, list] of groups) {
      const kind = k.split(':')[0] as BreakKind;
      const mesh = new THREE.InstancedMesh(geos[kind], mat, list.length);
      list.forEach((it, i) => {
        this.slots[it.id] = { mesh, i, item: it };
        mesh.setMatrixAt(i, this.pose(it, nominal[kind], false));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
    }
    this.nominal = nominal;
  }

  private nominal: Record<BreakKind, number> = { rail: 4, divider: 4, fence: 4, barrier: 1.4, cone: 1 };

  /** Standing, or lying broken beside where it stood. */
  private pose(it: BreakItem, nominal: number, broken: boolean): THREE.Matrix4 {
    const scale = it.kind === 'cone' || it.kind === 'barrier' ? 1 : it.len / nominal;
    this.s.set(1, 1, scale);
    // Seeded by id so every screen shows the same wreck.
    const r = ((it.id * 2654435761) % 1000) / 1000;
    if (!broken) {
      this.e.set(0, it.a, 0);
      this.v.set(it.x, it.y, it.z);
    } else if (it.kind === 'rail' || it.kind === 'divider' || it.kind === 'fence') {
      this.e.set(0, it.a + (r - 0.5) * 0.4, (r < 0.5 ? 1 : -1) * 1.45);
      this.v.set(it.x, it.y - 0.1, it.z);
    } else {
      // Knocked away: a couple of metres off, lying on its side.
      const ang = r * Math.PI * 2;
      const away = it.kind === 'cone' ? 2.5 : 1.8;
      const x = it.x + Math.sin(ang) * away, z = it.z + Math.cos(ang) * away;
      this.e.set(Math.PI / 2, it.a + r * 3, 0);
      this.v.set(x, Math.max(it.y - 0.2, groundY(x, z)) + 0.15, z);
    }
    this.q.setFromEuler(this.e);
    return this.m.compose(this.v, this.q, this.s);
  }

  /** Show pieces that broke or were fixed. */
  /** Day and night: 0 = lamps off (day) .. 1 = full night glow. */
  setLamps(k: number): void {
    const g = Math.round(k * 100) / 100;
    const bright = 1 + (lampBoost(4) - 1) * g;
    if (g === this.glow && bright === this.bright) return;
    this.glow = g;
    this.bright = bright;
    this.lampMat.color.setHex(LAMP_DAY).lerp(LAMP_NIGHT, g).multiplyScalar(bright);
    this.poolMat.opacity = POOL_OPACITY * g;
    if (this.pools) this.pools.visible = g > 0.02;
    if (this.halos) setGlow(this.halos, g * 0.8);
  }

  /** Lamp heads, two per pole, in one instanced mesh; the pools under them in another. */
  private buildLamps(lights: readonly { x: number; z: number; y: number; h: number }[], fine: boolean): void {
    if (!lights.length) return;
    const head = new THREE.BoxGeometry(0.3, 0.25, 0.6);
    const heads = new THREE.InstancedMesh(head, this.lampMat, lights.length * 2);
    heads.name = 'street lamps';
    const pool = new THREE.RingGeometry(0, POOL_R, 18, fine ? 5 : 1).rotateX(-Math.PI / 2);
    // Bright in the middle, nothing at the rim: a soft pool with no texture.
    const pos = pool.attributes.position;
    const cols: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i)) / POOL_R;
      // Fine: falls off like real light, with the square of the distance to the lamp, eased to nothing at the rim.
      const k = fine ? (1 / (1 + 6 * r * r)) * (1 - r * r) : Math.max(0, 1 - r) ** 1.5;
      cols.push(1 * k, 0.72 * k, 0.38 * k);
    }
    pool.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const pools = new THREE.InstancedMesh(pool, this.poolMat, lights.length);
    pools.name = 'street light pools';
    pools.renderOrder = 1;
    pools.visible = false;
    const m = this.m, q = this.q, v = this.v, one = this.s.set(1, 1, 1);
    const bulbs = this.bulbs;
    const lie = new THREE.Quaternion(), slope = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    lights.forEach((l, i) => {
      const y = groundY(l.x, l.z) + l.y;
      q.setFromEuler(this.e.set(0, l.h, 0));
      const ux = Math.sin(l.h), uz = Math.cos(l.h);
      [-1.75, 1.75].forEach((s, k) => {
        bulbs.push({ x: l.x - uz * s, y: y + 8.6, z: l.z + ux * s });
        heads.setMatrixAt(i * 2 + k, m.compose(v.set(l.x - uz * s, y + 8.725, l.z + ux * s), q, one));
      });
      // Lies on the ground: a level pool sank into any road with a slope, with a hard edge.
      const D = POOL_R * 0.7;
      const rx = (groundY(l.x + D, l.z) - groundY(l.x - D, l.z)) / (2 * D), rz = (groundY(l.x, l.z + D) - groundY(l.x, l.z - D)) / (2 * D);
      lie.setFromUnitVectors(up, slope.set(-rx, 1, -rz).normalize());
      const mid = (groundY(l.x + D, l.z) + groundY(l.x - D, l.z) + groundY(l.x, l.z + D) + groundY(l.x, l.z - D)) / 4 + l.y;
      pools.setMatrixAt(i, m.compose(v.set(l.x, Math.max(y, mid) + 0.26, l.z), lie, one));
    });
    heads.computeBoundingSphere();
    pools.computeBoundingSphere();
    this.halos = glowPoints(bulbs, 5, 0xffc46a);
    this.halos.name = 'street lamp glow';
    this.group.add(heads, pools, this.halos);
    this.pools = pools;
  }

  update(): void {
    const ids = this.world.drainChanges();
    if (!ids.length) return;
    const touched = new Set<THREE.InstancedMesh>();
    for (const id of ids) {
      const slot = this.slots[id];
      if (!slot) continue;
      slot.mesh.setMatrixAt(slot.i, this.pose(slot.item, this.nominal[slot.item.kind], !!this.world.broken[id]));
      touched.add(slot.mesh);
    }
    for (const m of touched) m.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- geometry helpers ---------- */

type V = [Pt, number];

function quad(mb: SolidMeshBuilder, a: V, b: V, c: V, d: V, n: [number, number, number], col: THREE.Color): void {
  const i0 = mb.vertex(a[0][0], a[1], a[0][1], n[0], n[1], n[2], 0, 0, col);
  const i1 = mb.vertex(b[0][0], b[1], b[0][1], n[0], n[1], n[2], 0, 0, col);
  const i2 = mb.vertex(c[0][0], c[1], c[0][1], n[0], n[1], n[2], 0, 0, col);
  const i3 = mb.vertex(d[0][0], d[1], d[0][1], n[0], n[1], n[2], 0, 0, col);
  mb.tri(i0, i1, i2);
  mb.tri(i0, i2, i3);
}

/** A vertical face from p to q between bottom(p) and top(p), facing away from `inside`. */
function face(mb: SolidMeshBuilder, p: Pt, q: Pt, bottom: (p: Pt) => number, top: (p: Pt) => number, col: THREE.Color, inside: Pt): void {
  const dx = q[0] - p[0], dz = q[1] - p[1];
  const l = Math.hypot(dx, dz) || 1;
  let nx = -dz / l, nz = dx / l;
  if ((inside[0] - p[0]) * nx + (inside[1] - p[1]) * nz > 0) {
    nx = -nx;
    nz = -nz;
  }
  quad(mb, [p, bottom(p)], [q, bottom(q)], [q, top(q)], [p, top(p)], [nx, 0, nz], col);
}

// Keep an unpainted white row for the rest of the shared border geometry.
function dividerAtlas(): THREE.DataTexture {
  const w = 256, h = 256;
  const data = new Uint8Array(w * h * 4);
  const palette = [0xd9574b, 0x18889a, 0xe4ac35, 0x374b57, 0x6c9153, 0xbc5878];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = (y % 64) / 64;
    let rgb = 0xffffff;
    if (y >= 192) {
      const a = 4 * u, b = v * 1.5 - 0.25;
      const dx = Math.abs(a - Math.round(a)), dy = Math.abs(b - Math.round(b));
      const d = Math.hypot(dx - 0.23, dy - 0.23);
      rgb = Math.hypot(dx, dy) < 0.09 ? 0x254868 :
        d < 0.198 ? palette[(Math.round(a) + 2 * Math.round(b)) % 4] : 0xfff1ce;
    } else if (y >= 128) {
      const a = 3 * u, line = Math.abs(2 * (a % 1) - 1);
      rgb = Math.abs(v - line) < 0.046 ? 0xfff4dc : palette[Math.floor(a) * 2 + (v > line ? 1 : 0)];
    } else if (y >= 64) {
      rgb = u < 0.5 ? 0x333640 : 0xf6ad3e;
      if (u % 0.5 < 0.012) rgb = 0x443e38;
    }
    if (y >= 128 && (v < 0.15 || v > 0.85)) rgb = v < 0.15 ? 0xffe8ba : 0xfcb940;
    data.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], (y * w + x) * 4);
  }
  const atlas = new THREE.DataTexture(data, w, h);
  atlas.wrapS = THREE.RepeatWrapping;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}

function decoratedDivider(at: (x: number, z: number) => SolidMeshBuilder, md: Median,
  base: (p: Pt) => number, h: number): void {
  const { l, r, finish } = md;
  const row = finish === 'flowers' ? 3 : finish === 'triangles' ? 2 : 1;
  const white = C(0xffffff);
  const crown = (p: Pt, q: Pt): Pt => {
    const t = Math.min(0.18, 0.1 / (Math.hypot(p[0] - q[0], p[1] - q[1]) || 1));
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  const top = (p: Pt) => base(p) + h;
  let u = 0;
  for (let i = 1; i < l.length; i++) {
    const mb = at(...l[i]);
    const len = Math.hypot(l[i][0] - l[i-1][0], l[i][1] - l[i-1][1]);
    const end = u + len / (row === 1 ? 2.7 : 2);
    for (const [edge, other] of [[l, r], [r, l]]) {
      const a = edge[i-1], b = edge[i];
      const p = crown(a, other[i-1]), q = crown(b, other[i]);
      const dx = a[0] - p[0], dz = a[1] - p[1], d = Math.hypot(dx, dz) || 1;
      const vertex = (pt: Pt, y: number, s: number, v: number) =>
        mb.vertex(pt[0], y, pt[1], dx / d, 0, dz / d, s, (row + v) / 4, white);
      const a0 = vertex(a, base(a), u, 0.06), a1 = vertex(p, top(p), u, 0.94);
      const b0 = vertex(b, base(b), end, 0.06), b1 = vertex(q, top(q), end, 0.94);
      mb.tri(a0, b0, a1);
      mb.tri(b0, b1, a1);
    }
    const a = crown(l[i-1], r[i-1]), b = crown(l[i], r[i]);
    const p = crown(r[i-1], l[i-1]), q = crown(r[i], l[i]);
    const cap = (s: Pt, t: Pt, f: number): V => {
      const w = Math.hypot(s[0] - t[0], s[1] - t[1]);
      const k = f * Math.min(0.25, 0.13 / (w || 1));
      return [[s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k], top(s) * (1 - k) + top(t) * k];
    };
    if (row !== 1) {
      quad(mb, cap(a,p,0), cap(b,q,0), cap(b,q,1), cap(a,p,1), up(), YELLOW);
      quad(mb, cap(p,a,0), cap(q,b,0), cap(q,b,1), cap(p,a,1), up(), YELLOW);
      quad(mb, cap(a,p,1), cap(b,q,1), cap(q,b,1), cap(p,a,1), up(), SOIL);
    } else quad(mb, [a, top(a)], [b, top(b)], [q, top(q)], [p, top(p)], up(), md.planter ? SOIL : CONCRETE);
    if (i === 1) quad(mb, [l[0], base(l[0])], [a, top(a)], [p, top(p)], [r[0], base(r[0])],
      [(a[0]-b[0])/(len || 1), 0, (a[1]-b[1])/(len || 1)], YELLOW);
    if (i === l.length - 1) quad(mb, [l[i], base(l[i])], [b, top(b)], [q, top(q)], [r[i], base(r[i])],
      [(b[0]-a[0])/(len || 1), 0, (b[1]-a[1])/(len || 1)], YELLOW);
    u = end;
  }
}

// A faceted shrub in the existing border batch.
function hedge(mb: SolidMeshBuilder, x: number, z: number, y: number, h: number,
  length: number, radius: number, height: number, colour: THREE.Color): void {
  const peak = mb.vertex(x, y + height, z, 0, 1, 0, 0, 0, colour);
  const rim: number[] = [], foot: number[] = [];
  for (let k = 0; k < 6; k++) {
    const angle = k * Math.PI / 3, u = Math.cos(angle) * length, v = Math.sin(angle) * radius;
    const dx = u * Math.sin(h) + v * Math.cos(h), dz = u * Math.cos(h) - v * Math.sin(h);
    const nx = dx / Math.hypot(dx, dz), nz = dz / Math.hypot(dx, dz);
    rim.push(mb.vertex(x + dx, y + height * 0.55, z + dz, nx, 0.6, nz, 0, 0, colour));
    foot.push(mb.vertex(x + dx * 0.8, y, z + dz * 0.8, nx, 0, nz, 0, 0, colour));
  }
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    mb.tri(peak, rim[i], rim[j]);
    mb.tri(foot[i], foot[j], rim[i]);
    mb.tri(foot[j], rim[j], rim[i]);
  }
}

// Concentric stone coping, blue centre and four paths aligned to the planted circle.
function rsGarden(mb: SolidMeshBuilder, x: number, z: number, ring: Pt[]): void {
  const stone = C(0xe9cd94), water = C(0x3295a8), grass = C(0x6c9743);
  const at = (i: number, scale: number): V => {
    const p = ring[i % ring.length];
    const a = x + (p[0] - x) * scale, b = z + (p[1] - z) * scale;
    return [[a, b], groundY(a, b) + 0.36];
  };
  for (let i = 0; i < ring.length; i++) {
    for (const [from, to, colour] of [[0, 0.21, water], [0.21, 0.28, stone],
      [0.28, 0.92, i % 8 === 0 ? stone : grass], [0.92, 1, stone]] as const) {
      quad(mb, at(i, from), at(i + 1, from), at(i + 1, to), at(i, to), up(), colour);
    }
    if (i % 4 === 2) {
      const [[u, v], y] = at(i, 0.68);
      hedge(mb, u, v, y, i * Math.PI / 16, 1.05, 0.78, 0.7, BUSH);
      hedge(mb, u, v, y + 0.42, i * Math.PI / 16, 0.6, 0.46, 0.35, C(0xff9755));
    }
  }
}

/** A raised band between two edge lines: striped sides (black and yellow every metre) and a top. */
function band(at: (x: number, z: number) => SolidMeshBuilder, l: Pt[], r: Pt[], base: (p: Pt) => number, h: number, topCol: THREE.Color, striped: boolean): void {
  let along = 0;
  for (let i = 1; i < l.length && i < r.length; i++) {
    const mb = at(l[i][0], l[i][1]);
    const top = (p: Pt): number => base(p) + h;
    quad(mb, [l[i - 1], top(l[i - 1])], [l[i], top(l[i])], [r[i], top(r[i])], [r[i - 1], top(r[i - 1])], up(), topCol);
    // Sides in 2 m pieces of alternating colour.
    for (const [E, other] of [[l, r], [r, l]] as const) {
      const a = E[i - 1], b = E[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // Low quality: one face per segment, alternating colours, instead of a stripe every 2 m.
      const n = striped ? Math.max(1, Math.round(L / 2)) : 1;
      for (let k = 0; k < n; k++) {
        const p: Pt = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        const q: Pt = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n];
        face(mb, p, q, base, top, (striped ? Math.floor(along / 2 + k) : i) % 2 ? YELLOW : BLACK, other[i]);
      }
    }
    along += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
  }
}

/** An upright box: w along heading h (forward = (sin h, cos h)), d across, from y0 to y1. */
function box(mb: SolidMeshBuilder, x: number, z: number, h: number, w: number, d: number, y0: number, y1: number, col: THREE.Color): void {
  const ux = Math.sin(h) * (w / 2), uz = Math.cos(h) * (w / 2);
  const nx = -Math.cos(h) * (d / 2), nz = Math.sin(h) * (d / 2);
  const c: Pt[] = [
    [x - ux - nx, z - uz - nz],
    [x + ux - nx, z + uz - nz],
    [x + ux + nx, z + uz + nz],
    [x - ux + nx, z - uz + nz],
  ];
  quad(mb, [c[0], y1], [c[1], y1], [c[2], y1], [c[3], y1], up(), col);
  for (let k = 0; k < 4; k++) {
    const p = c[k], q = c[(k + 1) % 4];
    face(mb, p, q, () => y0, () => y1, col, [x, z]);
  }
}

function paint(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  if (ng !== g) g.dispose();
  ng.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = ng.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
  ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return ng;
}

/** Boxes [w, h, d, x, y, z, colour] merged into one geometry (local z along the piece). */
function pieceGeo(parts: [number, number, number, number, number, number, number][]): THREE.BufferGeometry {
  const g = mergeGeometries(parts.map(([w, h, d, x, y, z, col]) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col)));
  if (!g) throw new Error('Could not build a breakable piece');
  return g;
}

type PanelPart = { kind: 'post'; z: number; y0: number; y1: number; w: number; col: number } | { kind: 'bar'; y0: number; y1: number; len: number; col: number };

/** Flat parts for a railing or fence piece: posts as two crossed quads, bars as one quad (local z along the piece). */
function panelGeo(parts: PanelPart[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const q = (a: number[], b: number[], cc: number[], d: number[], n: number[]): void => {
    for (const v of [a, b, cc, a, cc, d]) {
      pos.push(v[0], v[1], v[2]);
      nor.push(n[0], n[1], n[2]);
      col.push(c.r, c.g, c.b);
    }
  };
  for (const p of parts) {
    c.setHex(p.col);
    if (p.kind === 'post') {
      const h = p.w / 2;
      q([-h, p.y0, p.z], [h, p.y0, p.z], [h, p.y1, p.z], [-h, p.y1, p.z], [0, 0, 1]);
      q([0, p.y0, p.z - h], [0, p.y0, p.z + h], [0, p.y1, p.z + h], [0, p.y1, p.z - h], [1, 0, 0]);
    } else {
      const h = p.len / 2;
      q([0, p.y0, -h], [0, p.y0, h], [0, p.y1, h], [0, p.y1, -h], [1, 0, 0]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
