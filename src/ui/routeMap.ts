import type { MapData, Pt } from '../map/types';

// The way to drive, as a line on a map: on the minimap and the city map during a race, and on
// the small map in the race setup (Bunny, 2026-12-29).

const ROUTE = '#38b6ff';
/** a way that is not chosen (yet) */
export const ROUTE_GREY = '#b9b3a3';
const CASING = '#0b1a26';

type G = CanvasRenderingContext2D;

/** Draw a line with a dark edge. `width` in canvas px; points go through `to`. */
export function strokeRoute(g: G, pts: readonly Pt[], to: (x: number, z: number) => [number, number], width: number, colour = ROUTE): void {
  if (pts.length < 2) return;
  g.beginPath();
  pts.forEach(([x, z], i) => {
    const [a, b] = to(x, z);
    if (i) g.lineTo(a, b);
    else g.moveTo(a, b);
  });
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = CASING;
  g.lineWidth = width * 1.7;
  g.stroke();
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.stroke();
}

/** Off the road: a dashed line in the same colour. */
export function strokeOffRoad(g: G, a: readonly [number, number], b: readonly [number, number], width: number, colour = ROUTE): void {
  g.save();
  g.setLineDash([width * 0.2, width * 2]);
  g.lineCap = 'round';
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
  g.restore();
}

/** What is left of a race's line after the last checkpoint passed. */
export function routeLeft(r: { line: readonly Pt[]; from: { x: number; z: number; i: number } | null }): readonly Pt[] {
  return r.from ? [[r.from.x, r.from.z], ...r.line.slice(r.from.i)] : r.line;
}

export interface RouteMapView {
  /** Every way on offer; the chosen one is blue and on top, the others grey. */
  lines: { pts: readonly Pt[]; chosen: boolean }[];
  pins: { x: number; z: number; label: string; finish?: boolean }[];
}

/** A small still map: the whole city, or just around the ways on offer. */
export function routeMap(map: MapData, city: HTMLCanvasElement, view: RouteMapView): HTMLCanvasElement {
  const W = 640;
  const H = 420;
  const c = document.createElement('canvas');
  c.className = 'routemap';
  c.width = W;
  c.height = H;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', 'Map of the race');
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas not available for the race map');
  const b = map.bounds;
  const all: Pt[] = [...view.lines.flatMap((l) => [...l.pts]), ...view.pins.map((p): Pt => [p.x, p.z])];
  const xs = all.map((p) => p[0]);
  const zs = all.map((p) => p[1]);
  const box = all.length > 1 ? { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) } : b;
  const k = Math.min((W - 130) / Math.max(400, box.maxX - box.minX), (H - 130) / Math.max(400, box.maxZ - box.minZ));
  const cx = (box.minX + box.maxX) / 2;
  const cz = (box.minZ + box.maxZ) / 2;
  const to = (x: number, z: number): [number, number] => [(x - cx) * k + W / 2, (z - cz) * k + H / 2];
  g.fillStyle = '#161616';
  g.fillRect(0, 0, W, H);
  const [ox, oz] = to(b.minX, b.minZ);
  g.drawImage(city, ox, oz, (b.maxX - b.minX) * k, (b.maxZ - b.minZ) * k);
  g.fillStyle = 'rgb(16 16 16 / 0.2)';
  g.fillRect(0, 0, W, H);
  for (const l of view.lines) if (!l.chosen) strokeRoute(g, l.pts, to, 7, ROUTE_GREY);
  for (const l of view.lines) if (l.chosen) strokeRoute(g, l.pts, to, 12);
  g.font = "800 30px 'Baloo 2', system-ui, sans-serif";
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (const p of view.pins) {
    const [x, y] = to(p.x, p.z);
    g.fillStyle = p.finish ? '#ffd21f' : '#f5f1e6';
    g.strokeStyle = '#101010';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(x, y, 13, 0, Math.PI * 2);
    g.stroke();
    g.fill();
    const w = g.measureText(p.label).width;
    const tx = Math.min(W - w - 10, Math.max(10, x - w / 2));
    const ty = y > H - 60 ? y - 34 : y + 36;
    g.lineWidth = 8;
    g.strokeText(p.label, tx, ty);
    g.fillText(p.label, tx, ty);
  }
  return c;
}
