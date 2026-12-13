import transportGrounds from '../../src/map/transportGrounds.json' with { type: 'json' };
import plots from './busstand-plots.json' with { type: 'json' };
import { pointInRing, segDist, segSegDist } from './geo.mjs';

function pathsNear(a, b, clearance, closed) {
  return a.some((p, i) => b.some((q, j) => (j || closed) &&
    segSegDist(p, a[(i + 1) % a.length], q, b[(j + b.length - 1) % b.length]) < clearance));
}

export function developBusStandHub(map, styles) {
  const pin = map.landmarks.find(l => l.id === map.pilot.landmark);
  const reserved = [
    ...map.buildings.map(b => b.pts),
    ...map.water.map(w => w.pts),
    ...map.parks.map(p => p.pts),
    transportGrounds.busClearGround,
    transportGrounds.busApron,
  ];
  for (const { id, name, floors, pts } of plots) {
    const x = pts.reduce((sum, p) => sum + p[0], 0) / pts.length;
    const z = pts.reduce((sum, p) => sum + p[1], 0) / pts.length;
    if (pts.some(([px, pz]) => Math.hypot(px - pin.x, pz - pin.z) > map.pilot.radius)) continue;
    const near = p => Math.abs(p[0] - x) < 45 && Math.abs(p[1] - z) < 45;
    const nearby = (line, reach) => {
      for (let j = 1; j < line.length; j++) {
        if (segDist(x, z, ...line[j - 1], ...line[j]) >= reach + 30) continue;
        if (pathsNear(pts, line.slice(j - 1, j + 1), reach, false)) return true;
      }
      return false;
    };
    const occupied = reserved.some(r => (r.some(near) || pointInRing(x, z, r)) &&
      (r.some(p => pointInRing(...p, pts)) || pts.some(p => pointInRing(...p, r)) || pathsNear(pts, r, 1.5, true)));
    if (occupied) throw new Error(`Bus Stand plot ${id} meets a building or reserved ground`);
    if (map.roads.some(road => nearby(road.pts, road.width / 2 + 2)) ||
        map.pedestrianWays.some(path => nearby(path.pts, path.width / 2 + 1.5)) ||
        map.rail.some(run => nearby(run.pts, 8)) ||
        map.props.boundaryWays.some(way => nearby(way.pts, 1.5)) ||
        map.props.worship.some(w => Math.hypot(x - w.x, z - w.z) < 30)) {
      throw new Error(`Bus Stand plot ${id} meets a protected transport route, boundary or worship site`);
    }
    if (id === 'stand') {
      const stands = map.props.autoStands;
      const stand = stands.findIndex((px, i) => i % 4 === 0 && Math.hypot(px / 10 - x, stands[i + 1] / 10 - z) < 10);
      if (stand < 0) throw new Error('Missing Bus Stand auto queue');
      stands.splice(stand, 4, Math.round((x - 1) * 10), Math.round(z * 10), 180, 3);
      const posts = [[x - 2.25, z - 9.6], [x + 2.25, z - 9.6], [x - 2.25, z + 9.6], [x + 2.25, z + 9.6]];
      map.pilot.autoTaxi = { x, z, name, canopy: { pts, posts, clearance: 3.6 } };
    } else {
      map.buildings.push({ pts, h: Math.round(32 * floors) / 10, style: id === 'houses' ? styles.colony : styles.market, hub: id });
    }
    reserved.push(pts);
    console.log(`Bus Stand infill: ${name} at ${x}, ${z}${floors ? ` (${floors} floors)` : ''}`);
  }
}
