import type { MapData, Pt } from './types';

// Local axes along the hotel frontage and the southern approach, in metres.
export function rajPoint(u: number, v: number): Pt {
  const a = Math.cos(0.39), b = Math.sin(0.39);
  return [1969.3 + a * u + b * v, -2176.8 - b * u + a * v];
}

export function hasRajStreet(map: MapData): boolean {
  return map.roads.some(r => r.id === 1436494149 && r.width <= 6.6);
}

/** On or right beside the hand-made footpaths, so the ordinary ones stop there. */
export function onRajWalk(map: MapData): (x: number, z: number) => boolean {
  if (!hasRajStreet(map)) return () => false;
  const quads = rajWalks().flatMap(w => w.slice(1).map((p, i) => [w[i][0], p[0], p[1], w[i][1]]));
  const near = 0.12; // the ends just meet
  return (x, z) => {
    if (Math.abs(x - 1969) > 75 || Math.abs(z + 2177) > 75) return false;
    return quads.some(q => {
      const turn = Math.sign((q[1][0]-q[0][0]) * (q[2][1]-q[1][1]) - (q[1][1]-q[0][1]) * (q[2][0]-q[1][0]));
      return q.every((a, i) => {
        const b = q[(i + 1) % 4], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1;
        // The kerb side reaches over the ordinary kerb and road edge.
        const room = i === 0 ? 1.8 : near;
        return turn * ((b[0]-a[0]) * (z-a[1]) - (b[1]-a[1]) * (x-a[0])) / l > -room;
      });
    });
  };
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
