import { beforeAll, describe, expect, it } from 'vitest';
import { loadRealMapWithTerrain } from './realMap';
import { RoadGraph } from '../src/ai/graph';
import type { MapData, Pt } from '../src/map/types';
import { buildPlaces } from '../src/ui/places';
import { WayFinder, WayGuide, lengthOf, type Way } from '../src/ui/wayTo';

// The way to a pin on the city map (task A.12), on the real map.
let map: MapData, graph: RoadGraph, finder: WayFinder;
beforeAll(async () => {
  map = await loadRealMapWithTerrain();
  graph = new RoadGraph(map);
  finder = new WayFinder(graph);
}, 60000);

const straight = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const spot = (id: string): { x: number; z: number } => {
  const p = buildPlaces(map).find((q) => q.id === id)!;
  return p.gate ?? p;
};
/** Points every `step` metres along a line. */
const walk = (line: readonly Pt[], step: number): { x: number; z: number }[] => {
  const out: { x: number; z: number }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / step));
    for (let k = 1; k <= n; k++) out.push({ x: ax + (dx * k) / n, z: az + (dz * k) / n });
  }
  return out;
};

describe('finding the way', () => {
  it('leads to every named place, on roads all the way, without big detours', () => {
    const from = spot('fort');
    for (const p of buildPlaces(map)) {
      if (p.kind === 'water') continue;
      const to = p.gate ?? p, way = finder.find(from, to, false);
      expect(way, p.en).not.toBeNull();
      expect(way!.off, p.en).toBeLessThan(125);
      if (straight(from, to) > 500) expect(way!.length / straight(from, to), p.en).toBeLessThan(2.5);
      for (const q of walk(way!.line, 60)) expect(graph.nearest(q.x, q.z, 5)?.dist ?? 99, p.en).toBeLessThan(1);
    }
  }, 60000);

  it('ends at the gate of the palace, the villas and the college', () => {
    const from = spot('fort');
    for (const id of ['palace', 'villas', 'kmc']) {
      const p = buildPlaces(map).find((q) => q.id === id)!;
      expect(p.gate, id).toBeDefined();
      expect(finder.find(from, p.gate!, false)!.off, id).toBeLessThan(120);
    }
    expect(finder.find(from, spot('palace'), false)!.off).toBeLessThan(12);
  });

  it('on foot it is never longer than by vehicle', () => {
    for (const id of ['palace', 'villas', 'gattu', 'station']) {
      const a = spot('fort'), b = buildPlaces(map).some((p) => p.id === id) ? spot(id) : spot('gattu');
      expect(finder.find(a, b, true)!.length).toBeLessThanOrEqual(finder.find(a, b, false)!.length + 0.01);
    }
  });

  it('starts and ends on roads that belong to the rest of the city', () => {
    // From the middle of every short road that touches no other.
    const seen = new Set<number>();
    const reach = [0];
    const start = graph.nearest(spot('fort').x, spot('fort').z, 300)!;
    reach[0] = map.graph.edges[start.edge].a;
    const nodes = new Set(reach);
    while (reach.length) for (const a of graph.out[reach.pop()!]) {
      seen.add(a.edge);
      if (!nodes.has(a.to)) nodes.add(a.to), reach.push(a.to);
    }
    const lonely = map.graph.edges.map((_, i) => i).filter((i) => !seen.has(i));
    expect(lonely.length).toBeGreaterThan(0);
    for (const i of lonely.slice(0, 20)) {
      const e = map.graph.edges[i], [x, z] = map.graph.nodes[e.a];
      expect(finder.find({ x, z }, spot('fort'), false), `edge ${i}`).not.toBeNull();
    }
  });
});

describe('it follows the way you turn', () => {
  const yawOf = (g: WayGuide, s = 8): number => Math.atan2(g.pointAt(s).x - g.pointAt(0).x, g.pointAt(s).z - g.pointAt(0).z);
  const start = (a: string, b: string, foot = false): { g: WayGuide; p: { x: number; z: number } } => {
    const from = spot(a), to = spot(b), way = finder.find(from, to, foot)!, g = new WayGuide(finder, to, way, from, foot);
    // On the road, a little way along.
    for (const q of walk(way.line, 5).slice(0, 60)) g.update(q, foot, undefined, 0);
    const { x, z } = g.pointAt(0);
    return { g, p: { x, z } };
  };
  /** Whether the way goes on the way you face, not back. */
  const ahead = (g: WayGuide, yaw: number): boolean => Math.cos(yawOf(g) - yaw) > 0;

  it('turn round in a vehicle and there is a new way, once, not for a short look back', () => {
    for (const [a, b] of [['fort', 'station'], ['station', 'villas'], ['fort', 'busstand'], ['busstand', 'kmc']]) {
      const { g, p } = start(a, b), back = yawOf(g) + Math.PI, before = g.turn;
      for (let t = 0; t <= 500; t += 100) g.update(p, false, back, t);
      expect(g.turn, `${a} to ${b}: a short look back changes nothing`).toBe(before);
      for (let t = 600; t <= 3000; t += 100) g.update(p, false, back, t);
      expect(g.turn, `${a} to ${b}: looked for once`).toBe(before + 1);
      expect(g.rest[g.rest.length - 1]).toEqual(finder.find(p, spot(b), false)!.line.at(-1));
    }
  });

  it('on two-way roads that new way mostly goes on the way you face', () => {
    let tried = 0, on = 0;
    for (const [a, b] of [['fort', 'station'], ['station', 'villas'], ['fort', 'busstand'], ['busstand', 'kmc'], ['kmc', 'fort']]) {
      const way = finder.find(spot(a), spot(b), false)!;
      for (const p of walk(way.line, 20).filter((_, i) => i % 6 === 3)) {
        const e = graph.nearest(p.x, p.z, 5)!;
        if (map.roads[map.graph.edges[e.edge].road].oneway || straight(p, spot(b)) < 400) continue;
        const g = new WayGuide(finder, spot(b), finder.find(p, spot(b), false)!, p), back = yawOf(g) + Math.PI;
        for (let t = 0; t <= 1000; t += 100) g.update(p, false, back, t);
        tried++;
        if (ahead(g, back)) on++;
      }
    }
    expect(tried).toBeGreaterThan(20);
    expect(on / tried, `${on} of ${tried}`).toBeGreaterThan(0.6); // else it is a dead end or a long way round
  });

  it('take another turn and there is a new way within 45 metres, not back to the corner', () => {
    let tried = 0, on = 0;
    const { g: first } = start('fort', 'station');
    const line = first.rest.map(([x, z]): Pt => [x, z]);
    for (let n = 0; n < map.graph.nodes.length; n++) {
      const [nx, nz] = map.graph.nodes[n], i = line.findIndex(([x, z]) => Math.hypot(x - nx, z - nz) < 0.5);
      if (i < 1 || i > line.length - 3) continue;
      for (const arc of graph.out[n]) {
        const pts = graph.points(arc), len = lengthOf(pts);
        if (!arc.legal || len < 60 || walk(pts, 5).slice(8).some((q) => line.some(([x, z]) => Math.hypot(x - q.x, z - q.z) < 25))) continue;
        const g = new WayGuide(finder, spot('station'), { line, length: lengthOf(line), off: 0 }, { x: line[0][0], z: line[0][1] });
        for (const q of walk(line.slice(0, i + 1), 5)) g.update(q, false, undefined, 0);
        const turn = g.turn;
        let last = { x: nx, z: nz }, d = 0, yaw = 0;
        for (const q of walk(pts, 5)) {
          yaw = Math.atan2(q.x - last.x, q.z - last.z);
          d += straight(last, q);
          if (d > 45) break;
          g.update(q, false, yaw, d * 100); // 10 m/s
          last = q;
        }
        tried++;
        expect(g.turn, `off at ${nx}, ${nz}`).toBeGreaterThan(turn);
        if (ahead(g, yaw)) on++;
      }
    }
    expect(tried).toBeGreaterThan(5);
    expect(on / tried).toBeGreaterThan(0.6); // the rest are dead ends, or going back is much shorter
  });

  it('is quick to find', () => {
    const t = performance.now();
    for (let i = 0; i < 20; i++) finder.find(spot('gattu'), spot('villas'), false, i);
    console.log(`one way across the city: ${((performance.now() - t) / 20).toFixed(1)} ms`);
  });
});

describe('following it', () => {
  const guide = (a: string, b: string): { way: Way; g: WayGuide; from: { x: number; z: number }; to: { x: number; z: number } } => {
    const from = spot(a), to = spot(b), way = finder.find(from, to, false)!;
    return { way, from, to, g: new WayGuide(finder, to, way, from) };
  };

  it('what you passed disappears, the distance goes down, and at the end you are there', () => {
    const { way, g } = guide('fort', 'palace');
    let left = g.left, there = false, n = 0;
    expect(left).toBeCloseTo(way.length + way.off, -1);
    for (const p of walk(way.line, 2)) {
      there = g.update(p, false);
      expect(g.left).toBeLessThanOrEqual(left + 0.01);
      expect(g.aside).toBeLessThan(0.5);
      expect(straight({ x: g.rest[0][0], z: g.rest[0][1] }, p)).toBeLessThan(0.5);
      expect(g.left - way.off).toBeCloseTo(lengthOf(g.rest), 3);
      left = g.left;
      if (there) break;
      n++;
    }
    expect(there).toBe(true);
    expect(n).toBeGreaterThan(300);
  });

  it('goes on after a straight stretch longer than it looks ahead', () => {
    const line: Pt[] = [[0, 0], [400, 0], [400, 300], [900, 300]];
    const g = new WayGuide(finder, { x: 900, z: 300 }, { line, length: lengthOf(line), off: 0 }, { x: 0, z: 0 });
    for (const p of walk(line, 3)) {
      g.update(p, false);
      expect(g.aside).toBeLessThan(0.01);
    }
    expect(g.left).toBeLessThan(1);
  });

  it('driving beside the line or cutting a corner a little keeps it', () => {
    const { way, g } = guide('fort', 'palace');
    const before = way.line[way.line.length - 1];
    for (const p of walk(way.line, 5).slice(0, 80)) g.update({ x: p.x + 9, z: p.z - 9 }, false);
    expect(g.rest[g.rest.length - 1]).toEqual(before);
    expect(g.left).toBeLessThan(way.length - 250);
  });

  it('leave it and there is a new way from where you are, not a new one every frame', () => {
    let asked = 0;
    const counting = Object.assign(Object.create(finder) as WayFinder, { find: (...a: Parameters<WayFinder['find']>) => (asked++, finder.find(...a)) });
    const to = spot('palace'), from = spot('fort'), g = new WayGuide(counting, to, finder.find(from, to, false)!, from);
    // The other way, along the road to the villas.
    const away = walk(finder.find(from, spot('villas'), false)!.line, 2).slice(0, 500);
    for (const p of away) expect(g.update(p, false)).toBe(false);
    const p = away[away.length - 1];
    expect(g.aside).toBeLessThan(45);
    expect(asked).toBeGreaterThan(0);
    expect(asked).toBeLessThan(52);
    expect(g.left).toBeCloseTo(finder.find(p, to, false)!.length, -2);
    // Standing far from any road asks once, not all the time.
    const field = { x: map.playArea.minX + 5, z: map.playArea.minZ + 5 };
    g.update(field, false);
    asked = 0;
    for (let i = 0; i < 300; i++) g.update(field, false);
    expect(asked).toBe(0);
  });

  it('a pin away from the road counts as reached at the pin, one in a yard at the road by it', () => {
    const road = graph.nearest(spot('fort').x, spot('fort').z, 300)!;
    const yard = { x: road.x, z: road.z }, way = finder.find(spot('villas'), yard, false)!;
    const a = { x: way.line[0][0], z: way.line[0][1] };
    const inYard = new WayGuide(finder, { x: yard.x + 60, z: yard.z }, { ...way, off: 60 }, a);
    const far = new WayGuide(finder, { x: yard.x + 400, z: yard.z }, { ...way, off: 400 }, a);
    let [n, m] = [false, false];
    for (const p of walk(way.line, 3)) {
      n ||= inYard.update(p, false);
      m ||= far.update(p, false);
    }
    expect([n, m]).toEqual([true, false]);
    expect(far.update({ x: yard.x + 390, z: yard.z }, true)).toBe(true);
  });
});
