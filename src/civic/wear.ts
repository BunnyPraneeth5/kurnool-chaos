// Old age for a building: thin see-through patches (stains, cracks, bare plaster, posters) laid on
// its walls. All of them, on every building, come from one picture; the marks of one building are one
// shape, drawn only when you are near (civic/meshes.ts).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The same "random" numbers every time. */
export function dice(seed: number): () => number {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const KINDS = ['drip', 'drip2', 'rust', 'damp', 'crack', 'crack2', 'brick', 'bare', 'patch', 'mould', 'oil', 'hole', 'posters', 'flakes', 'litter', 'notice'] as const;
export type Mark = (typeof KINDS)[number];
const C = 256;

function blob(g: CanvasRenderingContext2D, r: () => number, cx: number, cy: number, rx: number, ry: number, rough = 0.28, n = 26): void {
  g.beginPath();
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, k = 1 - rough * r(); const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  g.closePath();
}
function streaks(g: CanvasRenderingContext2D, r: () => number, rgb: string, n: number, most: number): void {
  for (let i = 0; i < n; i++) {
    const x = 14 + r() * (C - 28), w = 4 + r() * 20, long = C * (0.3 + 0.7 * r() ** 1.3), a = most * (0.35 + 0.65 * r()), q = g.createLinearGradient(0, 0, 0, long);
    q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.3, `rgba(${rgb},${a * 0.6})`); q.addColorStop(1, `rgba(${rgb},0)`);
    for (const [k, o] of [[1, 0.35], [0.6, 0.35], [0.25, 0.5]]) { g.globalAlpha = o; g.fillStyle = q; g.beginPath(); g.moveTo(x - w * k, 0); g.lineTo(x + w * k, 0); g.lineTo(x + w * k * 0.3, long); g.lineTo(x - w * k * 0.3, long); g.fill(); }
  }
  g.globalAlpha = 1;
}
function crack(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, a: number, long: number, w: number): void {
  const pts: [number, number][] = [[x, y]];
  for (let d = 0; d < long; d += 9) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 9; y += Math.sin(a) * 9; pts.push([x, y]); if (w > 1.6 && r() < 0.16) crack(g, r, x, y, a + (r() < 0.5 ? 0.9 : -0.9), long * 0.35, w * 0.55); }
  for (const [o, c, f] of [[1.6, 'rgba(255,250,232,.5)', 1], [0, 'rgba(48,38,30,.92)', 1]] as const) {
    for (let i = 1; i < pts.length; i++) { g.strokeStyle = c; g.lineWidth = w * f * (1 - (0.75 * i) / pts.length); g.beginPath(); g.moveTo(pts[i - 1][0] + o, pts[i - 1][1] + o); g.lineTo(pts[i][0] + o, pts[i][1] + o); g.stroke(); }
  }
}
function specks(g: CanvasRenderingContext2D, r: () => number, n: number, colours: string[], big: number): void {
  for (let i = 0; i < n; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * C * 0.46; g.fillStyle = colours[Math.floor(r() * colours.length)]; blob(g, r, C / 2 + Math.cos(a) * d, C / 2 + Math.sin(a) * d, 1 + r() * big, 1 + r() * big, 0.5, 8); g.fill(); }
}
const soft = (g: CanvasRenderingContext2D, x: number, y: number, rad: number, rgb: string, a: number): void => { const q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.55, `rgba(${rgb},${a * 0.6})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, C, C); };

const DRAW: Record<Mark, (g: CanvasRenderingContext2D, r: () => number) => void> = {
  drip: (g, r) => streaks(g, r, '58,50,40', 15, 0.62),
  drip2: (g, r) => streaks(g, r, '66,62,44', 9, 0.7),
  rust: (g, r) => streaks(g, r, '140,66,24', 8, 0.8),
  damp: (g, r) => { for (let i = 0; i < 26; i++) { const x = (i / 25) * C, h = C * (0.35 + 0.5 * r()), q = g.createLinearGradient(0, C, 0, C - h); q.addColorStop(0, 'rgba(92,72,48,.34)'); q.addColorStop(1, 'rgba(92,72,48,0)'); g.fillStyle = q; g.fillRect(x - 15, 0, 30, C); } specks(g, r, 40, ['rgba(70,74,44,.25)'], 6); },
  crack: (g, r) => crack(g, r, 30, 8, 0.9, 300, 4.6),
  crack2: (g, r) => crack(g, r, 128, 6, 1.6, 240, 4),
  brick: (g, r) => {
    g.fillStyle = '#d8cdb4'; blob(g, r, 128, 128, 120, 118, 0.3); g.fill();
    g.save(); blob(g, r, 128, 128, 102, 98, 0.3); g.fillStyle = '#9a8f80'; g.fill(); g.clip();
    for (let y = 0; y < 15; y++) for (let x = -1; x < 7; x++) { const c = r(); g.fillStyle = `rgb(${142 + c * 40},${72 + c * 26},${50 + c * 18})`; g.fillRect(x * 40 + (y % 2) * 20 + 2, y * 17 + 2, 36, 13.5); }
    g.strokeStyle = 'rgba(40,28,20,.55)'; g.lineWidth = 9; g.restore();
  },
  bare: (g, r) => { g.fillStyle = '#e2d8c0'; blob(g, r, 128, 128, 122, 116, 0.34, 34); g.fill(); g.fillStyle = '#9d9587'; blob(g, r, 128, 128, 108, 102, 0.34, 34); g.fill(); g.globalCompositeOperation = 'source-atop'; specks(g, r, 90, ['rgba(70,64,56,.35)', 'rgba(190,182,168,.4)'], 9); },
  patch: (g, r) => { g.fillStyle = 'rgba(178,170,154,.92)'; blob(g, r, 128, 128, 124, 120, 0.1, 14); g.fill(); g.globalCompositeOperation = 'source-atop'; g.strokeStyle = 'rgba(226,220,204,.35)'; for (let i = 0; i < 26; i++) { g.lineWidth = 3 + r() * 8; g.beginPath(); g.arc(r() * C, r() * C, 30 + r() * 60, r() * 6, r() * 6 + 1.4); g.stroke(); } },
  mould: (g, r) => { for (let i = 0; i < 16; i++) soft(g, 50 + r() * 156, 50 + r() * 156, 18 + r() * 34, '58,58,42', 0.2); specks(g, r, 40, ['rgba(44,48,32,.22)'], 3); },
  oil: (g, r) => { for (let i = 0; i < 9; i++) soft(g, 70 + r() * 116, 70 + r() * 116, 30 + r() * 42, '28,26,26', 0.34); },
  hole: (g, r) => { g.fillStyle = 'rgba(122,110,94,.9)'; blob(g, r, 128, 128, 120, 112, 0.3); g.fill(); g.fillStyle = 'rgba(70,60,50,.95)'; blob(g, r, 128, 132, 96, 86, 0.3); g.fill(); g.globalCompositeOperation = 'source-atop'; specks(g, r, 60, ['rgba(160,148,128,.8)', 'rgba(40,34,30,.6)'], 7); },
  posters: (g, r) => {
    const list: [string, string, string[]][] = [['#f4d23a', '#b3202a', ['MASS JATHARA', 'RELEASE', 'FRIDAY']], ['#f6f1e4', '#1d3f94', ['ROOMS', 'TO LET', 'BACHELORS OK']], ['#d8362e', '#fff3d0', ['CIRCUS', 'VACHINDI']], ['#3fa35c', '#ffffff', ['SPOKEN', 'ENGLISH', '30 DAYS']]];
    list.forEach(([back, ink, lines], i) => {
      g.save(); g.translate(36 + i * 62, 128 + (r() - 0.5) * 50); g.rotate((r() - 0.5) * 0.16); g.fillStyle = back; g.beginPath(); g.moveTo(-34, -66); g.lineTo(34, -66); g.lineTo(34, i % 2 ? 30 : 66); g.lineTo(i % 2 ? 6 : 20, 66); g.lineTo(-34, 66); g.fill();
      g.fillStyle = ink; g.textAlign = 'center'; lines.forEach((s, j) => { let p = 22; do g.font = `900 ${p}px Arial`; while (g.measureText(s).width > 60 && --p > 5); g.fillText(s, 0, -34 + j * 24); });
      g.fillStyle = 'rgba(120,100,70,.22)'; g.fillRect(-34, -66, 68, 132); g.restore();
    });
  },
  flakes: (g, r) => specks(g, r, 46, ['rgba(232,226,210,.95)', 'rgba(164,156,140,.95)', 'rgba(150,142,128,.9)'], 15),
  litter: (g, r) => { for (let i = 0; i < 46; i++) { g.save(); g.translate(20 + r() * 216, 20 + r() * 216); g.rotate(r() * 6); g.fillStyle = ['#8a6a32', '#a7793a', '#6b5a30', '#e8e4d8', '#c94b3a', '#3d7fb0'][Math.floor(r() * 6)]; g.fillRect(-4, -2.5, 5 + r() * 6, 3 + r() * 4); g.restore(); } },
  notice: (g) => { g.fillStyle = 'rgba(255,255,255,.0)'; g.fillRect(0, 0, C, C); g.fillStyle = 'rgba(176,32,34,.88)'; g.textAlign = 'center'; for (const [s, y, p] of [['IKKADA', 74, 60], ['POSTERS', 134, 52], ['VADDU', 196, 64]] as const) { g.font = `900 ${p}px "Arial Black", Arial`; g.fillText(s, 128, y, 236); } },
};

function sheet(): THREE.Texture | null {
  if (typeof document === 'undefined') return null; // the unit tests
  const cv = document.createElement('canvas'); cv.width = cv.height = C * 4;
  const g = cv.getContext('2d')!;
  KINDS.forEach((k, i) => { const one = document.createElement('canvas'); one.width = one.height = C; DRAW[k](one.getContext('2d')!, dice(i * 77 + 5)); g.drawImage(one, (i % 4) * C, Math.floor(i / 4) * C); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

let shared: THREE.MeshLambertMaterial | undefined;
/** One picture and one material for the marks of every building. */
export const wearMaterial = (): THREE.MeshLambertMaterial => (shared ??= new THREE.MeshLambertMaterial({ map: sheet(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));

export type Face = 'front' | 'left' | 'right' | 'up';
/** One patch: `x`, `y`, `z` its middle; on the ground `h` goes along z. */
export interface Patch { kind: Mark; x: number; y: number; z: number; w: number; h: number; face?: Face; flip?: boolean; turn?: number; /** it lies on the ground or the yard wall, so it follows the ground */ yard?: boolean }

export class Wear {
  private readonly list: THREE.BufferGeometry[] = [];
  count = 0;
  /** `x`, `y`, `z`: the middle; on the ground `h` goes along z. */
  put(kind: Mark, x: number, y: number, z: number, w: number, h: number, o: { face?: Face; flip?: boolean; turn?: number } = {}): this {
    const i = KINDS.indexOf(kind), e = 0.006, u = (i % 4) / 4, v = 1 - Math.floor(i / 4) / 4, g = new THREE.PlaneGeometry(w, h), t = g.attributes.uv, f = o.face ?? 'front';
    for (let q = 0; q < 4; q++) { const a = o.flip ? 1 - t.getX(q) : t.getX(q); t.setXY(q, u + e + a * (0.25 - 2 * e), v - 0.25 + e + t.getY(q) * (0.25 - 2 * e)); }
    if (o.turn) g.rotateZ(o.turn);
    if (f === 'up') g.rotateX(-Math.PI / 2);
    if (f === 'left') g.rotateY(Math.PI / 2);
    if (f === 'right') g.rotateY(-Math.PI / 2);
    this.list.push(g.translate(x, y, z)); this.count++;
    return this;
  }
  shape(): THREE.BufferGeometry | null {
    return this.list.length ? mergeGeometries(this.list)! : null;
  }
  mesh(): THREE.Mesh | null {
    const g = this.shape();
    if (!g) return null;
    const m = new THREE.Mesh(g, wearMaterial());
    m.receiveShadow = true; m.renderOrder = 2;
    return m;
  }
}

/** Paint that has seen many summers: every colour goes a little towards dust. Leaves stay green. */
export function fade(g: THREE.BufferGeometry, dust: number, dark: number): THREE.BufferGeometry {
  const c = g.attributes.color as THREE.BufferAttribute, to = new THREE.Color(0xb5a88e);
  for (let i = 0; i < c.count; i++) {
    const r = c.getX(i), q = c.getY(i), b = c.getZ(i), leaf = q > r * 1.25 && q > b * 1.25, k = leaf ? dust * 0.35 : dust;
    c.setXYZ(i, (r + (to.r - r) * k) * dark, (q + (to.g - q) * k) * dark, (b + (to.b - b) * k) * dark);
  }
  return g;
}
