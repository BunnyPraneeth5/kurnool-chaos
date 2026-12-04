// Landing page pictures (task P.3), drawn from our own map (public/map/kurnool.json), no
// Google or other tiles:
//   public/landing/map.svg      the light flat map shown at once on the start screen
//   public/landing/preview.png  1200x630 picture for link previews (WhatsApp, og:image)
// Run: npm run landing:build (after a map rebuild). Node only, no extra packages.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const map = JSON.parse(readFileSync('public/map/kurnool.json', 'utf8'));
mkdirSync('public/landing', { recursive: true });

const COL = {
  // Phase U palette (Bunny, 2026-12-04): night black, auto yellow roads, the river in blue.
  bg: '#141414',
  water: '#1f4f78',
  river: '#2a669a',
  minor: '#3a3a3a',
  tertiary: '#6d6656',
  main: '#c9a227',
  big: '#ffd21f',
  rail: '#8c8c8c',
  fort: '#e8452c',
};

// --- simplify (Douglas-Peucker) -------------------------------------------------------------
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, az] = pts[a];
    const [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az;
    const l = Math.hypot(dx, dz) || 1;
    let best = -1, bd = tol;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / l;
      if (d > bd) {
        bd = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

const kindOf = (k) => (/^(trunk|primary)/.test(k) ? 'big' : /^secondary/.test(k) ? 'main' : /^tertiary/.test(k) ? 'tertiary' : 'minor');
const WIDTH = { big: 16, main: 12, tertiary: 9, minor: 5 };

const layers = { minor: [], tertiary: [], main: [], big: [] };
for (const r of map.roads) {
  if (r.id === -1 || r.kind === 'service') continue;
  const k = kindOf(r.kind);
  layers[k].push(simplify(r.pts, k === 'minor' ? 5 : 3));
}
const water = map.water.map((w) => simplify(w.pts, 6)).filter((p) => p.length > 2);
const rivers = map.waterways.filter((w) => w.kind === 'river' && w.part !== 'culvert').map((w) => ({ pts: simplify(w.pts, 6), w: Math.max(12, w.w) }));
const rail = map.rail.filter((r) => !r.service).map((r) => simplify(r.pts, 6));
const fort = map.landmarks.find((l) => l.id === 'fort');

// --- SVG ------------------------------------------------------------------------------------
const pa = map.playArea;
const f = (n) => Math.round(n);
const path = (pts, close = false) => 'M' + pts.map(([x, z]) => `${f(x)} ${f(z)}`).join('L') + (close ? 'Z' : '');
const svgLines = (list) => list.map((p) => path(p)).join('');
let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(pa.minX)} ${f(pa.minZ)} ${f(pa.maxX - pa.minX)} ${f(pa.maxZ - pa.minZ)}" preserveAspectRatio="xMidYMid slice">`;
svg += `<rect x="${f(pa.minX)}" y="${f(pa.minZ)}" width="${f(pa.maxX - pa.minX)}" height="${f(pa.maxZ - pa.minZ)}" fill="${COL.bg}"/>`;
svg += `<path fill="${COL.water}" d="${water.map((p) => path(p, true)).join('')}"/>`;
svg += `<g fill="none" stroke-linecap="round" stroke-linejoin="round">`;
for (const r of rivers) svg += `<path stroke="${COL.river}" stroke-width="${f(r.w)}" d="${path(r.pts)}"/>`;
svg += `<path stroke="${COL.rail}" stroke-width="6" stroke-dasharray="20 14" opacity=".7" d="${svgLines(rail)}"/>`;
svg += `<path stroke="${COL.minor}" stroke-width="${WIDTH.minor}" opacity=".75" d="${svgLines(layers.minor)}"/>`;
svg += `<path stroke="${COL.tertiary}" stroke-width="${WIDTH.tertiary}" d="${svgLines(layers.tertiary)}"/>`;
svg += `<path stroke="${COL.main}" stroke-width="${WIDTH.main}" d="${svgLines(layers.main)}"/>`;
svg += `<path stroke="${COL.big}" stroke-width="${WIDTH.big}" d="${svgLines(layers.big)}"/>`;
svg += `</g>`;
if (fort) svg += `<circle cx="${f(fort.x)}" cy="${f(fort.z)}" r="60" fill="${COL.fort}"/><circle cx="${f(fort.x)}" cy="${f(fort.z)}" r="120" fill="none" stroke="${COL.fort}" stroke-width="14" opacity=".6"/>`;
svg += `</svg>`;
writeFileSync('public/landing/map.svg', svg);

// --- PNG (1200x630, drawn at 2x and shrunk for smooth edges) ---------------------------------
const OW = 1200, OH = 630, S = 2, W = OW * S, H = OH * S;
const img = new Float32Array(W * H * 3);
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// Dusk gradient, top to bottom.
const top = hex('#0e0e0e'), mid = hex('#161616'), bot = hex('#2a2210');
for (let y = 0; y < H; y++) {
  const t = y / (H - 1);
  const [a, b, k] = t < 0.6 ? [top, mid, t / 0.6] : [mid, bot, (t - 0.6) / 0.4];
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) img[i + c] = a[c] + (b[c] - a[c]) * k;
  }
}
// View: the city from the river down to Raj Vihar and the fort, 8 km across.
const cx = 800, cz = -2500, span = 8000;
const scale = W / span;
const px = (x) => (x - cx) * scale + W / 2;
const pz = (z) => (z - cz) * scale + H / 2;
function blend(i, col, a) {
  img[i] += (col[0] - img[i]) * a;
  img[i + 1] += (col[1] - img[i + 1]) * a;
  img[i + 2] += (col[2] - img[i + 2]) * a;
}
function line(pts, widthM, colHex, alpha = 1) {
  const col = hex(colHex);
  const hw = Math.max(0.9, (widthM * scale) / 2);
  for (let k = 1; k < pts.length; k++) {
    const ax = px(pts[k - 1][0]), ay = pz(pts[k - 1][1]), bx = px(pts[k][0]), by = pz(pts[k][1]);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - hw)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + hw));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by) - hw)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + hw));
    if (x0 > x1 || y0 > y1) continue;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
        const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
        if (d <= hw) blend((y * W + x) * 3, col, alpha);
      }
    }
  }
}
function fill(rings, colHex) {
  const col = hex(colHex);
  for (const ring of rings) {
    const P = ring.map(([x, z]) => [px(x), pz(z)]);
    let y0 = Infinity, y1 = -Infinity;
    for (const [, y] of P) (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y));
    y0 = Math.max(0, Math.floor(y0));
    y1 = Math.min(H - 1, Math.ceil(y1));
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [xa, ya] = P[i], [xb, yb] = P[j];
        if (ya > y !== yb > y) xs.push(xa + ((y - ya) * (xb - xa)) / (yb - ya));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) blend((y * W + x) * 3, col, 1);
      }
    }
  }
}
fill(water, COL.water);
for (const r of rivers) line(r.pts, r.w, COL.river);
for (const r of rail) line(r, 8, COL.rail, 0.6);
for (const r of layers.minor) line(r, 9, COL.minor, 0.7);
for (const r of layers.tertiary) line(r, 16, COL.tertiary);
for (const r of layers.main) line(r, 22, COL.main);
for (const r of layers.big) line(r, 30, COL.big);
if (fort) {
  const ring = [];
  for (let k = 0; k <= 24; k++) ring.push([fort.x + Math.sin((k / 24) * Math.PI * 2) * 90, fort.z + Math.cos((k / 24) * Math.PI * 2) * 90]);
  fill([ring], COL.fort);
}
// Shrink 2x and write an 8-bit RGB PNG.
const raw = Buffer.alloc(OH * (OW * 3 + 1));
for (let y = 0; y < OH; y++) {
  raw[y * (OW * 3 + 1)] = 0; // filter: none
  for (let x = 0; x < OW; x++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) sum += img[((y * S + dy) * W + x * S + dx) * 3 + c];
      raw[y * (OW * 3 + 1) + 1 + x * 3 + c] = Math.max(0, Math.min(255, Math.round(sum / (S * S))));
    }
  }
}
const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(OW, 0);
ihdr.writeUInt32BE(OH, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // RGB
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync('public/landing/preview.png', png);
console.log(`map.svg ${(svg.length / 1024).toFixed(0)} KB, preview.png ${(png.length / 1024).toFixed(0)} KB`);
