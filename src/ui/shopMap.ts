import type { MapData, Pt } from '../map/types';
import { strokeRoute } from './routeMap';

// The tracking map of Chitikelo: the streets around you, where the rider has been (dots), the way
// left (red), the green scooter and you.

const W = 540, H = 420;

/** Each road with the box around it, so a small map only looks at the roads it shows. */
let boxes: { map: MapData; list: { pts: readonly Pt[]; width: number; x0: number; x1: number; z0: number; z1: number }[] } | null = null;
function roadBoxes(map: MapData): NonNullable<typeof boxes>['list'] {
  if (boxes?.map !== map) {
    boxes = {
      map,
      list: map.roads.map((r) => {
        const b = { pts: r.pts, width: r.width, x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
        for (const [x, z] of r.pts) {
          b.x0 = Math.min(b.x0, x);
          b.x1 = Math.max(b.x1, x);
          b.z0 = Math.min(b.z0, z);
          b.z1 = Math.max(b.z1, z);
        }
        return b;
      }),
    };
  }
  return boxes.list;
}

export function drawRide(c: HTMLCanvasElement, map: MapData, trail: readonly Pt[], left: readonly Pt[]): void {
  if (c.width !== W) c.width = W;
  if (c.height !== H) c.height = H;
  const g = c.getContext('2d')!;
  const all = [...trail, ...left];
  const xs = all.map((p) => p[0]), zs = all.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const k = Math.min((W - 165) / Math.max(40, x1 - x0), (H - 172) / Math.max(40, z1 - z0));
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2 - 15 / k;
  const to = (x: number, z: number): [number, number] => [(x - mx) * k + W / 2, (z - mz) * k + H / 2];
  const line = (pts: readonly Pt[]): void => {
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(...to(x, z)) : g.moveTo(...to(x, z))));
    g.stroke();
  };
  const dot = (p: Pt, r: number, fill: string): [number, number] => {
    const [x, y] = to(...p);
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = '#101010';
    g.stroke();
    return [x, y];
  };

  g.fillStyle = '#efe3c9';
  g.fillRect(0, 0, W, H);
  g.lineCap = g.lineJoin = 'round';
  const hw = W / 2 / k + 15, hh = H / 2 / k + 15;
  const roads = roadBoxes(map).filter((r) => r.x1 > mx - hw && r.x0 < mx + hw && r.z1 > mz - hh && r.z0 < mz + hh);
  for (const [colour, more] of [['#d8c7a4', 4], ['#fffaf0', 0]] as const) {
    g.strokeStyle = colour;
    for (const r of roads) {
      g.lineWidth = r.width * k * 0.8 + more;
      line(r.pts);
    }
  }
  g.setLineDash([3, 14]);
  g.strokeStyle = '#a8916a';
  g.lineWidth = 6;
  line([...trail, left[0]]);
  g.setLineDash([]);
  strokeRoute(g, left, to, 10, '#e8452c');

  const [ux, uy] = dot(left[left.length - 1], 13, '#ffd21f');
  g.font = "800 26px 'Baloo 2', system-ui, sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineWidth = 7;
  g.strokeStyle = '#fffaf0';
  g.fillStyle = '#101010';
  g.strokeText('Nuvvu', ux, uy + 41);
  g.fillText('Nuvvu', ux, uy + 41);
  const [rx, ry] = dot(left[0], 27, '#1e8f4e');
  g.font = '30px system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('🛵', rx, ry + 2);
}
