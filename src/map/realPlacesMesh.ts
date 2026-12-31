import * as THREE from 'three';
import { surface } from '../world/surfaces';
import type { MapData } from './types';
import { FlatMeshBuilder, SolidMeshBuilder, drapePolygon } from './meshBuilder';
import { groundY } from './terrain';
import { roadInBox } from './waterways';
import type { QualitySettings } from '../world/quality';
import { lampBoost } from '../world/hdr';
import { bake, shape } from './villasMesh';
import { CAROUSEL, SIGNS, WHEEL, hasPlaces, placePlans } from './realPlaces';

// Draws the real places round the fort (plans in realPlaces.ts): for each place one mesh for what is
// painted and one for its ground, so the ones out of view are skipped; one mesh for all the name
// boards and one for the lamps. The giant wheel and the carousel turn, only when you are near.

const LAMP_DAY = new THREE.Color(0.86, 0.86, 0.84), LAMP_NIGHT = new THREE.Color(1, 1, 1);
/** The rides are drawn and turn within this distance (m). */
const RIDES_M = 420;
/** A round of the wheel and of the carousel (s). */
const WHEEL_S = 48, CAROUSEL_S = 14;
const FUN = [0xc8402f, 0xf2b93b, 0x2f78b7, 0x3f9a58, 0xd9608f] as const;

export class RealPlaceMeshes extends THREE.Group {
  private readonly lamp = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly glass = new THREE.MeshLambertMaterial({ color: 0x3a6074, emissive: 0xffc36b, emissiveIntensity: 0 });
  private readonly paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall');
  private wheel: THREE.Mesh | null = null;
  private cabins: THREE.InstancedMesh | null = null;
  private carousel: THREE.Mesh | null = null;
  private readonly m = new THREE.Matrix4();

  constructor(map: MapData, quality: QualitySettings) {
    super();
    this.name = 'real places';
    if (!hasPlaces(map)) return;
    const low = quality.level === 'low';
    const lamps = new SolidMeshBuilder(), glass = new SolidMeshBuilder(), signs = new SolidMeshBuilder();
    const ground = surface(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'wall');
    const place = new THREE.Matrix4(), colour = new THREE.Color(), white = new THREE.Color(0xffffff);
    const onRoad = roadInBox(map);
    for (const { id, parts, plates, patches } of placePlans(map)) {
      const solid = new SolidMeshBuilder(), flat = new FlatMeshBuilder();
      for (const q of parts) {
        if (q.fine && low) continue;
        const under = q.y0 < groundY(q.u, q.v) + 0.1;
        bake(q.mat === 'lamp' ? lamps : q.mat === 'glass' ? glass : solid, shape(q, low), place.makeRotationY(q.rot).setPosition(q.u, q.y0, q.v), colour.setHex(q.c), (n) => (q.out ? n.x * q.out[0] + n.z * q.out[1] > -0.9 : !(under && n.y < -0.9)));
      }
      for (const { ring, c, lift } of patches) drapePolygon(() => flat, ring, [], (x, z) => groundY(x, z) + lift, colour.setHex(c), 6, 0.02, onRoad);
      for (const p of plates) {
        const sx = Math.cos(p.rot), sz = -Math.sin(p.rot), nx = Math.sin(p.rot), nz = Math.cos(p.rot);
        const v = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([s, t]) =>
          signs.vertex(p.u + (sx * s * p.w) / 2, p.y + (t * p.h) / 2, p.v + (sz * s * p.w) / 2, nx, 0, nz, (s + 1) / 2, 1 - (p.text + (1 - t) / 2) / SIGNS.length, white));
        signs.tri(v[0], v[1], v[2]);
        signs.tri(v[0], v[2], v[3]);
      }
      if (!solid.empty) this.add(named(new THREE.Mesh(solid.build(), this.paint), `place ${id}`));
      if (!flat.empty) this.add(named(new THREE.Mesh(flat.build(), ground), `place ground ${id}`));
    }
    this.add(named(new THREE.Mesh(lamps.build(), this.lamp), 'place lamps'));
    this.add(named(new THREE.Mesh(glass.build(), this.glass), 'place windows'));
    this.add(named(new THREE.Mesh(signs.build(), new THREE.MeshBasicMaterial({ map: signPicture() })), 'place signs'));
    this.rides(low);
  }

  /** The turning parts, each round its own middle. */
  private rides(low: boolean): void {
    const at = new THREE.Matrix4(), c = new THREE.Color();
    const { r, cabins: n } = WHEEL;
    const rim = new SolidMeshBuilder();
    const bar = (len: number, thick: number, turn: number, out: number, z: number, hex: number): void =>
      bake(rim, new THREE.BoxGeometry(len, thick, thick).translate(0, out, z), at.makeRotationZ(turn), c.setHex(hex));
    for (const z of [-0.9, 0.9]) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      bar(0.16, 0.16, a, 0, z, 0xf0ece0);
      bake(rim, new THREE.BoxGeometry(0.16, r, 0.12).translate(0, r / 2, z), at.makeRotationZ(a), c.setHex(0xf0ece0));
      bar(2 * r * Math.sin(Math.PI / n) + 0.1, 0.26, a + Math.PI / n, r * Math.cos(Math.PI / n), z, FUN[i % 5]);
      if (!low) bar(r * 0.6 * 2 * Math.sin(Math.PI / n), 0.12, a + Math.PI / n, r * 0.6 * Math.cos(Math.PI / n), z, 0x5a5f68);
    }
    for (let i = 0; i < n; i++) bake(rim, new THREE.BoxGeometry(0.14, 0.14, 1.9).translate(0, r, 0), at.makeRotationZ((i / n) * Math.PI * 2), c.setHex(0x5a5f68));
    this.wheel = this.turning(new THREE.Mesh(rim.build(), this.paint), 'giant wheel');

    const cab = new SolidMeshBuilder(), white = c.clone().setHex(0xffffff);
    bake(cab, new THREE.BoxGeometry(1.5, 0.75, 1.3).translate(0, -1.75, 0), at.identity(), white);
    for (const s of [-0.66, 0.66]) bake(cab, new THREE.BoxGeometry(0.08, 1.2, 0.08).translate(s, -0.8, 0), at.identity(), white);
    bake(cab, new THREE.ConeGeometry(1.15, 0.5, 6).translate(0, 0, 0), at.identity(), white);
    const cabins = new THREE.InstancedMesh(cab.build(), this.paint, n);
    for (let i = 0; i < n; i++) cabins.setColorAt(i, c.setHex(FUN[i % 5]));
    this.cabins = this.turning(cabins, 'giant wheel cabins');

    const car = new SolidMeshBuilder(), R = CAROUSEL.r;
    const put = (g: THREE.BufferGeometry, hex: number): void => bake(car, g, at.identity(), c.setHex(hex));
    put(new THREE.CylinderGeometry(R, R, 0.12, 14).translate(0, 0.52, 0), 0xf0ece0);
    for (let i = 0; i < 10; i++) {
      // The roof in coloured slices.
      const g = new THREE.ConeGeometry(R + 0.5, 1.5, 1, 1, true, (i / 10) * Math.PI * 2, Math.PI / 5).translate(0, 4.35, 0);
      put(g, i % 2 ? 0xf0ece0 : FUN[(i / 2) % 5]);
    }
    put(new THREE.CylinderGeometry(R + 0.5, R + 0.5, 0.35, 10).translate(0, 3.5, 0), 0xf2b93b);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, up = i % 2 ? 0.35 : 0;
      const horse = (g: THREE.BufferGeometry, hex: number): void => put(g.rotateY(a + Math.PI / 2).translate(Math.sin(a) * R * 0.72, 0, Math.cos(a) * R * 0.72), hex);
      horse(new THREE.CylinderGeometry(0.05, 0.05, 3, 5).translate(0, 2, 0), 0xe8c25a);
      horse(new THREE.BoxGeometry(0.4, 0.5, 1.2).translate(0, 1.35 + up, 0), FUN[i % 5]);
      horse(new THREE.BoxGeometry(0.28, 0.8, 0.35).translate(0, 1.85 + up, 0.6), FUN[i % 5]);
      horse(new THREE.BoxGeometry(0.26, 0.3, 0.55).translate(0, 2.15 + up, 0.8), 0xf0ece0);
      if (!low) for (const [x, z] of [[-0.13, 0.4], [0.13, 0.4], [-0.13, -0.4], [0.13, -0.4]]) horse(new THREE.BoxGeometry(0.1, 0.5, 0.1).translate(x, 0.9 + up, z), 0xf0ece0);
    }
    this.carousel = this.turning(new THREE.Mesh(car.build(), this.paint), 'carousel');
  }

  /** Added so that FogCull leaves it alone: it moves, and update() hides it when far. */
  private turning<T extends THREE.Mesh>(m: T, name: string): T {
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    this.add(named(m, name));
    return m;
  }

  /** Once a frame. */
  update(camera: THREE.Camera, now: number): void {
    const { wheel, cabins, carousel } = this;
    if (!wheel || !cabins || !carousel) return;
    const near = (x: number, z: number): boolean => Math.hypot(camera.position.x - x, camera.position.z - z) < RIDES_M;
    wheel.visible = cabins.visible = near(WHEEL.x, WHEEL.z);
    if (wheel.visible) {
      const h = (WHEEL.deg * Math.PI) / 180, a = (now / 1000 / WHEEL_S) * Math.PI * 2, y = groundY(WHEEL.x, WHEEL.z) + WHEEL.hub;
      wheel.matrix.makeRotationY(h).multiply(this.m.makeRotationZ(a)).setPosition(WHEEL.x, y, WHEEL.z);
      wheel.matrixWorldNeedsUpdate = true;
      for (let i = 0; i < WHEEL.cabins; i++) {
        const t = a + (i / WHEEL.cabins) * Math.PI * 2, s = -Math.sin(t) * WHEEL.r;
        cabins.setMatrixAt(i, this.m.makeRotationY(h).setPosition(WHEEL.x + Math.cos(h) * s, y + Math.cos(t) * WHEEL.r, WHEEL.z - Math.sin(h) * s));
      }
      cabins.instanceMatrix.needsUpdate = true;
    }
    carousel.visible = near(CAROUSEL.x, CAROUSEL.z);
    if (carousel.visible) {
      carousel.matrix.makeRotationY((now / 1000 / CAROUSEL_S) * Math.PI * 2).setPosition(CAROUSEL.x, groundY(CAROUSEL.x, CAROUSEL.z), CAROUSEL.z);
      carousel.matrixWorldNeedsUpdate = true;
    }
  }

  /** Day and night: lit windows and lamps, 0 to 1. */
  setGlow(windows: number, lamps: number): void {
    this.glass.emissiveIntensity = windows * 0.8;
    this.lamp.color.copy(LAMP_DAY).lerp(LAMP_NIGHT, lamps).multiplyScalar(1 + (lampBoost(4) - 1) * lamps);
  }
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** All the names under each other in one picture. */
function signPicture(): THREE.CanvasTexture {
  const W = 1024, H = 128, c = document.createElement('canvas');
  c.width = W;
  c.height = H * SIGNS.length;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas not available for the signs of the real places');
  SIGNS.forEach((t, i) => {
    const parking = t === 'Kurnool Parking';
    g.fillStyle = parking ? '#1f5fae' : /Police/.test(t) ? '#1b3f8f' : t === 'Kurnool Children’s Park' ? '#c8402f' : '#23272e';
    g.fillRect(0, i * H, W, H);
    g.strokeStyle = '#f4f1e6';
    g.lineWidth = 5;
    g.strokeRect(7, i * H + 7, W - 14, H - 14);
    g.fillStyle = t === 'Kurnool Children’s Park' ? '#ffe07a' : '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 78px system-ui, sans-serif';
    g.fillText(parking ? 'P   PARKING' : t, W / 2, i * H + H / 2 + 4, W - 60);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
