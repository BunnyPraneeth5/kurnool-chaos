// Smooth building blocks for the cartoon people (designs.ts puts them together).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
/** A colour, or [top, bottom] for a soft shade from top to bottom. */
export type Tint = number | [number, number];
export interface Ring { y: number; w: number; d: number; x?: number; z?: number; /** 2 = ellipse, more = boxier */ n?: number }

/** How fine the shapes are: 1 for posters, 0.6 on High, 0.4 on Low (figure.ts sets it). */
export const detail = { k: 0.62 };
const less = (n: number, least: number): number => Math.max(least, Math.round(n * detail.k));

const c = new THREE.Color(), c2 = new THREE.Color();

function finish(pos: number[], idx: number[], tint: Tint): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return paint(g, tint);
}

export function paint(g: THREE.BufferGeometry, tint: Tint): THREE.BufferGeometry {
  const p = g.attributes.position, rgb = new Float32Array(p.count * 3);
  g.computeBoundingBox();
  const lo = g.boundingBox!.min.y, h = Math.max(1e-6, g.boundingBox!.max.y - lo);
  for (let i = 0; i < p.count; i++) {
    if (Array.isArray(tint)) c.setHex(tint[1]).lerp(c2.setHex(tint[0]), (p.getY(i) - lo) / h);
    else c.setHex(tint);
    c.toArray(rgb, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.deleteAttribute('uv');
  if (!g.getAttribute('part')) g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(p.count), 1));
  return g;
}

/** Which part of the skeleton a shape moves with (see PART in rig.ts). */
export function tag(part: number, list: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  for (const g of list) (g.getAttribute('part').array as Float32Array).fill(part);
  return list;
}

/** A point on a ring's outline. Angle 0 is the front (+z), a quarter turn is the person's left (+x). */
export function onRing(r: Ring, a: number, grow = 0): V3 {
  const s = Math.sin(a), k = Math.cos(a), n = r.n ?? 2.3;
  const m = (Math.abs(s) ** n + Math.abs(k) ** n) ** (-1 / n);
  return [(r.x ?? 0) + s * m * (r.w / 2 + grow), r.y, (r.z ?? 0) + k * m * (r.d / 2 + grow)];
}

/** Smoothly between the rings of a body, at any height. */
export function ringAt(rings: readonly Ring[], y: number): Ring {
  let i = 0;
  while (i < rings.length - 2 && y > rings[i + 1].y) i++;
  const at = (k: number): Ring => rings[Math.max(0, Math.min(rings.length - 1, k))];
  const a = at(i), b = at(i + 1), t = Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y || 1)));
  const f = (get: (r: Ring) => number): number => {
    const p0 = get(at(i - 1)), p1 = get(a), p2 = get(b), p3 = get(at(i + 2));
    const m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2 + (t3 - t2) * m2;
  };
  return { y, w: f((r) => r.w), d: f((r) => r.d), x: f((r) => r.x ?? 0), z: f((r) => r.z ?? 0), n: f((r) => r.n ?? 2.3) };
}

/** Skin stretched over rings from bottom to top, closed at both ends unless told otherwise. */
export function loft(rings: readonly Ring[], tint: Tint, o: { seg?: number; steps?: number; open?: 'top' | 'bottom' | 'both'; grow?: number; wave?: (a: number, t: number) => number } = {}): THREE.BufferGeometry {
  const seg = less(o.seg ?? 16, 8), steps = o.steps === 2 ? 2 : less(o.steps ?? rings.length * 2 - 1, Math.min(rings.length, 5)), pos: number[] = [], idx: number[] = [];
  const y0 = rings[0].y, y1 = rings[rings.length - 1].y;
  for (let j = 0; j < steps; j++) {
    const t = j / (steps - 1), r = steps === rings.length ? rings[j] : ringAt(rings, y0 + (y1 - y0) * t);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(...onRing(r, a, (o.grow ?? 0) + (o.wave?.(a, t) ?? 0)));
    }
  }
  for (let j = 0; j < steps - 1; j++) for (let i = 0; i < seg; i++) {
    const p = j * seg + i, q = j * seg + ((i + 1) % seg);
    idx.push(p, q, q + seg, p, q + seg, p + seg);
  }
  const cap = (j: number, up: boolean): void => {
    const r = up ? rings[rings.length - 1] : rings[0], m = pos.length / 3;
    pos.push(r.x ?? 0, r.y, r.z ?? 0);
    for (let i = 0; i < seg; i++) idx.push(...(up ? [m, j * seg + i, j * seg + ((i + 1) % seg)] : [m, j * seg + ((i + 1) % seg), j * seg + i]));
  };
  if (o.open !== 'bottom' && o.open !== 'both') cap(0, false);
  if (o.open !== 'top' && o.open !== 'both') cap(steps - 1, true);
  return finish(pos, idx, tint);
}

/** A bent round limb: x, y, z, width, depth at each point. */
export function tube(points: readonly [number, number, number, number, number?][], tint: Tint, o: { seg?: number; steps?: number; side?: V3; round?: boolean } = {}): THREE.BufferGeometry {
  const seg = less(o.seg ?? 10, (o.seg ?? 10) < 7 ? 4 : 6), steps = o.steps === 2 ? 2 : less(o.steps ?? points.length * 2 - 1, 3);
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const size = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[3], p[4] ?? p[3], 0)), false, 'centripetal');
  const pos: number[] = [], idx: number[] = [], side = new THREE.Vector3(...(o.side ?? [1, 0, 0]));
  const p = new THREE.Vector3(), t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), s = new THREE.Vector3();
  const ring = (at: THREE.Vector3, w: number, d: number): void => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(at.x + u.x * Math.cos(a) * w + v.x * Math.sin(a) * d, at.y + u.y * Math.cos(a) * w + v.y * Math.sin(a) * d, at.z + u.z * Math.cos(a) * w + v.z * Math.sin(a) * d);
    }
  };
  const q = new THREE.Vector3();
  const frame = (k: number): void => {
    line.getPoint(k, p);
    size.getPoint(k, s);
    line.getTangent(k, t);
    v.crossVectors(t, side).normalize();
    u.crossVectors(v, t).normalize();
  };
  const round = o.round !== false;
  if (round) { frame(0); ring(q.copy(p).addScaledVector(t, -Math.min(s.x, s.y) * 0.35), s.x * 0.35, s.y * 0.35); ring(q.copy(p).addScaledVector(t, -Math.min(s.x, s.y) * 0.2), s.x * 0.38, s.y * 0.38); }
  for (let j = 0; j < steps; j++) { frame(j / (steps - 1)); ring(p, s.x / 2, s.y / 2); }
  if (round) { ring(q.copy(p).addScaledVector(t, Math.min(s.x, s.y) * 0.2), s.x * 0.38, s.y * 0.38); ring(q.copy(p).addScaledVector(t, Math.min(s.x, s.y) * 0.35), s.x * 0.2, s.y * 0.2); }
  const n = pos.length / 3 / seg;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + ((i + 1) % seg);
    idx.push(a, b + seg, b, a, a + seg, b + seg);
  }
  for (const [j, up] of [[0, false], [n - 1, true]] as const) {
    const m = pos.length / 3;
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < seg; i++) { x += pos[(j * seg + i) * 3]; y += pos[(j * seg + i) * 3 + 1]; z += pos[(j * seg + i) * 3 + 2]; }
    pos.push(x / seg, y / seg, z / seg);
    for (let i = 0; i < seg; i++) idx.push(...(up ? [m, j * seg + ((i + 1) % seg), j * seg + i] : [m, j * seg + i, j * seg + ((i + 1) % seg)]));
  }
  return facingOut(finish(pos, idx, tint), tint);
}

/** Turn a closed shape right side out, whichever way its rings ran. */
function facingOut(g: THREE.BufferGeometry, tint: Tint): THREE.BufferGeometry {
  const p = g.attributes.position, ix = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  let vol = 0;
  for (let i = 0; i < ix.count; i += 3) vol += a.fromBufferAttribute(p, ix.getX(i)).dot(b.fromBufferAttribute(p, ix.getX(i + 1)).cross(d.fromBufferAttribute(p, ix.getX(i + 2))));
  if (vol >= 0) return g;
  for (let i = 0; i < ix.count; i += 3) { const k = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, k); }
  g.computeVertexNormals();
  return paint(g, tint);
}

export function ball(at: V3, size: V3, tint: Tint, seg = 10, turn: V3 = [0, 0, 0]): THREE.BufferGeometry {
  return paint(new THREE.SphereGeometry(0.5, less(seg, 6), Math.max(4, Math.round(less(seg, 6) * 0.65))).scale(...size).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at), tint);
}

/** A sheet between two edges (cloth over a shoulder, a collar), seen from both sides. */
export function sheet(one: readonly V3[], two: readonly V3[], tint: Tint, fine = 14, over = 3, puff = 0): THREE.BufferGeometry {
  const steps = less(fine, 3), across = over > 2 ? less(over, 2) : over;
  const curve = (l: readonly V3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const a = curve(one), b = curve(two), pos: number[] = [], idx: number[] = [], p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3();
  for (let j = 0; j <= steps; j++) {
    a.getPoint(j / steps, p);
    b.getPoint(j / steps, q);
    a.getTangent(j / steps, t);
    n.subVectors(q, p).cross(t).normalize();
    for (let i = 0; i <= across; i++) {
      const k = i / across, up = Math.sin(k * Math.PI) * puff;
      pos.push(p.x + (q.x - p.x) * k + n.x * up, p.y + (q.y - p.y) * k + n.y * up, p.z + (q.z - p.z) * k + n.z * up);
    }
  }
  const w = across + 1, count = pos.length / 3;
  for (let j = 0; j < steps; j++) for (let i = 0; i < across; i++) {
    const k = j * w + i;
    idx.push(k, k + 1, k + w + 1, k, k + w + 1, k + w);
  }
  const back = idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]] + count);
  return finish([...pos, ...pos], [...idx, ...back], tint);
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = parts.map((p) => { p.deleteAttribute('uv'); return p; });
  const g = mergeGeometries(list);
  if (!g) throw new Error('Could not merge a person');
  return g;
}

/** Words on cloth: a curved patch that follows a body. Its own mesh, the only one with a picture. */
export function words(text: string[], rings: readonly Ring[], mid: number, y: number, width: number, height: number, ink: string, cloth: string | null, grow = 0.012): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = Math.round((512 * height) / width);
  const g = cv.getContext('2d')!;
  if (cloth) { g.fillStyle = cloth; g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, 26); g.fill(); }
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const line = cv.height / text.length;
  text.forEach((s, i) => { let px = line * 0.86; do g.font = `900 ${px}px "Baloo 2", Arial, sans-serif`; while (g.measureText(s).width > 470 && (px -= 2) > 8); g.fillText(s, 256, line * (i + 0.54)); });
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], nx = 10, ny = 4;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const r = ringAt(rings, y + (j / ny - 0.5) * height), a = mid + ((i / nx - 0.5) * width) / (Math.abs(Math.sin(mid)) > 0.7 ? r.d / 2 : r.w / 2) * 0.85;
    pos.push(...onRing(r, a, grow));
    uv.push(i / nx, j / ny);
    if (i < nx && j < ny) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, transparent: !cloth, alphaTest: cloth ? 0.5 : 0.3 }));
}
