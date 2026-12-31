import type { RoadGraph } from '../../../src/ai/graph';
import type { MapData, Pt } from '../../../src/map/types';
import type { Way } from './screens';

/** A rider's way to you as the game makes it: from a road 90 to 140 m off, along the roads. */
export function wayTo(graph: RoadGraph, map: MapData, x: number, z: number): Way {
  let line: Pt[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, from = graph.nearest(x + Math.sin(a) * 130, z + Math.cos(a) * 130, 80), to = graph.nearest(x, z, 300), p = from && to ? graph.path(from, to) : null;
    // The way with the most corners looks best on a small map.
    if (p && p.length > line.length && p.length < 16) line = p;
  }
  if (line.length < 2) throw new Error('No road near for the sample map');
  const near = (p: Pt): boolean => Math.abs(p[0] - x) < 600 && Math.abs(p[1] - z) < 600;
  return { roads: map.roads.filter((r) => r.pts.some(near)).map((r) => ({ pts: r.pts, width: r.width })), line: [...line, [x, z]], me: [x, z] };
}
