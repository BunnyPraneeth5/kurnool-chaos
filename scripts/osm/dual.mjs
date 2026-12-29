// Bunny's road marks and divided roads (2026-12-29).
// 1. bunny-marks.json (saved from /mark.html) decides what a road is and how wide it is.
// 2. Highways and main roads are two one-way lines in OpenStreetMap, often drawn too close or too
//    far apart. Their lines are moved a little so each side has its width and the divider between
//    them has one steady width. Shared points move with them, so side roads stay joined.
import { readFile } from 'node:fs/promises';

const KIND = { highway: 'trunk', main: 'primary', link: 'tertiary', colony: 'residential', lane: 'living_street', service: 'service' };

/** Metres: three vehicles on each side of a highway, two on each side of a main road. */
export const HIGHWAY_W = 10.5;
export const MAIN_W = 7;
/** Service roads beside a highway, and one-way links between roads. */
export const SERVICE_W = 6;
export const LINK_W = 6.6;
/** Divider widths (src/map/borders.ts draws them). */
export const DIVIDER = { trunk: 2.5, primary: 1.2, secondary: 1.2, tertiary: 0.6 };
/** The kerb stands this far off the lane on each side. */
const KERB_GAP = 0.03;

const NEAR = 24; // m: further apart than this, two one-way lines are not one road
const MOVE_OUT = 4, MOVE_IN = 3.5; // m, the most a line may move
const SLOPE = 0.08; // m sideways per metre along, so nobody feels a kink
const STEP = 12;
const SEPARATOR = 0.8; // m between a highway and its service road

export async function loadMarks() {
  const m = JSON.parse(await readFile(new URL('./bunny-marks.json', import.meta.url), 'utf8'));
  if (m.version !== 1 || !m.roads) throw new Error('scripts/osm/bunny-marks.json is not a marks file');
  if (m.lines.length || m.places.length) throw new Error('bunny-marks.json has new roads or places: the build cannot use those yet');
  return new Map(Object.entries(m.roads).map(([id, r]) => {
    if (r.type && r.type !== 'none' && !KIND[r.type]) throw new Error(`bunny-marks.json road ${id}: unknown type ${r.type}`);
    return [Number(id), { remove: r.type === 'none', kind: KIND[r.type], width: r.width, type: r.type }];
  }));
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Nearest point of a line to p: distance, the point and the line's direction there. */
function nearest(p, pts) {
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    if (!l2) continue;
    const raw = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2;
    const t = Math.max(0, Math.min(1, raw));
    const q = [a[0] + dx * t, a[1] + dz * t], d = dist(p, q);
    // Past the end of the line there is nothing beside us.
    if ((i === 1 && raw < -0.02) || (i === pts.length - 1 && raw > 1.02)) continue;
    if (!best || d < best.d) best = { d, q, dir: [dx / Math.sqrt(l2), dz / Math.sqrt(l2)] };
  }
  return best;
}

const dirAt = (pts, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = dist(a, b) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
const boundsOf = (pts, m) => [Math.min(...pts.map((p) => p[0])) - m, Math.min(...pts.map((p) => p[1])) - m, Math.max(...pts.map((p) => p[0])) + m, Math.max(...pts.map((p) => p[1])) + m];

/** More points along a run, so a long straight piece can follow its other side. */
function refine(run) {
  const ids = [], xz = [];
  run.xz.forEach((b, i) => {
    if (i) {
      const a = run.xz[i - 1], n = Math.ceil(dist(a, b) / STEP);
      for (let k = 1; k < n; k++) {
        ids.push(`dual:${run.id}:${run.ids[0]}:${i}:${k}`);
        xz.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
      }
    }
    ids.push(run.ids[i]);
    xz.push(b);
  });
  run.ids = ids;
  run.xz = xz;
}

/** Same sort of road, so the two can be sides of one: highways, main roads, connecting roads. */
const family = (k) => (k === 'trunk' ? 'highway' : k === 'primary' || k === 'secondary' ? 'main' : k === 'tertiary' ? 'link' : null);

/**
 * Pairs up one-way lines, sets their widths and moves them. `keep` = [x, z, r] places laid out by
 * hand, where nothing moves. Changes the runs; returns numbers for the build report.
 */
export function layOutRoads(runs, keep) {
  const stats = { highwayKm: 0, mainKm: 0, linkKm: 0, moved: 0, most: 0, service: 0, still: (p) => kept(p) === 0 };
  const kept = (p) => {
    let k = 1;
    for (const [x, z, r] of keep) k = Math.min(k, Math.max(0, Math.min(1, (Math.hypot(p[0] - x, p[1] - z) - r) / 60)));
    return k;
  };
  const lines = runs.filter((r) => r.oneway && !r.street.roundabout && family(r.kind));
  lines.forEach(refine);
  const box = new Map(lines.map((r) => [r, boundsOf(r.xz, NEAR)]));
  const beside = (r, p, dir) => {
    let best = null;
    for (const o of lines) {
      if (o === r || family(o.kind) !== family(r.kind)) continue;
      const b = box.get(o);
      if (p[0] < b[0] || p[1] < b[1] || p[0] > b[2] || p[1] > b[3]) continue;
      const n = nearest(p, o.xz);
      if (!n || n.d > NEAR || n.dir[0] * dir[0] + n.dir[1] * dir[1] > -0.85) continue;
      if (!best || n.d < best.d) best = { ...n, o };
    }
    return best;
  };
  // Which side of each line the other direction is, and how much of the line has one.
  const found = new Map();
  for (const r of lines) {
    const list = r.xz.map((p, i) => beside(r, p, dirAt(r.xz, i)));
    found.set(r, list);
    const share = list.filter(Boolean).length / list.length;
    if (share < 0.5) continue;
    r.twin = true;
    const f = family(r.kind), s = r.street;
    if (f === 'highway') {
      s.width = HIGHWAY_W;
      s.lanes = 3;
    } else if (!s.reviewed && (s.width > 9.9 || s.width < MAIN_W || !s.lanes)) {
      s.width = MAIN_W;
      s.lanes = 2;
    }
    s.carriageway ??= r.ref || 'divided';
    let L = 0;
    for (let i = 1; i < r.xz.length; i++) L += dist(r.xz[i - 1], r.xz[i]);
    stats[`${f}Km`] += L / 2000;
  }
  // Footpaths along the main roads (the game keeps them to built-up streets), and a divider in the
  // middle of wide two-way ones.
  for (const r of runs) {
    const s = r.street;
    if (!/^(trunk|primary|secondary)$/.test(r.kind) || s.roundabout || r.tunnel || (r.oneway && !r.twin)) continue;
    if (r.kind !== 'trunk' && !s.sidewalks) {
      s.sidewalks = r.twin ? [-1] : [-1, 1];
      s.cityWalks = true;
    }
    if (!r.oneway && !r.bridge && s.width >= 12) s.divider = true;
  }
  // One-way links between roads were drawn 14 m wide, as wide as a whole highway.
  for (const r of runs) if (r.oneway && /_link$/.test(r.kind) && r.street.width > 9.9) r.street.width = LINK_W;

  // A circle keeps its shape: the roads that meet it bend towards it instead.
  const circle = new Set(runs.filter((r) => r.street.roundabout || r.ids[0] === r.ids[r.ids.length - 1]).flatMap((r) => r.ids));

  // How far each point must move, away from the other side (+) or towards it (-).
  const push = new Map(); // point id -> [x, z, n]
  const shift = (r, want) => {
    // Limit how quickly it changes along the road, from both ends.
    const s = want.slice();
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 1; i < s.length; i++) {
        const lim = SLOPE * dist(r.xz[i - 1], r.xz[i]);
        s[i] = Math.max(s[i - 1] - lim, Math.min(s[i - 1] + lim, s[i]));
      }
      for (let i = s.length - 2; i >= 0; i--) {
        const lim = SLOPE * dist(r.xz[i + 1], r.xz[i]);
        s[i] = Math.max(s[i + 1] - lim, Math.min(s[i + 1] + lim, s[i]));
      }
    }
    return s;
  };
  for (const r of lines) {
    if (!r.twin) continue;
    const list = found.get(r);
    let last = 0;
    const known = list.map((b, i) => {
      if (circle.has(r.ids[i])) return 0;
      if (!b || !b.o.twin) return null;
      const T = (r.street.width + b.o.street.width) / 2 + DIVIDER[r.kind] + 2 * KERB_GAP;
      return Math.max(-MOVE_IN, Math.min(MOVE_OUT, (T - b.d) / 2)) * kept(r.xz[i]);
    });
    const want = known.map((v) => (v === null ? last : (last = v)));
    const s = shift(r, want);
    r.ids.forEach((id, i) => { if (circle.has(id)) s[i] = 0; });
    r.xz.forEach((p, i) => {
      const [dx, dz] = dirAt(r.xz, i);
      // Keep left: the other direction is always on the right, (-dz, dx) from forward.
      const e = push.get(r.ids[i]) ?? [0, 0, 0];
      push.set(r.ids[i], [e[0] + dz * s[i], e[1] - dx * s[i], e[2] + 1]);
    });
  }
  const apply = () => {
    for (const r of runs) r.xz = r.xz.map((p, i) => {
      const e = push.get(r.ids[i]);
      if (!e) return p;
      const v = [e[0] / e[2], e[1] / e[2]], l = Math.hypot(v[0], v[1]);
      if (l > 0.1) stats.moved++;
      stats.most = Math.max(stats.most, l);
      return [p[0] + v[0], p[1] + v[1]];
    });
    push.clear();
  };
  apply();

  // Service roads: clear of the wider highway beside them, except where they join it.
  const highways = lines.filter((r) => r.kind === 'trunk');
  for (const r of highways) box.set(r, boundsOf(r.xz, NEAR));
  for (const r of runs) {
    if (r.mark !== 'service' || r.bridge || r.tunnel) continue;
    refine(r);
    const joins = [r.ids[0], r.ids[r.ids.length - 1]].map((id) => runs.some((o) => o !== r && (o.kind === 'trunk' || /_link$/.test(o.kind)) && o.ids.includes(id)));
    let any = false;
    const want = r.xz.map((p, i) => {
      if ((i === 0 && joins[0]) || (i === r.xz.length - 1 && joins[1])) return 0;
      let best = null;
      for (const h of highways) {
        const b = box.get(h);
        if (p[0] < b[0] || p[1] < b[1] || p[0] > b[2] || p[1] > b[3]) continue;
        const n = nearest(p, h.xz);
        if (n && (!best || n.d < best.d)) best = { ...n, h };
      }
      if (!best || best.d < 0.5) return 0;
      const need = best.h.street.width / 2 + r.street.width / 2 + SEPARATOR - best.d;
      if (need <= 0) return 0;
      const [dx, dz] = dirAt(r.xz, i);
      const left = (p[0] - best.q[0]) * dz - (p[1] - best.q[1]) * dx > 0;
      any = true;
      return Math.min(MOVE_OUT, need) * (left ? 1 : -1) * kept(p);
    });
    if (!any) continue;
    stats.service++;
    const s = shift(r, want);
    r.xz.forEach((p, i) => {
      const [dx, dz] = dirAt(r.xz, i);
      const e = push.get(r.ids[i]) ?? [0, 0, 0];
      push.set(r.ids[i], [e[0] + dz * s[i], e[1] - dx * s[i], e[2] + 1]);
    });
  }
  apply();
  return stats;
}
