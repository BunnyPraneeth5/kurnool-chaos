// Street corners (Bunny, 2026-12-29): one clean outline for every junction on a highway or main road.
// The roads that meet are joined into one surface and its inner corners are rounded, the way real
// kerbs run. The game puts the kerb and footpath along that outline, asphalt in the rounded corners
// and a garden in the middle of a circle. Nothing here overlaps a road, so nothing is built twice.
//
// How: d(p) = distance from p to the nearest road edge. Growing the roads by R and shrinking them
// again by R ("closing") fills every inner corner with an arc of radius R and leaves straight edges
// exactly where they are.

const R = 4; // m, corner radius
const CELL = 0.8; // m, grid for the outline
const ARM = 12; // m of each arm beyond the junction's own half width
const WALK_REACH = 8; // m: a footpath goes this far round the corner into a road that has none
const MIN_ISLAND = 9, MAX_ISLAND = 1100; // m², the garden in the middle of a circle
const MIN_ROUND = 3; // m, the smallest round garden in a ragged hole
const ISLAND_GAP = 0.45; // m from its kerb to the road
const TILE = 16;

const key = (i, j) => (i + 65536) * 131072 + (j + 65536);
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;

function segDist(px, pz, s) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - s.ax) * dx + (pz - s.az) * dz) / l2)) : 0;
  return Math.sqrt((px - s.ax - t * dx) ** 2 + (pz - s.az - t * dz) ** 2);
}

function inRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** Buckets of segments, each filed in every tile within `reach` of it. */
function bucket(segs, reach) {
  const cells = new Map();
  for (const s of segs) {
    const m = reach + (s.hw ?? 0);
    for (let i = Math.floor((Math.min(s.ax, s.bx) - m) / TILE); i <= Math.floor((Math.max(s.ax, s.bx) + m) / TILE); i++) {
      for (let j = Math.floor((Math.min(s.az, s.bz) - m) / TILE); j <= Math.floor((Math.max(s.az, s.bz) + m) / TILE); j++) {
        const k = key(i, j);
        if (cells.has(k)) cells.get(k).push(s);
        else cells.set(k, [s]);
      }
    }
  }
  return (x, z) => cells.get(key(Math.floor(x / TILE), Math.floor(z / TILE))) ?? [];
}

/** Outline of field = level: chains of points with higher values on the (dz, -dx) side. */
function outline(field, level) {
  const next = new Map(), at = new Map();
  const cut = (i0, j0, v0, i1, j1, v1) => {
    const horizontal = j0 === j1;
    const k = `${horizontal ? 'h' : 'v'}${Math.min(i0, i1)},${Math.min(j0, j1)}`;
    if (!at.has(k)) {
      const t = (level - v0) / (v1 - v0);
      at.set(k, [(i0 + (i1 - i0) * t) * CELL, (j0 + (j1 - j0) * t) * CELL]);
    }
    return k;
  };
  for (const [, [i, j, v00]] of field) {
    if (Math.abs(v00 - level) > CELL * 1.6) continue; // a distance: the outline is not in this square
    const b = field.get(key(i + 1, j)), c = field.get(key(i + 1, j + 1)), d = field.get(key(i, j + 1));
    if (!b || !c || !d) continue;
    const p = [[i, j, v00], [i + 1, j, b[2]], [i + 1, j + 1, c[2]], [i, j + 1, d[2]]];
    const inn = p.map((q) => q[2] < level);
    if (inn.every(Boolean) || !inn.some(Boolean)) continue;
    // Walk round the square: where it goes from inside to outside, and from outside to inside.
    const out = [], back = [];
    for (let e = 0; e < 4; e++) {
      const q = p[e], r = p[(e + 1) % 4];
      if (inn[e] === inn[(e + 1) % 4]) continue;
      (inn[e] ? out : back).push(cut(...q, ...r));
    }
    out.forEach((from, n) => next.set(from, back[out.length === 2 ? (n + 1) % 2 : 0]));
  }
  const starts = new Set(next.keys());
  for (const to of next.values()) starts.delete(to);
  const chains = [], used = new Set();
  const follow = (from) => {
    const pts = [];
    let k = from;
    while (k !== undefined && !used.has(k)) {
      used.add(k);
      pts.push(at.get(k));
      k = next.get(k);
    }
    const ring = k === from;
    return { pts, ring };
  };
  for (const s of starts) chains.push(follow(s));
  for (const s of next.keys()) if (!used.has(s)) chains.push(follow(s));
  return chains;
}

const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

/** Douglas-Peucker. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1];
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(pts[i][0], pts[i][1], { ax: a[0], az: a[1], bx: b[0], bz: b[1] });
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tol) return [a, b];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}
const simplifyRing = (pts, tol) => {
  const h = Math.floor(pts.length / 2);
  return [...simplify(pts.slice(0, h + 1), tol).slice(0, -1), ...simplify([...pts.slice(h), pts[0]], tol).slice(0, -1)];
};

/** A ring made bigger by `m` metres. */
function grow(line, m) {
  const turn = Math.sign(area(line));
  return line.map((p, i) => {
    const a = line[(i + line.length - 1) % line.length], b = line[(i + 1) % line.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [r2(p[0] + ((b[1] - a[1]) / l) * m * turn), r2(p[1] - ((b[0] - a[0]) / l) * m * turn)];
  });
}

/**
 * `keepOut` = [x, z, r] places laid out by hand. Returns { spots, kerbs, fills, islands }:
 * spots [x, z, r] where this outline takes over from the plain strips beside the roads.
 */
export function streetCorners({ roads, nodes, edges }, keepOut) {
  const ground = (r) => r.id !== -1 && !r.bridge && !r.tunnel;
  const arms = new Map();
  for (const e of edges) for (const n of [e.a, e.b]) {
    const l = arms.get(n) ?? [];
    l.push({ road: roads[e.road], lift: roads[e.road].lift?.[n === e.a ? e.i0 : e.i1] ?? 0 });
    arms.set(n, l);
  }
  const spots = [];
  for (const [n, list] of arms) {
    if (list.length < 3 || list.some((a) => !ground(a.road) || a.lift > 0.05)) continue;
    if (!list.some((a) => a.road.sidewalks?.length || /^(trunk|primary|secondary)$/.test(a.road.kind))) continue;
    const [x, z] = nodes[n];
    if (keepOut.some(([kx, kz, r]) => Math.hypot(kx - x, kz - z) < r)) continue;
    spots.push([x, z, r1(Math.max(...list.map((a) => a.road.width)) / 2 + ARM)]);
  }
  spots.sort((p, q) => p[0] - q[0] || p[1] - q[1]);

  const segs = [];
  for (const road of roads) {
    if (!ground(road)) continue;
    for (let i = 1; i < road.pts.length; i++) {
      if ((road.lift?.[i] ?? 0) > 0.05 || (road.lift?.[i - 1] ?? 0) > 0.05) continue;
      const [a, b] = [road.pts[i - 1], road.pts[i]];
      segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], hw: road.width / 2, walk: !!road.sidewalks?.length });
    }
  }
  const FAR = R + WALK_REACH;
  const near = bucket(segs, R + 1), walks = bucket(segs.filter((s) => s.walk), FAR);
  const edge = (x, z, walk) => {
    let d = walk ? FAR : R + 1;
    for (const s of (walk ? walks : near)(x, z)) d = Math.min(d, segDist(x, z, s) - s.hw);
    return d;
  };
  const inSpot = (x, z, m = 0) => spotsNear(x, z).some((s) => (s.ax - x) ** 2 + (s.az - z) ** 2 < (s.hw + m) ** 2);
  const spotsNear = bucket(spots.map(([x, z, r]) => ({ ax: x, az: z, bx: x, bz: z, hw: r })), R + 3);

  const d = new Map();
  for (const [x, z, r] of spots) {
    const m = r + R + 4;
    for (let i = Math.floor((x - m) / CELL); i <= Math.ceil((x + m) / CELL); i++) {
      for (let j = Math.floor((z - m) / CELL); j <= Math.ceil((z + m) / CELL); j++) {
        if ((i * CELL - x) ** 2 + (j * CELL - z) ** 2 > m * m) continue;
        const k = key(i, j);
        if (d.has(k)) continue;
        d.set(k, [i, j, edge(i * CELL, j * CELL)]);
      }
    }
  }
  const grown = [];
  for (const { pts, ring } of outline(d, R)) {
    for (let i = ring ? 0 : 1; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i];
      grown.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1] });
    }
  }
  const grownNear = bucket(grown, R + 1);
  const closed = new Map(), added = new Map();
  for (const [k, [i, j, v]] of d) {
    const x = i * CELL, z = j * CELL;
    if (v > R || v < -2 * CELL) continue;
    if (!inSpot(x, z, 2 * CELL)) {
      added.set(k, [i, j, CELL]); // so every filled corner has a closed outline
      continue;
    }
    let c = v;
    if (v > 0 && v < R) {
      let q = R + 1;
      for (const s of grownNear(x, z)) q = Math.min(q, segDist(x, z, s));
      c = Math.min(v, R - q);
    }
    closed.set(k, [i, j, c]);
    added.set(k, [i, j, Math.max(c, 0.06 - v)]);
  }

  const kerbs = [], islands = [], fills = [];
  // The middle of a circle: a round-ish hole in the road.
  for (const { pts, ring } of outline(d, ISLAND_GAP)) {
    const m2 = ring ? Math.abs(area(pts)) : 0;
    if (m2 < MIN_ISLAND || m2 > MAX_ISLAND) continue;
    const mid = [0, 1].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);
    if (edge(...mid) <= 0) continue; // the outline of a piece of road
    const round = pts.reduce((s, p, i) => s + Math.hypot(p[0] - pts[(i + 1) % pts.length][0], p[1] - pts[(i + 1) % pts.length][1]), 0);
    const even = (4 * Math.PI * m2) / round ** 2; // 1 = a circle
    let garden = pts;
    if (even < 0.8) {
      // A ragged hole: the biggest round garden that fits in it.
      let best = [0, 0, 0];
      const [x0, x1, z0, z1] = [0, 1].flatMap((k) => [Math.min(...pts.map((p) => p[k])), Math.max(...pts.map((p) => p[k]))]);
      const rim = (x, z) => Math.min(...pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return segDist(x, z, { ax: p[0], az: p[1], bx: q[0], bz: q[1] }); }));
      for (let x = x0; x <= x1; x += 0.5) for (let z = z0; z <= z1; z += 0.5) {
        // Inside this hole, not in open ground across the road from it.
        if (edge(x, z) <= ISLAND_GAP || !inRing(x, z, pts)) continue;
        const r = Math.min(rim(x, z), edge(x, z) - ISLAND_GAP);
        if (r > best[2]) best = [x, z, r];
      }
      if (best[2] < 1.8) continue; // a sliver between two ways: the divider covers it
      if (best[2] < MIN_ROUND) {
        fills.push(grow(simplifyRing(pts, 0.08), 0.7)); // a tiny bed in a wide junction is only in the way: road
        continue;
      }
      garden = Array.from({ length: 20 }, (_, k) => [best[0] + Math.sin((k * Math.PI) / 10) * best[2], best[1] + Math.cos((k * Math.PI) / 10) * best[2]]);
    }
    islands.push(simplifyRing(garden, 0.03).map(([x, z]) => [r2(x), r2(z)]));
    fills.push(grow(simplifyRing(pts, 0.08), 0.7)); // road surface round it
  }
  const byIsland = (x, z) => fills.some((r) => r.some((p, i) => {
    const q = r[(i + 1) % r.length];
    return Math.abs(p[0] - x) < 40 && Math.abs(p[1] - z) < 40 && segDist(x, z, { ax: p[0], az: p[1], bx: q[0], bz: q[1] }) < 1;
  }));
  for (const { pts, ring } of outline(closed, 0)) {
    const line = ring ? [...pts, pts[0]] : pts;
    let run = [];
    const flush = () => {
      let L = 0;
      for (let i = 1; i < run.length; i++) L += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]);
      // Turned round, so the footpath is on the (-dz, dx) side.
      if (L > 1.2) kerbs.push(simplify(run, 0.04).reverse().map(([x, z]) => [r2(x), r2(z)]));
      run = [];
    };
    for (const p of line) {
      if (inSpot(p[0], p[1], CELL) && edge(p[0], p[1], true) < WALK_REACH && !byIsland(...p)) run.push(p);
      else flush();
    }
    flush();
  }
  for (const { pts, ring } of outline(added, 0)) {
    const m2 = ring ? Math.abs(area(pts)) : 0;
    if (m2 < 0.25) continue;
    // A little over the edge, under the kerb on one side and the road on the other.
    fills.push(grow(simplifyRing(pts, 0.08), 0.2));
  }
  return { spots, kerbs, fills: fills.filter((f) => f.length > 2), islands };
}
