import { expect, it } from 'vitest';
import { flyoverPiers, roadProfile } from '../src/map/roads';
import { railBridgePiers, railProfile } from '../src/map/rail';
import { groundY } from '../src/map/terrain';
import type { Pt } from '../src/map/types';
import { loadRealMapWithTerrain } from './realMap';

const tunnels = [374243404, 620907579, 620907581, 742969443, 744432651, 749180395,
  1073480603, 1076248207, 1130927090, 1284936068];

type Segment = { a: Pt; b: Pt; ya: number; yb: number; width: number };
function makeSegments(points: Pt[], heights: number[], width: number): Segment[] {
  return points.slice(1).map((b, i) => ({ a: points[i], b, ya: heights[i], yb: heights[i + 1], width }));
}

function cross(left: Segment, right: Segment): number | null {
  const [ax, az] = left.a, [bx, bz] = right.a;
  const ux = left.b[0] - ax, uz = left.b[1] - az, vx = right.b[0] - bx, vz = right.b[1] - bz;
  const determinant = ux * vz - uz * vx;
  if (Math.abs(determinant) < 1e-6) return null;
  const t = ((bx - ax) * vz - (bz - az) * vx) / determinant;
  const u = ((bx - ax) * uz - (bz - az) * ux) / determinant;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  const closeToEnd = (n: number) => n < 1e-6 || n > 1 - 1e-6;
  if (closeToEnd(t) && closeToEnd(u)) return null; // this is a road join
  return (right.ya + (right.yb - right.ya) * u) - (left.ya + (left.yb - left.ya) * t);
}

it('audits mapped road and rail bridge piers and every mapped underpass', async () => {
  const map = await loadRealMapWithTerrain();
  const roads = map.roads.map(road => {
    const { pts, y } = roadProfile(road);
    return { road, segments: makeSegments(pts, y, road.width) };
  });
  const rails = map.rail.map((run, i) => {
    const p = railProfile(run);
    return { id: i, bridge: !!run.bridge, segments: makeSegments(p.map(v => v.p), p.map(v => v.h + 0.05), 4.6) };
  });
  const crossings = (lower: Segment[], upper: Segment[]): number[] => lower.flatMap(a => upper.flatMap(b => {
    const h = cross(a, b);
    return h === null ? [] : [Math.round(h * 100) / 100];
  }));
  const examinedUnderpasses = roads.filter(row => tunnels.includes(row.road.id)).map(({ road, segments }) => ({
    id: road.id,
    rail: rails.flatMap(run => crossings(segments, run.segments)),
    road: roads.filter(other => other.road.bridge).flatMap(other => crossings(segments, other.segments)),
  }));
  const examinedBridges = roads.filter(row => row.road.bridge).map(({ road, segments }) => ({
    id: road.id,
    road: roads.filter(other => other.road !== road && !tunnels.includes(other.road.id)).flatMap(other =>
      crossings(other.segments, segments).filter(height => height > 0.75)),
    rail: rails.flatMap(run => crossings(run.segments, segments).filter(height => height > 0.75)),
  }));
  // Current OSM maps this crossing as two NH44 decks above an ordinary road.
  const estateRoad = examinedUnderpasses.find(row => row.id === 1073480603);
  expect(estateRoad?.rail).toEqual([]);
  expect(estateRoad?.road).toHaveLength(2);
  expect(estateRoad?.road.every(height => height > 5)).toBe(true);
  const pillars = flyoverPiers(map);
  const railPillars = railBridgePiers(map);
  const barrierCount = (x: number, z: number, top: number, r: number): number => roads.reduce((n, row) =>
    n + Number(row.segments.some(({ a, b, ya, yb, width }) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = dx * dx + dz * dz;
      if (length < 0.01) return false;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / length));
      return ya + (yb - ya) * t <= top + 0.25 && Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < width / 2 + r;
    })), 0);
  const culprits = pillars.filter(([x, z, , top]) => barrierCount(x, z, top, 1.4));
  const railCulprits = railPillars.filter(({ x, z, top }) => barrierCount(x, z, top, 2));
  const canopies = map.props.canopies ?? [];
  expect(canopies.map(({ id }) => id)).toEqual([616323627, 619408489]);
  for (const { posts, clearance } of canopies) {
    expect(posts.length).toBeGreaterThanOrEqual(2);
    for (const [x, z] of posts) expect(barrierCount(x, z, groundY(x, z) + clearance, 0.2)).toBe(0);
  }
  console.log(JSON.stringify({ examinedUnderpasses, examinedBridges, railBridges: rails.filter(run => run.bridge).map(run => run.id),
    roadPiers: pillars.length, railPiers: railPillars.length, culprits, railCulprits }));
  expect(examinedUnderpasses).toHaveLength(tunnels.length);
  expect(pillars.every(([x, z, , top]) => top > groundY(x, z))).toBe(true);
  expect(culprits).toEqual([]);
  expect(railCulprits).toEqual([]);
}, 90000);
