import { polyLen, segDist, segSegDist, pointInRing } from './geo.mjs';
import { roadOffsets } from '../../src/map/roadRibbon.mjs';

const major = /^(primary|trunk)$/;
const connector = /^(primary|trunk)_link$/;
const local = /^(secondary|tertiary)(?:_link)?$/;

function design(road) {
  if (major.test(road.kind)) {
    const paired = road.oneway && road.carriageway;
    const lanes = paired ? 2 : 4;
    return { width: paired ? 6.6 : road.oneway ? 13.2 : 14.4, lanes,
      sidewalks: paired ? [-1] : [-1, 1], ...(!road.oneway ? { divider: true } : {}) };
  }
  if (connector.test(road.kind)) return null;
  if (local.test(road.kind)) return { width: 7, lanes: 2, sidewalks: [-1, 1] };
  return { width: 6 };
}

function pointsIn(flat, stride, scale = 1) {
  if (!flat) return [];
  const points = [];
  for (let i = 0; i < flat.length; i += stride) points.push([flat[i] / scale, flat[i + 1] / scale]);
  return points;
}

function nearPolyline(pts, point, distance) {
  return pts.some((b, i) => i > 0 && segDist(...point, ...pts[i - 1], ...b) < distance);
}

function pathClear(pts, width, rings, fixtures) {
  const half = width / 2;
  const offsets = roadOffsets(pts);
  const sides = [-1, 1].map(side => pts.map(([x, z], i) =>
    [x + offsets[i][0] * half * side, z + offsets[i][1] * half * side]));
  if (fixtures.some(({ p, r }) => nearPolyline(pts, p, half + r))) return false;
  for (const ring of rings) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (ring.some(p => segDist(...p, ...a, ...b) < half + 0.3)) return false;
    }
    for (const side of sides) {
      for (let i = 0; i < side.length; i++) {
        const b = side[i];
        if (pointInRing(...b, ring)) return false;
        if (i > 0 && ring.some((q, k) => segSegDist(side[i - 1], b, ring[(k + 1) % ring.length], q) < 0.3)) return false;
      }
    }
  }
  return true;
}

// Preserve all graph nodes and edge indices. A way crossing the pilot boundary can
// change section at an existing graph node without changing any traffic connection.
export function developPilotRoads(map, settings) {
  const pin = map.landmarks.find(l => l.id === settings.landmark);
  if (!pin) throw new Error(`Missing pilot landmark ${settings.landmark}`);
  const { x, z } = pin;
  const radius = settings.radius;
  if (!Number.isFinite(radius) || radius <= 0) throw new Error('Invalid pilot radius');
  const inside = ([px, pz]) => Math.hypot(px - x, pz - z) <= radius;
  map.pilot = { landmark: pin.id, radius };
  const nearby = (ring) => ring.some(([px, pz]) => Math.abs(px - x) < radius + 80 && Math.abs(pz - z) < radius + 80);
  const rings = [...map.buildings, ...map.water].map(b => b.pts).filter(nearby);
  const fixtures = [
    ...[map.market, ...map.police, ...map.ramps, ...map.foodStalls].filter(Boolean).map(p => ({ p: [p.x, p.z], r: 3 })),
    ...map.busStops.filter(b => b.sign).map(({ sign }) => ({ p: [sign.x, sign.z], r: 1.7 })),
    ...pointsIn(map.props.hoardings, 3, 10).map(p => ({ p, r: 1.3 })),
    ...pointsIn(map.props.trees, 2, 10).map(p => ({ p, r: 0.6 })),
    ...map.props.poles.flatMap(run => {
      let px = 0, pz = 0;
      return pointsIn(run, 2).map(([dx, dz]) => ({ p: [(px += dx) / 10, (pz += dz) / 10], r: 0.45 }));
    }),
  ].filter(({ p }) => inside(p));
  const edgeLists = new Map();
  for (const e of map.graph.edges) {
    let list = edgeLists.get(e.road);
    if (!list) edgeLists.set(e.road, (list = []));
    list.push(e);
  }
  const stats = { sections: 0, constrained: 0, smoothed: 0 };
  map.roads.slice().forEach((road, index) => {
    if (road.bridge || road.lift || road.tunnel || road.roundabout) return;
    const spec = design(road);
    if (!spec) return;
    const edges = edgeLists.get(index);
    if (!edges?.some(e => road.pts.slice(e.i0, e.i1 + 1).every(inside))) return;
    const pieces = [];
    for (const edge of edges) {
      const pilot = road.pts.slice(edge.i0, edge.i1 + 1).every(inside);
      const last = pieces.at(-1);
      if (last?.pilot === pilot && last.end === edge.i0) {
        last.end = edge.i1;
        last.edges.push(edge);
      } else {
        pieces.push({ pilot, start: edge.i0, end: edge.i1, edges: [edge] });
      }
    }
    const replacements = [];
    pieces.forEach(({ pilot, start, end, edges: sectionEdges }, pieceIndex) => {
      const pts = road.pts.slice(start, end + 1);
      const out = { ...road, pts };
      if (pilot) {
        const loX = Math.min(...pts.map(p => p[0])) - 20, hiX = Math.max(...pts.map(p => p[0])) + 20;
        const loZ = Math.min(...pts.map(p => p[1])) - 20, hiZ = Math.max(...pts.map(p => p[1])) + 20;
        const boundsOverlap = ring => Math.min(...ring.map(p => p[0])) <= hiX && Math.max(...ring.map(p => p[0])) >= loX &&
          Math.min(...ring.map(p => p[1])) <= hiZ && Math.max(...ring.map(p => p[1])) >= loZ;
        const blockers = rings.filter(boundsOverlap);
        const fixed = fixtures.filter(({ p: [px, pz] }) => px >= loX && px <= hiX && pz >= loZ && pz <= hiZ);
        const graphPoints = new Set(sectionEdges.flatMap(e => [e.i0 - start, e.i1 - start]));
        const smoothed = pts.map((p, i) => {
          if (graphPoints.has(i) || i === 0 || i === pts.length - 1) return p;
          const a = pts[i - 1], b = pts[i + 1];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 30 || segDist(...p, ...a, ...b) > 1.2) return p;
          return p.map((v, j) => Math.round((v * 0.6 + (a[j] + b[j]) * 0.2) * 10) / 10);
        });
        if (smoothed.every(inside) && pathClear(smoothed, Math.min(road.width, spec.width), blockers, fixed)) {
          out.pts = smoothed;
          stats.smoothed += smoothed.filter((p, i) => p.some((v, j) => v !== pts[i][j])).length;
        }
        const width = spec.width <= road.width || pathClear(out.pts, spec.width, blockers, fixed) ? spec.width : road.width;
        Object.assign(out, spec, { pilot: true, width });
        if (width !== spec.width) stats.constrained++;
        stats.sections++;
      }
      const ri = pieceIndex === 0 ? index : map.roads.length;
      map.roads[ri] = out;
      replacements.push(ri);
      for (const edge of sectionEdges) {
        edge.road = ri;
        edge.i0 -= start;
        edge.i1 -= start;
        edge.len = Math.round(polyLen(out.pts.slice(edge.i0, edge.i1 + 1)) * 10) / 10;
      }
    });
    if (replacements.length > 1) {
      for (const stop of map.busStops) {
        if (stop.road !== index) continue;
        let best = Infinity;
        for (const ri of replacements) {
          map.roads[ri].pts.forEach((p, i, pts) => {
            if (!i) return;
            const distance = segDist(stop.x, stop.z, ...pts[i - 1], ...p);
            if (distance >= best) return;
            best = distance;
            stop.road = ri;
          });
        }
      }
    }
  });
  console.log(`Bus Stand pilot: ${stats.sections} road sections, ${stats.constrained} width constraints, ${stats.smoothed} smoothed points`);
}
