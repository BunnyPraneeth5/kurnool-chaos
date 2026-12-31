// Building blocks for the sample police vehicles. +z is the front, y up, +x the vehicle's left, wheels stand on y 0.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export type V = readonly [number, number, number];
export type Glow = 'red' | 'blue' | 'head' | 'tail' | 'amber' | 'inside';
const LAMP: Record<Glow, [day: number, night: number]> = { red: [0xe0202a, 0xff2a34], blue: [0x1f56e0, 0x3f86ff], head: [0xfdf6dc, 0xfffbe8], tail: [0xb81c22, 0xff3a30], amber: [0xf0981c, 0xffb038], inside: [0x5a2024, 0xff4a40] };
const lampMats = Object.fromEntries(Object.entries(LAMP).map(([k, [day]]) => [k, new THREE.MeshBasicMaterial({ color: day })])) as Record<Glow, THREE.MeshBasicMaterial>;
export function lampsAtNight(on: boolean): void { for (const k in LAMP) lampMats[k as Glow].color.setHex(LAMP[k as Glow][on ? 1 : 0]); }

const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08 });
const plainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fc4d2, transparent: true, opacity: 0.32, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const ONE = new THREE.Vector3(1, 1, 1), col = new THREE.Color();

/** Collects shapes and makes one painted mesh, one mesh per kind of lamp, and the writing. */
export class Kit {
  private paint: THREE.BufferGeometry[] = [];
  private lamps = new Map<Glow, THREE.BufferGeometry[]>();
  readonly group = new THREE.Group();
  /** `plain`: walls and yards, which do not shine like paint */
  constructor(private readonly plain = false) {}
  /** where lamps are, for the light they throw at night */
  readonly glows: { at: THREE.Vector3; kind: Glow }[] = [];

  add(g: THREE.BufferGeometry, tint: number | Glow, at: V = [0, 0, 0], turn: V = [0, 0, 0]): this {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), ONE));
    g.deleteAttribute('uv');
    if (typeof tint === 'string') { this.lamps.set(tint, [...(this.lamps.get(tint) ?? []), g]); return this; }
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    col.setHex(tint);
    for (let i = 0; i < n; i++) col.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.paint.push(g);
    return this;
  }
  box(w: number, h: number, d: number, tint: number | Glow, at: V, turn?: V, round = 0.03, fine = 1): this {
    if (round <= 0) return this.add(new THREE.BoxGeometry(w, h, d), tint, at, turn);
    return this.add(new RoundedBoxGeometry(w, h, d, fine, Math.min(round, w / 2.01, h / 2.01, d / 2.01)), tint, at, turn);
  }
  /** A round bar between two points. */
  bar(a: V, b: V, r: number, tint: number, seg = 8): this {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.add(g, tint, p.add(q).multiplyScalar(0.5).toArray() as unknown as V);
  }
  /** A round disc or drum; `axis` is the way it faces. */
  drum(r: number, long: number, tint: number | Glow, at: V, axis: 'x' | 'y' | 'z' = 'x', r2 = r, seg = 18): this {
    const g = new THREE.CylinderGeometry(r, r2, long, seg);
    if (axis === 'x') g.rotateZ(-Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    return this.add(g, tint, at);
  }
  ball(size: V, tint: number | Glow, at: V, turn?: V, seg = 16): this { return this.add(new THREE.SphereGeometry(0.5, seg, Math.round(seg * 0.7)).scale(...size), tint, at, turn); }
  /**
   * A side view (z, y) pulled out to a width, with rounded edges. `arches` cut out the wheels along the
   * bottom edge, which runs from the first point to the second; `lean` narrows it towards the top.
   */
  side(pts: readonly (readonly [number, number])[], width: number, tint: number, o: { x?: number; bevel?: number; arches?: { z: number; y: number; r: number }[]; lean?: [from: number, to: number, by: number] } = {}): this {
    const s = new THREE.Shape(), b = o.bevel ?? 0.05;
    s.moveTo(...(pts[0] as [number, number]));
    for (const a of o.arches ?? []) {
      const k = Math.asin((pts[0][1] - a.y) / a.r);
      s.lineTo(a.z - a.r * Math.cos(k), pts[0][1]);
      s.absarc(a.z, a.y, a.r, Math.PI - k, k, true);
    }
    pts.slice(1).forEach((p) => s.lineTo(p[0], p[1]));
    s.closePath();
    let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(s, { depth: width - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 9 });
    g.translate(0, 0, b - width / 2).rotateY(-Math.PI / 2);
    if (o.lean) {
      const p = g.attributes.position, [from, to, by] = o.lean;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - by * THREE.MathUtils.clamp((p.getY(i) - from) / (to - from), 0, 1)));
    }
    g.deleteAttribute('normal');
    g = toCreasedNormals(g, 0.75);
    return this.add(g, tint, [o.x ?? 0, 0, 0]);
  }
  /** The rim round a wheel opening. */
  flare(x: number, z: number, y: number, r: number, bottom: number, tint: number, wide = 0.09, thick = 0.07): this {
    const k = Math.asin((bottom - y) / r), s = new THREE.Shape();
    s.absarc(z, y, r + thick, k, Math.PI - k, false);
    s.absarc(z, y, r - 0.01, Math.PI - k, k, true);
    const g = new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 9 }).translate(0, 0, -wide / 2).rotateY(-Math.PI / 2);
    return this.add(g, tint, [x, 0, 0]);
  }
  wheel(x: number, y: number, z: number, r: number, w: number, o: { rim?: number; spokes?: number; hub?: number; knobs?: boolean; axis?: 'x' | 'z' } = {}): this {
    const k = new Kit(), out = x < 0 ? -1 : 1, rim = o.rim ?? 0xaeb4bc, n = o.spokes ?? 6;
    k.add(new THREE.TorusGeometry(r - w * 0.36, w * 0.36, 8, 26).rotateY(Math.PI / 2).scale(1.38, 1, 1), 0x1c1d21).drum(r - w * 0.2, w * 0.72, 0x1c1d21, [0, 0, 0], 'x', undefined, 26);
    if (o.knobs) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; k.box(w * 0.94, 0.03, 0.05, 0x121316, [0, Math.sin(a) * (r - 0.005), Math.cos(a) * (r - 0.005)], [-a + Math.PI / 2, 0, 0], 0); }
    k.drum(r * 0.63, w * 0.8, 0x2a2d33, [0, 0, 0], 'x', undefined, 22).add(new THREE.TorusGeometry(r * 0.6, r * 0.05, 6, 24).rotateY(Math.PI / 2), rim, [out * w * 0.42, 0, 0]);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; k.box(0.03, r * 0.52, r * 0.15, rim, [out * w * 0.41, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32], [a, 0, 0], 0.01); }
    k.drum(r * 0.17, w * 0.2, o.hub ?? rim, [out * w * 0.42, 0, 0], 'x', undefined, 12);
    const turn = o.axis === 'z' ? -out * Math.PI / 2 : 0;
    for (const g of k.paint) { g.rotateY(turn).translate(x, y, z); this.paint.push(g); }
    return this;
  }
  lamp(kind: Glow, w: number, h: number, d: number, at: V, throws = true): this { if (throws) this.glows.push({ at: new THREE.Vector3(...at), kind }); return this.box(w, h, d, kind, at, undefined, 0.02); }
  round(kind: Glow, r: number, long: number, at: V, axis: 'x' | 'y' | 'z' = 'z'): this { this.glows.push({ at: new THREE.Vector3(...at), kind }); return this.drum(r, long, kind, at, axis); }

  /** Writing (or anything drawn) on a flat patch. `turn` 0 faces the front, a quarter turn the left. */
  sign(w: number, h: number, at: V, turn: V, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): this {
    const cv = document.createElement('canvas'), k = 1024 / Math.max(w, h);
    cv.width = Math.round(w * k);
    cv.height = Math.round(h * k);
    draw(cv.getContext('2d')!, cv.width, cv.height);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 16;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(...at);
    m.rotation.set(turn[0], turn[1], turn[2], 'YXZ');
    m.receiveShadow = true;
    this.group.add(m);
    return this;
  }
  /** The same writing on both sides. */
  signs(w: number, h: number, x: number, y: number, z: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, tilt = 0): this {
    return this.sign(w, h, [x, y, z], [-tilt, Math.PI / 2, 0], draw).sign(w, h, [-x, y, z], [-tilt, -Math.PI / 2, 0], draw);
  }
  glass(pts: V[]): this {
    const g = new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(...p)));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, glassMat);
    m.renderOrder = 2;
    this.group.add(m);
    return this;
  }
  done(name: string): THREE.Group {
    const body = new THREE.Mesh(mergeGeometries(this.paint)!, this.plain ? plainMat : paintMat);
    body.castShadow = body.receiveShadow = true;
    this.group.add(body);
    let tris = body.geometry.attributes.position.count / 3;
    for (const [k, list] of this.lamps) { const m = new THREE.Mesh(mergeGeometries(list)!, lampMats[k]); tris += m.geometry.attributes.position.count / 3; this.group.add(m); }
    this.group.name = name;
    this.group.userData = { glows: this.glows, tris };
    return this.group;
  }
}

/** Bold words that fill the patch. */
export const text = (lines: string | string[], ink: string, o: { back?: string; edge?: string; round?: number; fill?: number } = {}) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  const list = Array.isArray(lines) ? lines : [lines], line = h / list.length;
  if (o.back) { g.fillStyle = o.back; g.beginPath(); g.roundRect(0, 0, w, h, (o.round ?? 0.1) * h); g.fill(); }
  if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9, (o.round ?? 0.1) * h); g.stroke(); }
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  list.forEach((s, i) => {
    let px = line * (o.fill ?? 0.95);
    do g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; while (g.measureText(s).width > w * 0.95 && (px -= 2) > 8);
    g.fillText(s, w / 2, line * (i + 0.54));
  });
};
export const plate = (s: string) => text(s, '#14171a', { back: '#f4f6f8', edge: '#1e2228', fill: 0.6 });
