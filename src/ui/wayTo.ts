import type { Arc, EdgePoint, RoadGraph } from '../ai/graph';
import type { Pt } from '../map/types';

// The way to a pin on the city map (task A.12, Bunny 2026-12-30): tap a place, press Go, and the
// way along the roads shows on both maps. What you have passed disappears, and if you leave it a
// new way is found from where you are.

/** How much longer a metre of each road counts for a vehicle: big roads first, but no long way round. */
const KIND_COST: Record<string, number> = { unclassified: 1.1, residential: 1.35, road: 1.35, service: 1.8, living_street: 1.8 };
const WRONG_WAY = 3;
/** The nearest road may be this far from you or from the pin. */
const ROAD_M = 2500;
/** Further from the line than this you have left it; then a new way, once you moved as far again. */
const LEFT_M = 40;
/** Your place on the line is looked for this far ahead of the last one. */
const LOOK_M = 120;
const PIN_M = 25; // this near the pin you are there
const ROAD_END_M = 18; // or at the end of the road, when the pin stands in a building or a yard
const YARD_M = 120;

export interface Way {
  line: Pt[];
  /** metres along the roads */
  length: number;
  /** metres from the end of the road to the pin */
  off: number;
}

export function lengthOf(pts: readonly Pt[]): number {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return d;
}

/** "1.4 km", "350 m" */
export function distText(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`;
}

export class WayFinder {
  /** Road edges you can reach from the rest of the city (a few short roads touch nothing). */
  private connected: Set<number> | null = null;

  constructor(private readonly graph: RoadGraph) {}

  /** The way from `a` to `b`, or null when no road leads there. */
  find(a: { x: number; z: number }, b: { x: number; z: number }, foot: boolean): Way | null {
    const from = this.road(a), to = this.road(b);
    if (!from || !to) return null;
    const roads = this.graph.map.roads;
    const weigh = (arc: Arc): number => (foot ? 1 : (KIND_COST[roads[arc.road].kind] ?? 1) * (arc.legal ? 1 : WRONG_WAY));
    const line = this.graph.path(from, to, 20000, weigh);
    return line && { line, length: lengthOf(line), off: Math.hypot(b.x - to.x, b.z - to.z) };
  }

  private road(p: { x: number; z: number }): EdgePoint | null {
    const ok = (this.connected ??= this.biggest());
    return this.graph.nearest(p.x, p.z, ROAD_M, (e) => ok.has(e));
  }

  private biggest(): Set<number> {
    const { out } = this.graph;
    const seen = new Uint8Array(out.length);
    let best = new Set<number>();
    for (let s = 0; s < out.length; s++) {
      if (seen[s]) continue;
      const edges = new Set<number>(), todo = [s];
      seen[s] = 1;
      while (todo.length) for (const arc of out[todo.pop()!]) {
        edges.add(arc.edge);
        if (!seen[arc.to]) (seen[arc.to] = 1), todo.push(arc.to);
      }
      if (edges.size > best.size) best = edges;
    }
    return best;
  }
}

/** Following a way: what is left of it from where you are. */
export class WayGuide {
  /** What is left, from the point nearest to you. */
  rest: Pt[] = [];
  /** metres left, with the last bit off the road */
  left = 0;
  /** metres between you and the line */
  aside = 0;
  private way: Way;
  /** `upTo[i]`: metres from the start to point i */
  private upTo: number[] = [];
  private i = 0;
  private asked: { x: number; z: number };

  constructor(private readonly finder: WayFinder, readonly pin: { x: number; z: number }, way: Way, at: { x: number; z: number }) {
    this.way = way;
    this.asked = at;
    this.take(way);
    this.follow(at);
  }

  private take(way: Way): void {
    this.way = way;
    this.i = 0;
    this.upTo = [0];
    for (let i = 1; i < way.line.length; i++) this.upTo.push(this.upTo[i - 1] + Math.hypot(way.line[i][0] - way.line[i - 1][0], way.line[i][1] - way.line[i - 1][1]));
    this.rest = way.line.map(([x, z]): Pt => [x, z]);
  }

  /** You are at `p` now. True when you have arrived. */
  update(p: { x: number; z: number }, foot: boolean): boolean {
    this.follow(p);
    if (this.aside > LEFT_M && Math.hypot(p.x - this.asked.x, p.z - this.asked.z) > LEFT_M) {
      this.asked = { x: p.x, z: p.z };
      const way = this.finder.find(p, this.pin, foot);
      if (way) {
        this.take(way);
        this.follow(p);
      }
    }
    if (Math.hypot(this.pin.x - p.x, this.pin.z - p.z) < PIN_M) return true;
    const [ex, ez] = this.way.line[this.way.line.length - 1];
    return this.way.off < YARD_M && Math.hypot(ex - p.x, ez - p.z) < ROAD_END_M;
  }

  private follow(p: { x: number; z: number }): void {
    const { line } = this.way, n = Math.min(this.i + 1, line.length - 1);
    // Metres along the line where you were last, so a long straight road never hides what follows it.
    const start = this.upTo[n] - Math.hypot(line[n][0] - this.rest[0][0], line[n][1] - this.rest[0][1]);
    let best = Infinity, bi = this.i, bx = line[this.i][0], bz = line[this.i][1];
    for (let i = this.i; i < line.length - 1 && this.upTo[i] <= start + LOOK_M; i++) {
      const [ax, az] = i === this.i ? this.rest[0] : line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)));
      const x = ax + dx * t, z = az + dz * t, d = Math.hypot(p.x - x, p.z - z);
      if (d < best) [best, bi, bx, bz] = [d, i, x, z];
    }
    if (best === Infinity) best = Math.hypot(p.x - bx, p.z - bz);
    if (bi > this.i) this.rest.splice(0, bi - this.i);
    this.i = bi;
    this.rest[0] = [bx, bz];
    this.aside = best;
    const next = line[Math.min(bi + 1, line.length - 1)];
    this.left = this.upTo[line.length - 1] - this.upTo[Math.min(bi + 1, line.length - 1)] + Math.hypot(next[0] - bx, next[1] - bz) + this.way.off;
  }
}
