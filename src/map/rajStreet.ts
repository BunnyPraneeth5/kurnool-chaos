import type { MapData, Pt } from './types';

// Local axes along the hotel frontage and the southern approach, in metres.
export function rajPoint(u: number, v: number): Pt {
  const a = Math.cos(0.39), b = Math.sin(0.39);
  return [1969.3 + a * u + b * v, -2176.8 - b * u + a * v];
}

export function hasRajStreet(map: MapData): boolean {
  return map.roads.some(r => r.id === 1436494149 && r.width <= 6.6);
}

// Each section runs from the road edge to the back of the paving.
// A rounded return leaves space for a bus turning into either main road.
export function rajWalks(): [Pt, Pt][][] {
  const north: [Pt, Pt][] = [];
  for (let u = -54; u <= 54; u += 1.5) {
    const v = -11.55 + Math.abs(u) * 0.027;
    north.push([rajPoint(u, v), rajPoint(u, -15.7)]);
  }
  return [north, ...[-1, 1].map(side => {
    const path: [Pt, Pt][] = [];
    const cx = side === 1 ? 14 : 16;
    const cy = side === 1 ? 15.85 : 16;
    const pair = (u: number, v: number, a: number, b: number) =>
      path.push([rajPoint(side * u, v), rajPoint(side * a, b)]);
    for (let i = side === 1 ? 12 : 5; i > 0; i--) {
      const u = cx + i * 1.5;
      pair(u, cy - 6, u, cy - 3.4);
    }
    for (let i = 0; i <= 8; i++) {
      const x = Math.sin(i * Math.PI / 16), z = Math.cos(i * Math.PI / 16);
      pair(cx - x * 6, cy - z * 6, cx - x * 3.4, cy - z * 3.4);
    }
    for (let i = 1; i <= (side === 1 ? 8 : 2); i++) {
      const v = cy + i * 1.5;
      pair(cx - 6, v, cx - 3.4, v);
    }
    return path;
  })];
}
