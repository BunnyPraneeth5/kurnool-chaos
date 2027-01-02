// Task 2.1: build public/map/kurnool.json from the OSM snapshot (see docs/ARCHITECTURE.md).
// Deterministic: the same snapshot always gives a byte-identical file.
//
// Usage: npm run map:build
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { roadOffsets, roadSectionCount } from '../../src/map/roadRibbon.mjs';
import { developPilotRoads } from './busstand-pilot.mjs';
import { developBusStandHub } from './busstand-hub.mjs';
import { layOutRoads, loadMarks, SERVICE_W } from './dual.mjs';
import { streetCorners } from './corners.mjs';
import { BBOX, CENTER, project, unproject, loadEarthEngine, DRIVABLE, loadRaw, loadOverture, loadDetails, loadCorrections, MAP_OUT_PATH, TERRAIN_OUT_PATH, MAP_PREVIEW_PATH } from './common.mjs';
import {
  wayLines, polygons, centerOf, allNames, uid, polyLen, ringArea, ringCentroid, pointInRing,
  segDist, segSegDist, selfIntersects, simplify, clipRingToRect, makeRng, hash32,
} from './geo.mjs';
import { contours } from './contour.mjs';
import { SPECS, MANUAL_PINS, rankCandidates, loadLandmarkNames } from './landmarks.mjs';
import { loadParodyNames, requireParody, signNames, signNamesPath } from './parody-names.mjs';

/* ---------- settings ---------- */
const ROAD_WIDTH = {
  trunk: 14, trunk_link: 14, primary: 14, primary_link: 14,
  secondary: 11, secondary_link: 11, tertiary: 9, tertiary_link: 9,
  residential: 7, unclassified: 7, road: 7, service: 5, living_street: 5,
};
const FLOOR_H = 3.2;
const MIN_BUILDING_AREA = 12; // m2
const ROAD_CLEARANCE = 1; // m kept free beyond half the road width
const WALK_CLEARANCE = 1.8; // m, room for a footpath along the main roads
const transportGrounds = JSON.parse(await readFile(new URL('../../src/map/transportGrounds.json', import.meta.url), 'utf8'));
const SIMPLIFY_TOL = 1; // m
const COMMERCIAL_RADIUS = 350; // m around Rajvihar and the bus stand
const PARK_ROAD_RADIUS = 60; // m either side of Park Road

const r1 = (v) => Math.round(v * 10) / 10;
const P = (p) => project(p[0], p[1]);
const byId = (a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : a.id - b.id);

const raw = await loadRaw();
const names = await loadLandmarkNames();
const parodies = await loadParodyNames();
const parody = real => requireParody(parodies, real);
const corrections = await loadCorrections();
const details = await loadDetails();
const eeGrids = await loadEarthEngine();
/** Fractional pixel position of local metres on an Earth Engine lat/lon grid (pixel i covers i..i+1). */
const gridPx = (g, x, z) => {
  const [lat, lon] = unproject(x, z);
  return [(lon - g.west) / g.dLon, (g.north - lat) / g.dLat];
};
const gridCell = (g, i, j) => (i >= 0 && j >= 0 && i < g.width && j < g.height ? g.data[j * g.width + i] : 0);
/** Bilinear value of a grid at local metres. */
function gridSample(g, x, z) {
  const [fi, fj] = gridPx(g, x, z);
  const u = fi - 0.5, v = fj - 0.5;
  const i = Math.floor(u), j = Math.floor(v);
  const fx = u - i, fy = v - j;
  return gridCell(g, i, j) * (1 - fx) * (1 - fy) + gridCell(g, i + 1, j) * fx * (1 - fy) + gridCell(g, i, j + 1) * (1 - fx) * fy + gridCell(g, i + 1, j + 1) * fx * fy;
}
const applied = []; // corrections report
const normName = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const main = [...raw.main].sort(byId);
const wide = [...raw.landmarks].sort(byId);
const detailEls = [...details.elements].sort(byId);

// Play area in metres.
const [paMinX, paMinZ] = project(BBOX.north, BBOX.west);
const [paMaxX, paMaxZ] = project(BBOX.south, BBOX.east);
const PA = { minX: r1(paMinX), minZ: r1(paMinZ), maxX: r1(paMaxX), maxZ: r1(paMaxZ) };
const inPA = (x, z) => x >= PA.minX && x <= PA.maxX && z >= PA.minZ && z <= PA.maxZ;

/** Open ring in metres from a [lat, lon] ring; drops the closing duplicate. */
function toRing(latlon) {
  const r = latlon.map(P);
  if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
  return r;
}
/** Closed outer rings of an element, in metres. Open (broken) rings are skipped. */
function closedRings(el) {
  return polygons(el)
    .filter((l) => l.length > 3 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1])
    .map(toRing);
}
/** Rounded to 0.1 m, repeated points removed, positive shoelace area. */
function finishRing(r) {
  const out = [];
  for (const p of r) {
    const q = [r1(p[0]), r1(p[1])];
    const last = out[out.length - 1];
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  while (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  if (ringArea(out) < 0) out.reverse();
  return out;
}

/* ---------- simple spatial grid ---------- */
class Grid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }
  add(item, x0, z0, x1, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const k = i + ',' + j;
        let list = this.map.get(k);
        if (!list) this.map.set(k, (list = []));
        list.push(item);
      }
    }
  }
  query(x0, z0, x1, z1) {
    const c = this.cell;
    const out = new Set();
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
        const list = this.map.get(i + ',' + j);
        if (list) for (const it of list) out.add(it);
      }
    }
    return out;
  }
}

/* ================= ROADS + GRAPH ================= */
const roadOverrides = new Map(corrections.roadOverrides.map((entry) => [entry.id, entry]));
const marks = await loadMarks();
const marksUsed = new Set();
// Trees, hoardings and speed breakers are drawn from a road's number. A road removed with
// "keepNumbers" leaves a gap, so the ones after it, and the trees of the whole city, stay the same.
let gaps = 0;
const gapsBefore = new Map();
const roadWays = main.flatMap((el) => {
  if (el.type !== 'way' || !el.tags?.highway || !el.geometry || !el.nodes) return [];
  const override = roadOverrides.get(el.id);
  gapsBefore.set(el.id, gaps);
  if (override) {
    roadOverrides.delete(el.id);
    applied.push(`road ${el.id}: ${override.note}`);
    if (override.remove) {
      if (override.keepNumbers) gaps++;
      return [];
    }
    const tags = { ...el.tags };
    if (override.kind) {
      tags.width ??= String(ROAD_WIDTH[tags.highway] ?? ROAD_WIDTH[override.kind]);
      tags.highway = override.kind;
    }
    if (override.width !== undefined) tags.width = String(override.width);
    if (override.tunnel !== undefined) tags.tunnel = override.tunnel ? 'yes' : 'no';
    if (override.segments) {
      // The refreshed OSM splits share the original node coordinates and graph connections.
      // Later raw snapshots may already carry the refreshed ways.
      if (override.segments.every(({ id }) => main.some((way) => way.type === 'way' && way.id === id))) {
        return DRIVABLE.has(tags.highway) ? [{ ...el, tags }] : [];
      }
      let start = 0;
      const segments = override.segments.map(({ id, endNode, bridge }) => {
        const end = el.nodes.indexOf(endNode, start + 1);
        if (end < 0) throw new Error(`Road ${el.id}: split endpoint ${endNode} is missing or out of sequence`);
        if (id !== el.id && main.some((way) => way.type === 'way' && way.id === id)) {
          throw new Error(`Road ${el.id}: split would duplicate existing way ${id}`);
        }
        const segment = {
          ...el, id,
          nodes: el.nodes.slice(start, end + 1),
          geometry: el.geometry.slice(start, end + 1),
          tags: { ...tags, bridge: bridge ? 'yes' : undefined },
        };
        start = end;
        return segment;
      });
      if (start !== el.nodes.length - 1) throw new Error(`Road ${el.id}: split leaves an unassigned road segment`);
      return segments;
    }
    return [{ ...el, tags, clipToPlayArea: override.clipToPlayArea }];
  }
  return DRIVABLE.has(el.tags.highway) ? [el] : [];
});
if (roadOverrides.size) throw new Error(`Unmatched road overrides: ${[...roadOverrides.keys()].join(', ')}`);
// Roads the game adds (Hospital Side). Both ends join a point of a road that is there.
{
  const joints = roadWays.flatMap((w) => w.nodes.flatMap((id, i) => (w.geometry[i] ? [[id, w.geometry[i]]] : [])));
  let made = -1_000_000;
  for (const r of corrections.addRoads) {
    if (!DRIVABLE.has(r.kind)) throw new Error(`addRoads ${r.id}: "${r.kind}" is not a road kind`);
    const nodes = [], geometry = [];
    r.pts.forEach((p, i) => {
      const [x, z] = P(p), hit = joints.map(([id, q]) => { const [a, b] = P([q.lat, q.lon]); return [id, q, Math.hypot(a - x, b - z)]; }).filter((j) => j[2] < 4).sort((a, b) => a[2] - b[2])[0];
      if (!hit && (i === 0 || i === r.pts.length - 1)) throw new Error(`addRoads ${r.id}: no road at its ${i ? 'last' : 'first'} point`);
      nodes.push(hit ? hit[0] : made--);
      geometry.push(hit ? hit[1] : { lat: p[0], lon: p[1] });
    });
    roadWays.push({ type: 'way', id: r.id, nodes, geometry, tags: { highway: r.kind, width: String(r.width), ...(r.oneway ? { oneway: 'yes' } : {}) } });
    applied.push(`road ${r.id} added: ${r.note}`);
  }
}
// Bunny's word beats OpenStreetMap (bunny-marks.json, from /mark.html).
for (let i = roadWays.length - 1; i >= 0; i--) {
  const w = roadWays[i], m = marks.get(w.id);
  if (!m) continue;
  marksUsed.add(w.id);
  if (m.remove) {
    roadWays.splice(i, 1);
    continue;
  }
  const tags = { ...w.tags };
  if (m.kind && m.kind !== tags.highway) {
    tags.highway = m.kind;
    delete tags.lanes;
    if (m.type === 'service') tags.width = String(SERVICE_W);
  }
  if (m.width) tags.width = String(m.width);
  roadWays[i] = { ...w, tags, mark: m.type };
}
const unusedMarks = [...marks.keys()].filter((id) => !marksUsed.has(id));
if (unusedMarks.length) throw new Error(`bunny-marks.json: no such roads: ${unusedMarks.join(', ')}`);

// Reviewed against the corridor imagery in MAP-SPEC. The two sides share a
// corridor only where the road geometry shows separate opposing carriageways.
const corridorWays = new Map([
  ...[[620907578, 9.9], [620907580, 6.6]].map(([id, width]) => [id, { name: 'SH27', width }]),
  ...[[220215073, 6.6], [377804614, 6.6], [377804621, 6.6], [743349771, 6.6], [743349772, 6.6], [743349770, 6.6]]
    .map(([id, width]) => [id, { name: 'Railway Station Road', width }]),
  ...[[279949235, 6.6], [623382577, 6.6], [279965088, 6.6], [743376915, 6.6], [617365832, 6.6], [627138891, 6.6]]
    .map(([id, width]) => [id, { name: 'Raj Vihar approaches', width }]),
  // The curved Raj Vihar link has two narrow lanes around the raised garden.
  [1436494149, { width: 6.6 }],
  ...[[239851256, 6.6], [616321771, 6.6], [239851255, 6.6], [619203160, 6.6], [239851252, 9.9], [620927532, 9.9],
     [616321812, 9.9], [620927533, 9.9], [239851253, 6.6], [616321813, 9.9], [616321801, 8.4], [627225994, 8.4],
     [627225996, 8.4], [627225997, 8.4]].map(([id, width]) => [id, { name: parody('Raj Vihar – GGH – C-Camp').name, width }]),
  ...[481804273, 991873943, 1165444340, 220215072, 1065916794, 1065916832, 1065916834, 1065916835, 279947197,
    97689917, 377804616, 377804620, 743376914, 620839371, 627225995, 616321763, 616321764]
    .map((id) => [id, {}]),
]);

const metres = (value) => {
  const match = /^(\d+(?:\.\d+)?)\s*(?:m)?$/.exec(value || '');
  return match ? Number(match[1]) : 0;
};

// The named Gattu roads join the east climb and the hilltop spur. The paved
// campus approaches and upper service spur also sit on the hillside.
const hillTrafficExclusions = new Set([
  1427252122, 1427252115,
  992445082, 992445083, 992445084, 613344114, 1427252124, 1065840787,
]);

// Both river decks and their immediate one-way approaches. The north bank
// lacks lane counts and otherwise inherits the two-way trunk default of 14 m.
const riverCorridor = new Set([240045243, 293501825, 240043687, 375633684, 1427243650, 1427243661]);
function roadDetails(t, id) {
  const width = metres(t.width);
  const lanes = /^[1-6]$/.test(t.lanes || '') ? Number(t.lanes) : 0;
  const motorway = /^(trunk|primary|secondary)/.test(t.highway);
  const fallback = t.dual_carriageway === 'yes' ? Math.min(7, ROAD_WIDTH[t.highway]) : ROAD_WIDTH[t.highway];
  const estimated = motorway && lanes ? Math.min(24, lanes * 3.3) : fallback;
  const out = { width: r1(width >= 2.5 && width <= 30 ? width : estimated) };
  // Game design allowance on the two Tungabhadra spans, including the paved margins.
  if (lanes) out.lanes = lanes;
  if (riverCorridor.has(id)) {
    out.width = 10.5;
    out.lanes = 3;
  }
  const left = t['sidewalk:left'] ?? t['sidewalk:both'];
  const right = t['sidewalk:right'] ?? t['sidewalk:both'];
  const sidewalks = [];
  if (left === 'yes' || (left == null && ['left', 'both', 'yes'].includes(t.sidewalk))) sidewalks.push(t.oneway === '-1' ? 1 : -1);
  if (right === 'yes' || (right == null && ['right', 'both', 'yes'].includes(t.sidewalk))) sidewalks.push(t.oneway === '-1' ? -1 : 1);
  if (sidewalks.length) out.sidewalks = sidewalks;
  if (t.junction === 'roundabout' || t.junction === 'circular') out.roundabout = true;
  const corridor = t.ref || t.name;
  if (t.dual_carriageway === 'yes' && corridor) out.carriageway = corridor;
  const reviewed = corridorWays.get(id);
  if (reviewed) {
    out.reviewed = true;
    if (reviewed.name) out.carriageway = reviewed.name;
    if (!width && reviewed.width) out.width = reviewed.width;
  }
  if (/^(yes|kerb|curb|median|barrier)$/.test(t.divider || '')) out.divider = true;
  const access = t.motorcar ?? t.motor_vehicle ?? t.vehicle ?? t.access;
  const hill = /^jagann?ath?a? gattu\b/i.test(t.name || '');
  if (hill || hillTrafficExclusions.has(id) || /^(no|private|destination|customers|delivery|permit)$/.test(access || '') ||
      /^(parking_aisle|driveway|drive-through|emergency_access)$/.test(t.service || '')) {
    out.traffic = 'none';
  } else if (motorway || /^(?:railway station road|.*\b(?:ballari|bellary) road)\b/i.test(t.name || '')) {
    out.traffic = 'main';
  }
  return out;
}

// A mapped building roof takes precedence over a minor service way traced through it.
// Keep usable approaches on either side and preserve their original OSM junction nodes.
const minorRoadBuildings = new Grid(32);
for (const el of main) {
  const tags = el.tags;
  if (!tags?.building || tags.building === 'roof' || tags.building === 'construction' || tags.passage) continue;
  for (const ring of closedRings(el)) {
    // Courtyards and marked building passages need a site review.
    if (el.members?.some((m) => m.role === 'inner') || Math.abs(ringArea(ring)) < MIN_BUILDING_AREA || selfIntersects(ring)) continue;
    minorRoadBuildings.add({ el, ring }, ...ringBounds(ring));
  }
}
const minorCuts = new Map();

function minorRoadSamples(w, ids, geo) {
  const plain = () => ids.map((id, i) => [id, geo[i] ? P([geo[i].lat, geo[i].lon]) : null]);
  const tags = w.tags;
  if (w.id <= -101) return plain(); // a road the game adds: the old building goes
  if (tags.highway !== 'service' || tags.bridge || tags.tunnel || tags.covered || (tags.layer && Number(tags.layer) !== 0)) return plain();
  const original = plain();
  const crossed = new Set();
  for (let i = 1; i < original.length; i++) {
    const a = original[i - 1][1], b = original[i][1];
    if (!a || !b) continue;
    for (const entry of minorRoadBuildings.query(...ringBounds([a, b]))) {
      const { ring } = entry;
      if (pointInRing(...a, ring) || pointInRing(...b, ring) ||
        ring.some((p, j) => segSegDist(a, b, p, ring[(j + 1) % ring.length]) < 0.01)) crossed.add(entry);
    }
  }
  if (!crossed.size) return original;
  const half = roadDetails(tags, w.id).width / 2 + ROAD_CLEARANCE + 0.8;
  const blocked = ([x, z]) => [...crossed].some(({ ring }) =>
    pointInRing(x, z, ring) || ring.some((p, j) => segDist(x, z, ...p, ...ring[(j + 1) % ring.length]) <= half));
  const out = [];
  for (let i = 0; i < original.length; i++) {
    const [id, b] = original[i];
    const a = original[i - 1]?.[1];
    if (a && b) {
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
      let previousBlocked = blocked(a);
      for (let j = 1; j <= steps; j++) {
        const sample = (k) => [a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps];
        const current = blocked(sample(j));
        if (current !== previousBlocked) {
          if (current && j > 1) out.push([`cut:${w.id}:${i}:${j}:end`, sample(j - 1)]);
          out.push([null, null]);
          if (!current && j < steps) out.push([`cut:${w.id}:${i}:${j}:start`, sample(j)]);
        }
        previousBlocked = current;
      }
    }
    out.push([id, b && !blocked(b) ? b : null]);
  }
  minorCuts.set(w.id, [...new Set([...crossed].map(({ el }) => uid(el)))]);
  return out;
}

function edgePoint(a, b) {
  const box = [[PA.minX, PA.maxX], [PA.minZ, PA.maxZ]];
  let t = 1;
  for (let i = 0; i < 2; i++) {
    const [lo, hi] = box[i];
    if (b[i] < lo || b[i] > hi) t = Math.min(t, ((b[i] < lo ? lo : hi) - a[i]) / (b[i] - a[i]));
  }
  return a.map((v, i) => v + (b[i] - v) * t);
}

// Split each way into runs that stay inside the play area.
const runs = [];
for (const w of roadWays) {
  const t = w.tags;
  const ids = w.nodes.slice();
  const geo = w.geometry.slice();
  let oneway = ['yes', 'true', '1'].includes(t.oneway) || t.junction === 'roundabout' || t.junction === 'circular';
  if (t.oneway === '-1') {
    ids.reverse();
    geo.reverse();
    oneway = true;
  }
  if (t.oneway === 'no') oneway = false;
  const bridge = !!t.bridge && t.bridge !== 'no';
  const tunnel = t.tunnel === 'yes';
  let cur = null;
  const flush = () => {
    if (cur && cur.ids.length > 1) runs.push(cur);
    cur = null;
  };
  const samples = minorRoadSamples(w, ids, geo);
  for (let i = 0; i < samples.length; i++) {
    const [id, xz] = samples[i];
    if (!xz || !inPA(xz[0], xz[1])) {
      if (w.clipToPlayArea && xz && cur) {
        cur.ids.push(`box:${w.id}:${i}:end`);
        cur.xz.push(edgePoint(cur.xz.at(-1), xz));
      }
      flush();
      continue;
    }
    if (!cur) {
      cur = { id: w.id, kind: t.highway, oneway, bridge, tunnel, mark: w.mark, name: t.name || '', ref: t.ref || '', street: roadDetails(t, w.id), ids: [], xz: [] };
      const previous = samples[i - 1]?.[1];
      if (w.clipToPlayArea && previous && !inPA(...previous)) {
        cur.ids.push(`box:${w.id}:${i}:start`);
        cur.xz.push(edgePoint(xz, previous));
      }
    }
    cur.ids.push(id);
    cur.xz.push(xz);
  }
  flush();
}

// Laid out by hand in the game (rajStreet.ts, borders.ts, busstand-pilot.mjs): nothing moves there.
const LAID_OUT = [[1969, -2177, 130], [1761, -2443, 90], [833, -1700, 190], [1390, -2650, 110]];
const layout = layOutRoads(runs, LAID_OUT);

// A node shared by two runs (or a run end) splits roads into graph edges.
const uses = new Map();
for (const r of runs) {
  r.ids.forEach((id, i) => {
    const end = i === 0 || i === r.ids.length - 1;
    uses.set(id, (uses.get(id) || 0) + (end ? 2 : 1));
  });
}

const nodes = [];
const nodeIndex = new Map();
const nodeOf = (id, xz) => {
  let k = nodeIndex.get(id);
  if (k === undefined) {
    k = nodes.length;
    nodeIndex.set(id, k);
    nodes.push([r1(xz[0]), r1(xz[1])]);
  }
  return k;
};

const roads = [];
const edges = [];
const roadNames = []; // build-time only (Park Road lookup)
const roadNumber = []; // build-time only: what its trees and speed breakers are drawn from
const roadTunnel = []; // build-time only: OSM tunnel=yes (underpasses)
for (const r of runs) {
  const roadIdx = roads.length;
  const out = [];
  let start = 0;
  for (let i = 1; i < r.ids.length; i++) {
    if (i !== r.ids.length - 1 && uses.get(r.ids[i]) < 2) continue;
    const seg = simplify(r.xz.slice(start, i + 1), r.twin && !r.xz.slice(start, i + 1).every(layout.still) ? 0.2 : SIMPLIFY_TOL).map((p) => [r1(p[0]), r1(p[1])]);
    const i0 = out.length ? out.length - 1 : 0;
    if (out.length) out.push(...seg.slice(1));
    else out.push(...seg);
    const i1 = out.length - 1;
    const a = nodeOf(r.ids[start], r.xz[start]);
    const b = nodeOf(r.ids[i], r.xz[i]);
    const len = r1(polyLen(seg));
    if (!(a === b && len < 0.5)) edges.push({ a, b, road: roadIdx, len, i0, i1 });
    start = i;
  }
  roadNumber.push(roadIdx + (gapsBefore.get(r.id) ?? gaps));
  roads.push({ id: r.id, kind: r.kind, ...r.street, oneway: r.oneway, bridge: r.bridge, pts: out });
  if (r.tunnel) roads[roadIdx].tunnel = true;
  roadTunnel.push(r.tunnel);
  roadNames.push(r.name);
}

/* ---------- Flyovers and underpasses (task K.5) ---------- */
// OSM bridges that cross another road or the railway are flyovers: raised FLYOVER_H, with ramps
// down the connecting road ways at RAMP_GRADE. OSM tunnels (roads under the railway) are dug
// UNDERPASS_D into the terrain the same way. Positive lifts go into the map (road.lift, metres
// per point); dips are cut into the terrain grid (see TERRAIN).
const FLYOVER_H = 6.5;
const UNDERPASS_D = 5.5;
const RAMP_GRADE = 0.06;
const railRawLines = main.filter((el) => el.type === 'way' && el.tags?.railway === 'rail').map((el) => wayLines(el)[0].map(P));
function crossesLines(pts, lines) {
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1], q = pts[i];
    for (const l of lines) {
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1], b = l[k];
        const d1x = q[0] - p[0], d1z = q[1] - p[1], d2x = b[0] - a[0], d2z = b[1] - a[1];
        const den = d1x * d2z - d1z * d2x;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((a[0] - p[0]) * d2z - (a[1] - p[1]) * d2x) / den;
        const u = ((a[0] - p[0]) * d1z - (a[1] - p[1]) * d1x) / den;
        if (t > 0.02 && t < 0.98 && u > 0.02 && u < 0.98) return true;
      }
    }
  }
  return false;
}
const groundRoadLines = roads.filter((r) => !r.bridge).map((r) => r.pts);
const lifts = roads.map(() => null); // per road: lift (+ up, - down) at each point, or null
const gStats = { flyovers: 0, underpasses: 0, ramps: 0 };
const setLift = (ri, k, v) => {
  if (!lifts[ri]) lifts[ri] = new Array(roads[ri].pts.length).fill(0);
  const cur = lifts[ri][k];
  lifts[ri][k] = Math.abs(v) > Math.abs(cur) ? v : cur;
};
const samePt = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5;
/** Ramp from road ri's start (atStart) or end, going away from it down the best continuation. */
function ramp(ri, atStart, H, depth) {
  const pts = roads[ri].pts;
  const P0 = atStart ? pts[0] : pts[pts.length - 1];
  const P1 = atStart ? pts[1] : pts[pts.length - 2];
  const ox = P0[0] - P1[0], oz = P0[1] - P1[1];
  const ol = Math.hypot(ox, oz) || 1;
  let best = null;
  roads.forEach((r, j) => {
    if (j === ri || r.bridge || r.pts.length < 2 || r.id === -1) return;
    for (const fromStart of [true, false]) {
      const a = fromStart ? r.pts[0] : r.pts[r.pts.length - 1];
      const b = fromStart ? r.pts[1] : r.pts[r.pts.length - 2];
      if (!samePt(a, P0)) continue;
      const cx = b[0] - a[0], cz = b[1] - a[1];
      const dot = (ox * cx + oz * cz) / (ol * (Math.hypot(cx, cz) || 1));
      if (dot > 0.6 && (!best || dot > best.dot)) best = { j, fromStart, dot };
    }
  });
  if (!best) return;
  const rp = roads[best.j].pts;
  const order = best.fromStart ? rp.map((_, k) => k) : rp.map((_, k) => rp.length - 1 - k);
  const R = Math.abs(H) / RAMP_GRADE;
  let sAt = 0;
  let Lr = R;
  // The ramp ends at the first point at or past R, so it never stops mid-segment.
  for (let n = 1; n < order.length; n++) {
    sAt += Math.hypot(rp[order[n]][0] - rp[order[n - 1]][0], rp[order[n]][1] - rp[order[n - 1]][1]);
    if (sAt >= R) {
      Lr = sAt;
      break;
    }
  }
  let s = 0;
  for (let n = 0; n < order.length; n++) {
    if (n) s += Math.hypot(rp[order[n]][0] - rp[order[n - 1]][0], rp[order[n]][1] - rp[order[n - 1]][1]);
    if (s > Lr) break;
    setLift(best.j, order[n], H * Math.max(0, 1 - s / Lr));
  }
  gStats.ramps++;
  if (s < R && depth < 4) ramp(best.j, !best.fromStart, H * (1 - s / R), depth + 1);
}
roads.forEach((r, ri) => {
  if (r.id === -1 || r.pts.length < 2) return;
  let H = 0;
  if (roadTunnel[ri]) {
    H = -UNDERPASS_D;
    gStats.underpasses++;
  } else if (r.bridge && (crossesLines(r.pts, railRawLines) || crossesLines(r.pts, groundRoadLines))) {
    H = FLYOVER_H;
    gStats.flyovers++;
  }
  if (!H) return;
  r.pts.forEach((_, k) => setLift(ri, k, H));
  ramp(ri, true, H, 0);
  ramp(ri, false, H, 0);
});
roads.forEach((r, ri) => {
  if (lifts[ri] && lifts[ri].some((v) => v > 0.05)) r.lift = lifts[ri].map((v) => r1(Math.max(0, v)));
});

// Road segments for clearance checks.
const segGrid = new Grid(32);
const maxHalfWidth = roads.reduce((width, road) => Math.max(width, road.width / 2), 0);
for (const [ri, road] of roads.entries()) {
  const hw = road.width / 2;
  for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1];
    const b = road.pts[i];
    const s = { a, b, hw, road: ri, clear: road.cityWalks ? WALK_CLEARANCE : ROAD_CLEARANCE };
    segGrid.add(s, Math.min(a[0], b[0]) - hw, Math.min(a[1], b[1]) - hw, Math.max(a[0], b[0]) + hw, Math.max(a[1], b[1]) + hw);
  }
}

function ringBounds(ring) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of ring) {
    x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]);
    x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]);
  }
  return [x0, z0, x1, z1];
}

function ringsTouch(a, b) {
  if (a.some(([x, z]) => pointInRing(x, z, b)) || b.some(([x, z]) => pointInRing(x, z, a))) return true;
  return a.some((p, i) => b.some((q, j) => segSegDist(p, a[(i + 1) % a.length], q, b[(j + 1) % b.length]) < 1e-5));
}

// Match the actual mesh at bends. A sharp outer corner can extend beyond the
// centre-line distance used for straight roads and junction caps.
const pavementCorners = new Grid(32);
for (const road of roads.filter((r) => !r.bridge && !r.lift)) {
  const pts = [road.pts[0]];
  for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i], steps = roadSectionCount(a, b);
    for (let k = 1; k < steps; k++) pts.push([a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps]);
    pts.push(b);
  }
  const offsets = roadOffsets(pts);
  const halfWidth = road.width / 2 + 0.25;
  const edge = (i, side) => pts[i].map((value, axis) => value + offsets[i][axis] * side * halfWidth);
  for (let i = 1; i < pts.length; i++) {
    const extent = Math.max(Math.hypot(...offsets[i - 1]), Math.hypot(...offsets[i])) * halfWidth;
    if (extent <= road.width / 2 + ROAD_CLEARANCE - 0.1) continue;
    const ring = [edge(i - 1, 1), edge(i - 1, -1), edge(i, -1), edge(i, 1)];
    pavementCorners.add({ ring, road }, ...ringBounds(ring));
  }
}

const transportExclusions = new Grid(32);
for (const [name, ring] of Object.entries(transportGrounds)) {
  if (name !== 'busApron') transportExclusions.add(ring, ...ringBounds(ring));
}
const onTransportGround = (ring) => [...transportExclusions.query(...ringBounds(ring))].some((zone) => ringsTouch(ring, zone));

/** True if a ring runs into a road or its required clearance. */
function overlapsRoad(ring, blockers) {
  const [x0, z0, x1, z1] = ringBounds(ring);
  for (const pavement of pavementCorners.query(x0, z0, x1, z1)) {
    if (!ringsTouch(ring, pavement.ring)) continue;
    if (!blockers) return true;
    blockers.add(pavement.road);
  }
  const m = maxHalfWidth + WALK_CLEARANCE;
  for (const s of segGrid.query(x0 - m, z0 - m, x1 + m, z1 + m)) {
    const need = s.hw + s.clear;
    if (!pointInRing(...s.a, ring) && !pointInRing(...s.b, ring) &&
      !ring.some((p, i) => segSegDist(p, ring[(i + 1) % ring.length], s.a, s.b) < need)) continue;
    if (!blockers) return true;
    blockers.add(roads[s.road]);
  }
  return false;
}

/* ================= LANDMARKS ================= */
const pool = new Map();
for (const el of [...main, ...wide]) if (el.tags) pool.set(uid(el), el);

const landmarks = [];
const missing = [];
for (const spec of SPECS) {
  const original = names[spec.id];
  const renamed = spec.id === 'ggh' ? parody('Government General Hospital') :
    spec.id === 'kmc' ? parody('Kurnool Medical College') : undefined;
  const nm = renamed ? { en: renamed.name, te: renamed.nameTe } : original;
  const pin = corrections.landmarkPins[spec.id] ?? MANUAL_PINS[spec.id];
  if (corrections.landmarkPins[spec.id]) applied.push(`landmark pin ${spec.id}`);
  if (pin) {
    const [x, z] = P(pin);
    landmarks.push({ id: spec.id, nameEn: nm.en, nameTe: nm.te, type: spec.type, x: r1(x), z: r1(z) });
    continue;
  }
  const best = rankCandidates(spec, pool).find((k) => inPA(k.x, k.z));
  if (!best) {
    missing.push(spec.id);
    continue;
  }
  const lm = { id: spec.id, nameEn: nm.en, nameTe: nm.te, type: spec.type, x: r1(best.x), z: r1(best.z) };
  if (best.el.type !== 'node') {
    const rings = closedRings(best.el).filter((r) => r.length > 2);
    const ring = rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0];
    if (ring && Math.abs(ringArea(ring)) < 200000 && !selfIntersects(ring)) {
      const fr = finishRing(simplify([...ring, ring[0]], 0.5).slice(0, -1));
      if (fr.length > 2 && fr.every((p) => inPA(p[0], p[1]))) lm.pts = fr;
    }
  }
  landmarks.push(lm);
}

// Tungabhadra river and its longest road bridge.
const riverPts = [];
for (const el of pool.values()) {
  const t = el.tags;
  if ((t.waterway || t.natural === 'water') && /tungabhadra|తుంగభద్ర/i.test(allNames(t))) {
    for (const line of wayLines(el)) for (const p of line) riverPts.push(P(p));
  }
}
let mainBridge = null;
if (riverPts.length) {
  for (const road of roads) {
    if (!road.bridge) continue;
    const near = road.pts.some(([x, z]) => riverPts.some(([rx, rz]) => Math.hypot(rx - x, rz - z) < 150));
    if (!near) continue;
    const len = polyLen(road.pts);
    if (!mainBridge || len > mainBridge.len) mainBridge = { road, len };
  }
}
if (mainBridge) {
  // Midpoint along the bridge polyline.
  const pts = mainBridge.road.pts;
  let half = mainBridge.len / 2;
  let mid = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (half <= d) {
      const f = d > 0 ? half / d : 0;
      mid = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
      break;
    }
    half -= d;
  }
  landmarks.push({ id: 'bridge', nameEn: names.bridge.en, nameTe: names.bridge.te, type: 'bridge', x: r1(mid[0]), z: r1(mid[1]) });
  // River sign point: nearest river point to the bridge, inside the play area.
  let rp = null;
  let rd = Infinity;
  for (const p of riverPts) {
    if (!inPA(p[0], p[1])) continue;
    const d = Math.hypot(p[0] - mid[0], p[1] - mid[1]);
    if (d > 80 && d < rd) {
      rd = d;
      rp = p;
    }
  }
  if (rp) landmarks.push({ id: 'river', nameEn: names.river.en, nameTe: names.river.te, type: 'river', x: r1(rp[0]), z: r1(rp[1]) });
  else missing.push('river');
} else {
  missing.push('bridge', 'river');
}

const lmById = Object.fromEntries(landmarks.map((l) => [l.id, l]));

/* ================= BUILDINGS ================= */
const commercialCentres = ['rajvihar', 'busstand'].map((id) => lmById[id]).filter(Boolean);
const parkRoadSegs = [];
roads.forEach((road, i) => {
  if (!/park road/i.test(roadNames[i])) return;
  for (let k = 1; k < road.pts.length; k++) parkRoadSegs.push([road.pts[k - 1], road.pts[k]]);
});
function isCommercial(x, z) {
  if (commercialCentres.some((c) => Math.hypot(c.x - x, c.z - z) < COMMERCIAL_RADIUS)) return true;
  return parkRoadSegs.some(([a, b]) => segDist(x, z, a[0], a[1], b[0], b[1]) < PARK_ROAD_RADIUS);
}
function floorsFor(rng, x, z) {
  if (isCommercial(x, z)) return 3 + Math.floor(rng() * 4); // 3..6
  return 1 + Math.floor(rng() * 4);
}

const SHRINK = [0.85, 0.7, 0.55];
const conflictAudit = process.argv.includes('--audit') ? [] : undefined;
/**
 * Road clean-up shared by every building source: rings that block a road are shrunk toward
 * their centre (85/70/55%). Returns the finished ring, or a reason string when it is dropped.
 */
function fitBuilding(ring, c, stats, source) {
  if (overlapsRoad(ring)) {
    let fixed = null;
    for (const f of SHRINK) {
      const r = ring.map((p) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]);
      if (Math.abs(ringArea(r)) >= MIN_BUILDING_AREA && !overlapsRoad(r)) {
        fixed = r;
        break;
      }
    }
    if (!fixed) {
      stats.dropped++;
      if (conflictAudit && source) {
        const blockers = new Set();
        overlapsRoad(ring, blockers);
        conflictAudit.push({ source, at: unproject(...c), roads: [...blockers].map(({ id, kind }) => ({ id, kind })) });
      }
      return null;
    }
    ring = fixed;
    stats.shrunk++;
  }
  const fr = finishRing(ring);
  if (fr.length < 3 || !fr.every((p) => inPA(p[0], p[1])) || selfIntersects(fr)) {
    stats.broken++;
    return null;
  }
  return fr;
}

const bStats = { osm: 0, outside: 0, tiny: 0, broken: 0, shrunk: 0, dropped: 0, kept: 0 };
const buildings = [];
const canopyWays = new Map(corrections.canopyWays.map((entry) => [entry.id, entry]));
const canopies = [];
const buildingFloors = new Map(corrections.buildingFloors.map((entry) => [entry.id, entry]));
const osmFootprints = []; // every usable OSM outline before road clean-up, so Overture never re-adds one
for (const el of main) {
  const t = el.tags;
  if (!t?.building || (el.type !== 'way' && el.type !== 'relation')) continue;
  bStats.osm++;
  const rings = closedRings(el).filter((r) => r.length > 2);
  if (!rings.length) {
    bStats.broken++;
    continue;
  }
  let ring = rings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0];
  const c = ringCentroid(ring);
  if (!inPA(c[0], c[1])) {
    bStats.outside++;
    continue;
  }
  if (Math.abs(ringArea(ring)) < MIN_BUILDING_AREA) {
    bStats.tiny++;
    continue;
  }
  if (selfIntersects(ring)) {
    bStats.broken++;
    continue;
  }
  osmFootprints.push(ring);
  const canopy = el.type === 'way' ? canopyWays.get(el.id) : undefined;
  if (canopy) {
    if (t.building !== 'roof') throw new Error(`Canopy ${el.id} needs an OSM building=roof outline`);
    canopyWays.delete(el.id);
    const roof = finishRing(ring);
    const posts = roof.map((p) => p.map((v, axis) => r1(v + (c[axis] - v) * 0.12))).filter((p) =>
      ![...segGrid.query(p[0] - 1, p[1] - 1, p[0] + 1, p[1] + 1)].some((s) =>
        segDist(...p, ...s.a, ...s.b) < s.hw + 0.8));
    if (posts.length < 2) throw new Error(`Canopy ${el.id} needs at least two supports clear of all road surfaces`);
    canopies.push({ id: el.id, pts: roof, posts, clearance: canopy.clearance });
    applied.push(`canopy ${el.id}: ${canopy.note}`);
    continue;
  }
  const fr = fitBuilding(ring, c, bStats, `OSM ${uid(el)}`);
  if (!fr) continue;
  const override = el.type === 'way' ? buildingFloors.get(el.id) : undefined;
  if (override) {
    buildingFloors.delete(el.id);
    applied.push(`building ${el.id}: ${override.note}`);
  }
  const levels = override?.floors ?? parseFloat(t['building:levels']);
  const rng = makeRng(hash32('b', el.type, el.id));
  const floors = Number.isFinite(levels) && levels > 0 && levels < 40 ? levels : floorsFor(rng, c[0], c[1], false);
  const b = { pts: fr, h: r1(floors * FLOOR_H), seed: hash32('b', el.type, el.id), real: floors === levels };
  if (t.building !== 'yes') b.kind = t.building;
  if (el.type === 'relation' && el.id === 10269519) {
    b.holes = el.members.filter((m) => m.role === 'inner' && m.geometry?.length >= 4)
      .map((m) => finishRing(m.geometry.map(({ lat, lon }) => project(lat, lon))).reverse())
      .filter((r) => r.every(([x, z]) => pointInRing(x, z, fr)));
    if (b.holes.length !== 2) throw new Error('Both Kurnool Collectorate courtyards must lie inside its footprint');
  }
  buildings.push(b);
  bStats.kept++;
}

/* ---------- Overture buildings (task K.1): only where OSM has none ---------- */
// A 2 m raster of every OSM outline. An Overture building is skipped if more than
// OV_MAX_COVER of it lies on an OSM building (Overture already merges OSM, Microsoft
// and Google outlines, so its own buildings do not overlap each other).
const OV_RES = 2;
const OV_MAX_COVER = 0.2;
const OV_SIMPLIFY = 0.5; // m
const ovW = Math.ceil((PA.maxX - PA.minX) / OV_RES);
const ovH = Math.ceil((PA.maxZ - PA.minZ) / OV_RES);
const osmOcc = new Uint8Array(ovW * ovH);
/** Calls fn(index) for each raster cell whose centre is inside the ring. */
function scanRing(ring, fn) {
  let z0 = Infinity, z1 = -Infinity;
  for (const p of ring) {
    z0 = Math.min(z0, p[1]);
    z1 = Math.max(z1, p[1]);
  }
  const j0 = Math.max(0, Math.floor((z0 - PA.minZ) / OV_RES));
  const j1 = Math.min(ovH - 1, Math.floor((z1 - PA.minZ) / OV_RES));
  const xs = [];
  for (let j = j0; j <= j1; j++) {
    const zc = PA.minZ + (j + 0.5) * OV_RES;
    xs.length = 0;
    for (let k = 0, n = ring.length; k < n; k++) {
      const a = ring[k];
      const b = ring[(k + 1) % n];
      if ((a[1] <= zc && b[1] > zc) || (b[1] <= zc && a[1] > zc)) xs.push(a[0] + ((zc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((xs[k] - PA.minX) / OV_RES - 0.5));
      const i1 = Math.min(ovW - 1, Math.floor((xs[k + 1] - PA.minX) / OV_RES - 0.5));
      for (let i = i0; i <= i1; i++) fn(j * ovW + i);
    }
  }
}
for (const r of osmFootprints) scanRing(r, (k) => (osmOcc[k] = 1));
/** Share of a ring's raster cells already on an OSM building (centroid cell for tiny rings). */
function osmCover(ring, c) {
  let n = 0, hit = 0;
  scanRing(ring, (k) => {
    n++;
    hit += osmOcc[k];
  });
  if (n === 0) {
    const i = Math.floor((c[0] - PA.minX) / OV_RES);
    const j = Math.floor((c[1] - PA.minZ) / OV_RES);
    return i >= 0 && j >= 0 && i < ovW && j < ovH ? osmOcc[j * ovW + i] : 0;
  }
  return hit / n;
}

const overture = await loadOverture();
const deferOverture = new Map(corrections.deferOverture.map((entry) => [entry.id, entry]));
const oStats = { total: 0, outside: 0, tiny: 0, broken: 0, onOsm: 0, shrunk: 0, dropped: 0, kept: 0, realHeight: 0, realFloors: 0 };
const oBySource = {};
for (const f of overture.buildings) {
  oStats.total++;
  const deferred = deferOverture.get(f.id);
  if (deferred) {
    deferOverture.delete(f.id);
    applied.push(`Overture footprint ${f.id}: ${deferred.note}`);
    continue;
  }
  let ring = toRing(f.ring.map(([lon, lat]) => [lat, lon]));
  if (ring.length < 3) {
    oStats.broken++;
    continue;
  }
  ring = simplify([...ring, ring[0]], OV_SIMPLIFY).slice(0, -1);
  const c = ringCentroid(ring);
  if (!inPA(c[0], c[1])) {
    oStats.outside++;
    continue;
  }
  if (ring.length < 3 || selfIntersects(ring)) {
    oStats.broken++;
    continue;
  }
  if (Math.abs(ringArea(ring)) < MIN_BUILDING_AREA) {
    oStats.tiny++;
    continue;
  }
  if (osmCover(ring, c) > OV_MAX_COVER) {
    oStats.onOsm++;
    continue;
  }
  const fr = fitBuilding(ring, c, oStats, `Overture ${f.id}`);
  if (!fr) continue;
  let h;
  let real = true;
  if (Number.isFinite(f.h) && f.h >= 2.5 && f.h < 120) {
    h = f.h;
    oStats.realHeight++;
  } else if (Number.isInteger(f.floors) && f.floors > 0 && f.floors < 40) {
    h = f.floors * FLOOR_H;
    oStats.realFloors++;
  } else {
    h = floorsFor(makeRng(hash32('ov', f.id)), c[0], c[1], false) * FLOOR_H;
    real = false;
  }
  const b = { pts: fr, h: r1(h), seed: hash32('ov', f.id), real };
  if (f.class) b.kind = f.class;
  buildings.push(b);
  oStats.kept++;
  const src = f.src.join('+');
  oBySource[src] = (oBySource[src] || 0) + 1;
}

if (buildingFloors.size) throw new Error(`Unmatched building floor overrides: ${[...buildingFloors.keys()].join(', ')}`);
if (canopyWays.size) throw new Error(`Unmatched canopy ways: ${[...canopyWays.keys()].join(', ')}`);
if (deferOverture.size) throw new Error(`Unmatched Overture footprint deferrals: ${[...deferOverture.keys()].join(', ')}`);

/* ================= WATER, RAIL, PARKS ================= */
const clipPA = (r) => clipRingToRect(r, PA.minX, PA.minZ, PA.maxX, PA.maxZ);
const wStats = { polygons: 0, lineStrips: 0, broken: 0, satellite: 0, satelliteHoles: 0, satelliteSkipped: 0 };
const riverbed = []; // river line strips: sandy bed in the game, no buildings, water only where the satellite sees it
const water = [];
for (const el of main) {
  const t = el.tags || {};
  if (!(t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir')) continue;
  for (const ring of closedRings(el)) {
    const r = clipPA(ring);
    if (r.length < 3 || Math.abs(ringArea(r)) < 50) continue;
    const fr = finishRing(r);
    if (fr.length < 3 || selfIntersects(fr)) {
      wStats.broken++;
      continue;
    }
    water.push({ pts: fr });
    wStats.polygons++;
  }
}
// River and canal centrelines (OSM has no outline for the KC Canal or the Handri) become
// strips of quads in `water` (drawn and solid), and are also kept as lines in `waterways`
// for banks and canal walls. Aqueducts (the KC Canal over the Handri) are drawn raised and
// culverts (under roads) are not drawn, so neither goes into `water`.
const LINE_WIDTH = { river: 30, canal: 12 };
// Width from the satellite water map (Dynamic World, 90th percentile over a year): every 20 m,
// look across the line for the wettest spot near it and measure the water there.
const WET = 50; // percent water probability counted as water (halfway across a blurred edge)
const eeWidths = [];
function measureWidth(line, kind) {
  const maxHalf = kind === 'river' ? 150 : 40;
  const search = kind === 'river' ? 40 : 15;
  const widths = [];
  const offsets = [];
  let stations = 0;
  let along = 0;
  let next = 10;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const nx = -uz, nz = ux;
    while (next <= along + L) {
      const t = next - along;
      const cx = a[0] + ux * t, cz = a[1] + uz * t;
      next += 20;
      stations++;
      const p = (s) => gridSample(eeGrids.water, cx + nx * s, cz + nz * s);
      let best = -1, bs = 0;
      for (let s = -search; s <= search; s++) {
        const v = p(s);
        if (v > best) {
          best = v;
          bs = s;
        }
      }
      if (best < WET) continue;
      let l = bs, r = bs;
      while (l > -maxHalf && p(l - 1) >= WET) l--;
      while (r < maxHalf && p(r + 1) >= WET) r++;
      if (l <= -maxHalf || r >= maxHalf) continue; // runs into a lake or the big river, not a channel width
      widths.push(r - l + 1);
      offsets.push((l + r) / 2);
    }
    along += L;
  }
  const med = (arr) => {
    const v = [...arr].sort((x, y) => x - y);
    return v.length ? v[Math.floor(v.length / 2)] : null;
  };
  const wet = widths.length;
  const ok = wet >= 3 && wet >= stations * 0.3;
  const width = ok ? Math.min(kind === 'river' ? 250 : 60, Math.max(5, Math.round(med(widths) * 2) / 2)) : null;
  return { stations, wet, width, offset: ok ? med(offsets) : null };
}
const waterFixUsed = new Set();
const waterways = [];
const wwStats = { aqueduct: 0, culvert: 0 };
for (const el of main) {
  const t = el.tags || {};
  if (el.type !== 'way' || !LINE_WIDTH[t.waterway]) continue;
  const tagged = parseFloat(t.width);
  const fix = corrections.waterWidths.find((c) => normName(t.name).includes(normName(c.name)) && normName(c.name));
  if (fix) waterFixUsed.add(fix);
  const wDefault = Number.isFinite(tagged) && tagged > 1 && tagged < 300 ? tagged : LINE_WIDTH[t.waterway];
  const part = t.bridge === 'aqueduct' ? 'aqueduct' : t.tunnel === 'culvert' || t.tunnel === 'yes' ? 'culvert' : null;
  if (part) wwStats[part]++;
  // Runs of the line inside the play area.
  const runs = [];
  let cur = [];
  for (const p of wayLines(el)[0].map(P)) {
    if (inPA(p[0], p[1])) cur.push(p);
    else {
      if (cur.length > 1) runs.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) runs.push(cur);
  for (const run of runs) {
    const line = simplify(run, 2).map((q) => [r1(q[0]), r1(q[1])]);
    if (line.length < 2) continue;
    const m = part ? null : measureWidth(line, t.waterway);
    const w = fix ? fix.width : m?.width ?? wDefault;
    if (m) eeWidths.push({ name: t.name || `unnamed ${t.waterway}`, len: Math.round(polyLen(line)), ...m, used: fix ? 'correction' : m.width ? 'satellite' : 'default' });
    const ww = { pts: line, w: r1(w), kind: t.waterway };
    if (t.name) ww.name = t.name;
    if (part) ww.part = part;
    waterways.push(ww);
    if (part) continue;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1];
      const [bx, bz] = line[i];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.5) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L;
      const nx = -uz * (w / 2), nz = ux * (w / 2);
      const ex = ux * (w / 4), ez = uz * (w / 4); // overlap neighbours at bends
      const quad = [
        [ax - ex + nx, az - ez + nz], [bx + ex + nx, bz + ez + nz],
        [bx + ex - nx, bz + ez - nz], [ax - ex - nx, az - ez - nz],
      ];
      const r = clipPA(quad);
      if (r.length < 3 || Math.abs(ringArea(r)) < 5) continue;
      if (t.waterway === 'river') riverbed.push(finishRing(r));
      else {
        water.push({ pts: finishRing(r) });
        wStats.lineStrips++;
      }
    }
  }
}

for (const c of corrections.waterWidths) {
  if (!waterFixUsed.has(c)) throw new Error(`corrections.json waterWidths: no river or canal line named like "${c.name}"`);
  applied.push(`water width ${c.width} m for "${c.name}"`);
}

const cellAt = (x, z) => {
  const i = Math.floor((x - PA.minX) / OV_RES);
  const j = Math.floor((z - PA.minZ) / OV_RES);
  return i >= 0 && j >= 0 && i < ovW && j < ovH ? j * ovW + i : -1;
};
// Real water outlines from the satellite water map (Dynamic World, 50% edge), kept only where
// they belong to a river or lake OSM knows (so flooded fields and canal blobs are left out).
{
  const g = eeGrids.water;
  const known = new Uint8Array(ovW * ovH); // OSM water polygons and river beds
  for (const w of water) scanRing(w.pts, (k) => (known[k] = 1));
  for (const r of riverbed) scanRing(r, (k) => (known[k] = 1));
  const toMetres = (p) => project(g.north - p[1] * g.dLat, g.west + p[0] * g.dLon);
  const rings = contours(g.data, g.width, g.height, 50).map((c) => {
    const m = c.ring.map(toMetres);
    const simple = simplify([...m, m[0]], 3.5).slice(0, -1);
    return { outer: c.outer, ring: simple };
  });
  const outers = [];
  for (const c of rings) {
    if (!c.outer || c.ring.length < 3) continue;
    const r = clipPA(c.ring);
    if (r.length < 3 || Math.abs(ringArea(r)) < 600) continue;
    const fr = finishRing(r);
    if (fr.length < 3 || selfIntersects(fr)) {
      wStats.broken++;
      continue;
    }
    let n = 0, hit = 0;
    scanRing(fr, (k) => {
      n++;
      hit += known[k];
    });
    if (!n || hit / n < 0.1) {
      wStats.satelliteSkipped++;
      continue;
    }
    outers.push({ pts: fr, holes: [] });
  }
  for (const c of rings) {
    if (c.outer || c.ring.length < 3 || Math.abs(ringArea(c.ring)) < 200) continue;
    const hole = finishRing(c.ring);
    if (hole.length < 3 || selfIntersects(hole)) continue;
    const owner = outers.find((o) => pointInRing(hole[0][0], hole[0][1], o.pts) && hole.every((p) => inPA(p[0], p[1])));
    if (!owner) continue;
    owner.holes.push(hole);
    wStats.satelliteHoles++;
  }
  for (const o of outers) {
    const w = { pts: o.pts };
    if (o.holes.length) w.holes = o.holes;
    water.push(w);
    wStats.satellite++;
  }
}

// No building stands in water or in a river bed: drop any that is more than 30% on them.
const waterOcc = new Uint8Array(ovW * ovH);
for (const w of water) scanRing(w.pts, (k) => (waterOcc[k] = 1));
for (const w of water) for (const h of w.holes || []) scanRing(h, (k) => (waterOcc[k] = 0));
for (const r of riverbed) scanRing(r, (k) => (waterOcc[k] = 1));
let inWater = 0;
{
  const keep = buildings.filter((b) => {
    let n = 0, hit = 0;
    scanRing(b.pts, (k) => {
      n++;
      hit += waterOcc[k];
    });
    const wet = n > 0 && hit / n > 0.3;
    if (wet) inWater++;
    return !wet;
  });
  buildings.length = 0;
  buildings.push(...keep);
}

// Railway: runs inside the play area, keeping OSM's bridge, electrification and siding tags.
// A closed rail loop that shares no node with other rail is a tagging mistake and is skipped.
const railWays = main.filter((el) => el.type === 'way' && el.tags?.railway === 'rail' && el.nodes);
const railNodeUse = new Map();
for (const el of railWays) for (const n of new Set(el.nodes)) railNodeUse.set(n, (railNodeUse.get(n) || 0) + 1);
const rail = [];
const railSkipped = [];
for (const el of railWays) {
  const t = el.tags;
  const loop = el.nodes[0] === el.nodes[el.nodes.length - 1];
  if (loop && !el.nodes.some((n) => railNodeUse.get(n) > 1)) {
    railSkipped.push(`${t.name || 'way ' + el.id} (closed loop, not connected)`);
    continue;
  }
  const flags = {};
  if (t.bridge && t.bridge !== 'no') flags.bridge = true;
  if (t.electrified && t.electrified !== 'no') flags.electric = true;
  if (t.service) flags.service = t.service;
  let cur = [];
  const flush = () => {
    if (cur.length > 1) {
      const run = { pts: simplify(cur, SIMPLIFY_TOL).map((q) => [r1(q[0]), r1(q[1])]), ...flags };
      // Bridges that cross water are drawn high on piers; the rest stay at ground level.
      if (run.bridge) {
        let n = 0, wet = 0;
        for (let i = 1; i < run.pts.length; i++) {
          const a = run.pts[i - 1], b = run.pts[i];
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let d = 0; d < L; d += 2) {
            const k = cellAt(a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L);
            n++;
            if (k >= 0 && waterOcc[k]) wet++;
          }
        }
        if (n && wet / n > 0.2) run.overWater = true;
      }
      rail.push(run);
    }
    cur = [];
  };
  for (const p of wayLines(el)[0].map(P)) {
    if (inPA(p[0], p[1])) cur.push(p);
    else flush();
  }
  flush();
}

/* ---------- Railway station and tracks (task K.5) ---------- */
// No building on the tracks: drop any within 3 m of a track centreline. Platforms: OSM's
// railway=platform ways, plus long narrow satellite outlines lying beside and along the tracks
// near Kurnool City station (Google sees the platform roofs as buildings); those become
// platforms with shelters instead of houses.
const railSegGrid = new Grid(32);
for (const run of rail) for (let i = 1; i < run.pts.length; i++) {
  const a = run.pts[i - 1], b = run.pts[i];
  railSegGrid.add({ a, b }, Math.min(a[0], b[0]) - 3, Math.min(a[1], b[1]) - 3, Math.max(a[0], b[0]) + 3, Math.max(a[1], b[1]) + 3);
}
function nearestRail(x, z, r) {
  let best = null;
  for (const sg of railSegGrid.query(x - r, z - r, x + r, z + r)) {
    const d = segDist(x, z, sg.a[0], sg.a[1], sg.b[0], sg.b[1]);
    if (d < r && (!best || d < best.d)) best = { d, sg };
  }
  return best;
}
function onTracks(ring) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of ring) {
    x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]);
    x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]);
  }
  for (const sg of railSegGrid.query(x0 - 3, z0 - 3, x1 + 3, z1 + 3)) {
    if (pointInRing(sg.a[0], sg.a[1], ring) || pointInRing(sg.b[0], sg.b[1], ring)) return true;
    for (let i = 0, n = ring.length; i < n; i++) if (segSegDist(ring[i], ring[(i + 1) % n], sg.a, sg.b) < 3) return true;
  }
  return false;
}
const platforms = [];
const stStats = { onTracks: 0, osmPlatforms: 0, roofs: 0, underPlatform: 0 };
for (const el of detailEls) {
  const t = el.tags || {};
  if (el.type !== 'way' || !(t.railway === 'platform' || (t.public_transport === 'platform' && t.train === 'yes'))) continue;
  const line = wayLines(el)[0].map(P);
  if (line.length < 2) continue;
  const closed = samePt(line[0], line[line.length - 1]) && line.length > 3;
  const w = Number.isFinite(parseFloat(t.width)) ? parseFloat(t.width) : 6;
  const ring = closed ? finishRing(line.slice(0, -1)) : finishRing(orientedBox(line, w / 2));
  if (ring.length < 3 || !ring.every((p) => inPA(p[0], p[1]))) continue;
  platforms.push({ pts: ring, roof: false });
  stStats.osmPlatforms++;
}
const station = lmById.station;
let clearedTransportBuildings = 0;
const tomb = wide.find((e) => e.id === 742784121 && e.tags?.historic === 'memorial');
const tombOutline = tomb && closedRings(tomb).map(finishRing)[0];
if (!tombOutline || tombOutline.length < 4 || overlapsRoad(tombOutline)) throw new Error('Kurnool tomb footprint is missing or crosses a road');
{
  const keep = [];
  const mappedPlatforms = platforms.slice();
  for (const b of buildings) {
    if (onTracks(b.pts)) {
      stStats.onTracks++;
      continue;
    }
    const c = ringCentroid(b.pts);
    const host = mappedPlatforms.find((p) => pointInRing(c[0], c[1], p.pts));
    if (host) {
      const outline = finishRing(orientedBox(b.pts, 0));
      const long = Math.max(...outline.map((p, i) => Math.hypot(p[0] - outline[(i + 1) % 4][0], p[1] - outline[(i + 1) % 4][1])));
      if (long >= 10) platforms.push({ pts: outline, roof: true, roofOnly: true });
      stStats.underPlatform++;
      continue;
    }
    if (b.kind !== 'train_station' && onTransportGround(b.pts)) {
      clearedTransportBuildings++;
      continue;
    }
    if (ringsTouch(b.pts, tombOutline)) continue;
    if (station && Math.hypot(c[0] - station.x, c[1] - station.z) < 1200 && b.kind !== 'train_station') {
      const box = orientedBox(b.pts, 0);
      const L = Math.hypot(box[1][0] - box[0][0], box[1][1] - box[0][1]);
      const W = Math.hypot(box[3][0] - box[0][0], box[3][1] - box[0][1]);
      const near = nearestRail(c[0], c[1], 22);
      if (near && L >= 25 && W <= 15 && L / W >= 3) {
        const ux = (box[1][0] - box[0][0]) / L, uz = (box[1][1] - box[0][1]) / L;
        const rl = Math.hypot(near.sg.b[0] - near.sg.a[0], near.sg.b[1] - near.sg.a[1]) || 1;
        const along = Math.abs((ux * (near.sg.b[0] - near.sg.a[0]) + uz * (near.sg.b[1] - near.sg.a[1])) / rl);
        if (along > 0.95) {
          platforms.push({ pts: finishRing(box), roof: true });
          stStats.roofs++;
          continue;
        }
      }
    }
    keep.push(b);
  }
  buildings.length = 0;
  buildings.push(...keep);
  buildings.push({ pts: tombOutline, h: 9.4, seed: hash32('b', 'way', tomb.id), real: true, kind: 'memorial' });
}

const parks = [];
let osmParks = 0;
for (const el of main) {
  const t = el.tags || {};
  const isPark = /^(park|garden|playground|stadium|pitch)$/.test(t.leisure || '') || /^(grass|recreation_ground)$/.test(t.landuse || '');
  if (!isPark) continue;
  for (const ring of closedRings(el)) {
    const r = clipPA(ring);
    if (r.length < 3 || Math.abs(ringArea(r)) < 50) continue;
    const fr = finishRing(r);
    if (fr.length < 3 || selfIntersects(fr)) continue;
    const field = /^(stadium|pitch)$/.test(t.leisure || '');
    parks.push({ pts: fr, ...(field ? { field } : {}) });
    osmParks++;
  }
}

const pedestrianWays = [];
for (const el of main) {
  const tags = el.tags || {};
  if (!['footway', 'path', 'pedestrian', 'steps'].includes(tags.highway) || tags.area === 'yes') continue;
  if ((tags.bridge && tags.bridge !== 'no') || (tags.tunnel && tags.tunnel !== 'no')) continue;
  const crossing = tags.footway === 'crossing';
  const kind = crossing && /^(marked|zebra|traffic_signals)$/.test(tags.crossing || '') ? 'crossing'
    : tags.footway === 'sidewalk' ? 'sidewalk' : 'path';
  const width = metres(tags.width);
  for (const line of wayLines(el)) {
    let run = [];
    const flush = () => {
      if (run.length >= 2 && polyLen(run) >= 0.5) {
        pedestrianWays.push({ pts: run, kind, width: width >= 0.5 && width <= 10 ? width : kind === 'crossing' ? 2.4 : 1.5 });
      }
      run = [];
    };
    for (const point of line) {
      const [x, z] = P(point);
      if (!inPA(x, z)) flush();
      else {
        const p = [r1(x), r1(z)];
        const last = run.at(-1);
        if (!last || last[0] !== p[0] || last[1] !== p[1]) run.push(p);
      }
    }
    flush();
  }
}

// OSM footbridge and its approach at Kurnool City station. Heights are set from
// the rail profile in the game because OSM supplies only the plan geometry.
const stationFootbridgeWay = main.find((el) => el.id === 97689841 && el.tags?.bridge === 'yes');
const stationFootbridge = stationFootbridgeWay && wayLines(stationFootbridgeWay)[0].map((p) => P(p).map(r1));
if (!stationFootbridge || stationFootbridge.length < 2) throw new Error('Mapped Kurnool City station footbridge is missing');

/* ================= SATELLITE HEIGHTS (task K.5) ================= */
// Google Open Buildings 2.5D heights (2023, 4 m pixels). A building without an OSM level
// count takes the 80th percentile of the pixels inside its outline, if enough of them show a
// building; otherwise its style height stays.
const hStats = { satellite: 0, osmLevels: 0, notSeen: 0 };
const hFloors = [0, 0, 0, 0, 0, 0]; // 1, 2, 3, 4, 5, 6+ floors
{
  const g = eeGrids.heights;
  for (const b of buildings) {
    if (b.real) {
      hStats.osmLevels++;
      continue;
    }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of b.pts) {
      x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]);
      x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]);
    }
    const [i0, j0] = gridPx(g, x0, z0); // north-west corner: smallest i and j
    const [i1, j1] = gridPx(g, x1, z1);
    const vals = [];
    let n = 0;
    for (let j = Math.floor(j0); j <= Math.floor(j1); j++) {
      for (let i = Math.floor(i0); i <= Math.floor(i1); i++) {
        const lon = g.west + (i + 0.5) * g.dLon;
        const lat = g.north - (j + 0.5) * g.dLat;
        const [px, pz] = project(lat, lon);
        if (!pointInRing(px, pz, b.pts)) continue;
        n++;
        const v = gridCell(g, i, j);
        if (v > 0) vals.push(v / 2);
      }
    }
    if (n === 0) {
      const c = ringCentroid(b.pts);
      const [ci, cj] = gridPx(g, c[0], c[1]);
      n = 1;
      const v = gridCell(g, Math.floor(ci), Math.floor(cj));
      if (v > 0) vals.push(v / 2);
    }
    if (!vals.length || vals.length < n * 0.3) {
      hStats.notSeen++;
      continue;
    }
    vals.sort((p, q) => p - q);
    const h = Math.min(100, Math.max(3, vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.8))]));
    b.h = r1(h);
    b.real = true;
    hStats.satellite++;
  }
  for (const b of buildings) hFloors[Math.min(5, Math.max(0, Math.round(b.h / FLOOR_H) - 1))]++;
}

/* ================= KURNOOL STYLES (task K.2) ================= */
// One style per building from OSM land use, building tags, shops and amenities, named
// neighbourhoods and building density. Ids match STYLE in src/map/buildingStyle.ts.
const STYLE = { plain: 0, old: 1, colony: 2, market: 3, campus: 4, outskirts: 5, industrial: 6 };
const STYLE_NAMES = Object.fromEntries(Object.entries(STYLE).map(([k, v]) => [v, k]));
const centreOf = (el) => {
  const c = centerOf(el);
  return c ? P(c) : null;
};

// Land-use areas (and amenity grounds) that decide a style outright.
const ZONE_OF_LANDUSE = { industrial: 'industrial', garages: 'industrial', commercial: 'market', retail: 'market', residential: 'colony', education: 'campus', institutional: 'campus', military: 'campus', religious: 'campus' };
const CAMPUS_AMENITY = /^(school|college|university|hospital|clinic|townhall|police|library|courthouse|kindergarten|public_building)$/;
const zoneGrid = new Grid(100);
let zoneCount = 0;
for (const el of [...detailEls, ...main]) {
  if (el.type === 'node') continue;
  const t = el.tags || {};
  const zone = ZONE_OF_LANDUSE[t.landuse] || (CAMPUS_AMENITY.test(t.amenity || '') ? 'campus' : null);
  if (!zone) continue;
  for (const ring of closedRings(el)) {
    if (ring.length < 3) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const p of ring) {
      x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]);
      x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]);
    }
    zoneGrid.add({ ring, zone, area: Math.abs(ringArea(ring)) }, x0, z0, x1, z1);
    zoneCount++;
  }
}
/** The smallest land-use zone containing a point (smallest wins, so a school inside a residential area is a campus). */
function zoneAt(x, z) {
  let best = null;
  for (const it of zoneGrid.query(x, z, x, z)) {
    if ((!best || it.area < best.area) && pointInRing(x, z, it.ring)) best = it;
  }
  return best?.zone ?? null;
}

// Shops and other street-front businesses, as points.
const shopGrid = new Grid(50);
let shopCount = 0;
for (const el of detailEls) {
  const t = el.tags || {};
  const isShop = t.shop || t.office || t.craft || /^(restaurant|fast_food|cafe|bank|atm|pharmacy|marketplace|fuel|ice_cream|bar|cinema|theatre|doctors|dentist|clinic)$/.test(t.amenity || '') || t.tourism === 'hotel';
  if (!isShop) continue;
  const c = centreOf(el);
  if (!c || !inPA(c[0], c[1])) continue;
  shopGrid.add(c, c[0], c[1], c[0], c[1]);
  shopCount++;
}
const shopsNear = (x, z, r) => {
  let n = 0;
  for (const p of shopGrid.query(x - r, z - r, x + r, z + r)) if (Math.hypot(p[0] - x, p[1] - z) < r) n++;
  return n;
};

// Named neighbourhoods: old-city names, colonies, villages.
const OLD_NAMES = /\b(pet|peta|pura|bagh|qila|beedh|padakhana|marwari|bazaar|bazar|old town|old city|old bus stand)\b/i;
const COLONY_NAMES = /(nagar|colony|estates?|township|camp|residency|layout|enclave|quarters|villas)/i;
const places = [];
for (const el of [...detailEls, ...wide]) {
  const t = el.tags || {};
  if (!t.place || !t.name) continue;
  const c = centreOf(el);
  if (!c) continue;
  let kind = null;
  if (/^(village|hamlet)$/.test(t.place)) kind = 'outskirts';
  if (COLONY_NAMES.test(t.name)) kind = 'colony';
  if (OLD_NAMES.test(t.name) && t.place !== 'village') kind = 'old';
  if (kind && !places.some((p) => p.name === t.name && Math.hypot(p.x - c[0], p.z - c[1]) < 50)) places.push({ name: t.name, kind, x: c[0], z: c[1] });
}
// The fort area is the heart of the old city.
if (lmById.fort) places.push({ name: 'Konda Reddy Fort', kind: 'old', x: lmById.fort.x, z: lmById.fort.z });
const PLACE_RADIUS = { old: 450, colony: 600, outskirts: 700 };
function placeKindAt(x, z) {
  let best = null;
  let bd = Infinity;
  for (const p of places) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < PLACE_RADIUS[p.kind] && d < bd) {
      bd = d;
      best = p;
    }
  }
  return best?.kind ?? null;
}

// Building cover per 50 m cell, smoothed over the 3 x 3 neighbourhood (share of ground under roofs).
const DC = 50;
const DW = Math.ceil((PA.maxX - PA.minX) / DC);
const DH = Math.ceil((PA.maxZ - PA.minZ) / DC);
const cover = new Float32Array(DW * DH);
for (const b of buildings) {
  const c = ringCentroid(b.pts);
  const i = Math.floor((c[0] - PA.minX) / DC);
  const j = Math.floor((c[1] - PA.minZ) / DC);
  if (i >= 0 && j >= 0 && i < DW && j < DH) cover[j * DW + i] += Math.abs(ringArea(b.pts)) / (DC * DC);
}
function coverAt(x, z) {
  const i = Math.floor((x - PA.minX) / DC);
  const j = Math.floor((z - PA.minZ) / DC);
  let s = 0;
  let n = 0;
  for (let dj = -1; dj <= 1; dj++) {
    for (let di = -1; di <= 1; di++) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= DW || jj >= DH) continue;
      s += cover[jj * DW + ii];
      n++;
    }
  }
  return n ? s / n : 0;
}

// Main roads, for shop fronts.
const MAIN_ROAD = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link']);
const MARKET_ROADS = /(park road|bus stand|bazaar|bazar|main road|market|station road|mosque road|sunkesula road|kurnool road|nandyal road)/i;
const mainSegGrid = new Grid(32);
roads.forEach((road, ri) => {
  if (road.id === -1) return;
  const named = MARKET_ROADS.test(roadNames[ri] || '');
  if (!MAIN_ROAD.has(road.kind) && !named) return;
  const hw = road.width / 2;
  for (let k = 1; k < road.pts.length; k++) {
    const a = road.pts[k - 1], b = road.pts[k];
    mainSegGrid.add({ a, b, hw, named, big: road.kind !== 'tertiary' && road.kind !== 'tertiary_link' }, Math.min(a[0], b[0]) - hw, Math.min(a[1], b[1]) - hw, Math.max(a[0], b[0]) + hw, Math.max(a[1], b[1]) + hw);
  }
});
const FRONT = 9; // m from the road edge to the building for a shop front
/** The main road a building fronts (closest edge within FRONT m of the kerb), or null. */
function frontRoad(ring) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of ring) {
    x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]);
    x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]);
  }
  const m = maxHalfWidth + FRONT;
  let best = null;
  for (const s of mainSegGrid.query(x0 - m, z0 - m, x1 + m, z1 + m)) {
    for (let i = 0, n = ring.length; i < n; i++) {
      const d = segSegDist(ring[i], ring[(i + 1) % n], s.a, s.b) - s.hw;
      if (d < FRONT && (!best || d < best.d)) best = { d, s };
    }
  }
  return best?.s ?? null;
}

const CAMPUS_KINDS = /^(school|college|university|hospital|public|government|civic|office|kindergarten|train_station|transportation|dormitory|military|religious|temple|mosque|church)$/;
const INDUSTRIAL_KINDS = /^(industrial|warehouse|shed|factory|garage|garages|hangar|manufacture|storage_tank|service)$/;
const MARKET_KINDS = /^(commercial|retail|shop|supermarket|kiosk|hotel)$/;

function pickStyle(b) {
  const c = ringCentroid(b.pts);
  const k = b.kind ?? '';
  if (INDUSTRIAL_KINDS.test(k)) return STYLE.industrial;
  if (CAMPUS_KINDS.test(k)) return STYLE.campus;
  const zone = zoneAt(c[0], c[1]);
  if (zone === 'industrial') return STYLE.industrial;
  if (zone === 'campus') return STYLE.campus;
  const cov = coverAt(c[0], c[1]);
  const place = placeKindAt(c[0], c[1]);
  const front = frontRoad(b.pts);
  const shops = shopsNear(c[0], c[1], 60);
  const busy = isCommercial(c[0], c[1]) || zone === 'market' || shops > 0 || place === 'old';
  // Kurnool's main roads are lined with shops wherever the area is built up.
  if (MARKET_KINDS.test(k) || (front && (front.named || busy || (front.big && cov > 0.1) || cov > 0.2))) return STYLE.market;
  if (place === 'old' || (cov > 0.28 && lmById.fort && Math.hypot(c[0] - lmById.fort.x, c[1] - lmById.fort.z) < 2000)) return STYLE.old;
  if (place === 'outskirts' || (cov < 0.07 && place !== 'colony')) return STYLE.outskirts;
  if (place === 'colony' || zone === 'colony' || k === 'house' || k === 'residential' || k === 'detached') return STYLE.colony;
  return STYLE.plain;
}

/** Floors for a style when OSM or Overture gave no real height. */
function styleHeight(b, style) {
  const rng = makeRng(b.seed >>> 0);
  const c = ringCentroid(b.pts);
  const area = Math.abs(ringArea(b.pts));
  switch (style) {
    case STYLE.old: return (2 + Math.floor(rng() * 2)) * FLOOR_H; // 2..3
    case STYLE.colony: return (rng() < 0.55 ? 1 : 2) * FLOOR_H + (rng() < 0.3 ? 0.4 : 0);
    case STYLE.market: return (isCommercial(c[0], c[1]) ? 3 + Math.floor(rng() * 4) : 2 + Math.floor(rng() * 3)) * FLOOR_H;
    case STYLE.campus: return (area > 600 ? 3 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2)) * FLOOR_H;
    case STYLE.outskirts: return (rng() < 0.8 ? 1 : 2) * FLOOR_H;
    case STYLE.industrial: return 4.5 + rng() * 3.5;
    default: return floorsFor(rng, c[0], c[1]) * FLOOR_H;
  }
}

const styleCount = {};
for (const b of buildings) {
  b.style = pickStyle(b);
  if (!b.real) b.h = r1(styleHeight(b, b.style));
  styleCount[STYLE_NAMES[b.style]] = (styleCount[STYLE_NAMES[b.style]] || 0) + 1;
}

// Compound walls around colony houses where the whole wall fits: clear of roads, other
// buildings and other compound walls. Same box as compoundWall() in src/map/buildingStyle.ts.
const WALL_GAP = 1.8;
const GATE_ROAD_SEARCH = 40;
function orientedBox(ring, pad) {
  let best = 0, ux = 1, uz = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > best) {
      best = L;
      ux = (b[0] - a[0]) / L;
      uz = (b[1] - a[1]) / L;
    }
  }
  const nx = -uz, nz = ux;
  let u0 = Infinity, u1 = -Infinity, n0 = Infinity, n1 = -Infinity;
  for (const [x, z] of ring) {
    const u = x * ux + z * uz, n = x * nx + z * nz;
    u0 = Math.min(u0, u); u1 = Math.max(u1, u);
    n0 = Math.min(n0, n); n1 = Math.max(n1, n);
  }
  u0 -= pad; u1 += pad; n0 -= pad; n1 += pad;
  const at = (u, n) => [u * ux + n * nx, u * uz + n * nz];
  return [at(u0, n0), at(u1, n0), at(u1, n1), at(u0, n1)];
}
const bOcc = new Uint8Array(ovW * ovH);
for (const b of buildings) scanRing(b.pts, (k) => (bOcc[k] = 1));
const wallOcc = new Uint8Array(ovW * ovH);
const wallPaths = new Grid(32);
for (const { pts, width } of pedestrianWays) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    wallPaths.add({ a, b, width }, ...ringBounds([a, b]));
  }
}
let walled = 0;
buildings.forEach((b) => {
  if (b.style !== STYLE.colony && !([STYLE.old, STYLE.plain, STYLE.outskirts].includes(b.style) &&
    /^(house|detached|residential|semidetached_house|terrace)$/.test(b.kind ?? ''))) return;
  const area = Math.abs(ringArea(b.pts));
  if (area < 24 || area > 420 || b.pts.length > 12) return;
  const box = orientedBox(b.pts, WALL_GAP);
  if (box.some((p) => !inPA(p[0], p[1])) || overlapsRoad(box) || onTransportGround(box)) return;
  const [x0, z0, x1, z1] = ringBounds(box);
  for (const { a, b, width } of wallPaths.query(x0 - 6, z0 - 6, x1 + 6, z1 + 6)) {
    if (pointInRing(...a, box) || pointInRing(...b, box) ||
      box.some((p, i) => segSegDist(p, box[(i + 1) % 4], a, b) < width / 2 + 0.5)) return;
  }
  let clash = false;
  scanRing(box, (k) => {
    if (clash) return;
    if (wallOcc[k]) clash = true;
    else if (bOcc[k]) {
      const i = k % ovW, j = Math.floor(k / ovW);
      if (!pointInRing(PA.minX + (i + 0.5) * OV_RES, PA.minZ + (j + 0.5) * OV_RES, b.pts)) clash = true;
    }
  });
  if (clash) return;
  // Gate on the side facing the nearest road.
  let gate = 0;
  let gd = Infinity;
  for (let s = 0; s < 4; s++) {
    const a = box[s], e = box[(s + 1) % 4];
    const mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2;
    for (const seg of segGrid.query(mx - GATE_ROAD_SEARCH, mz - GATE_ROAD_SEARCH, mx + GATE_ROAD_SEARCH, mz + GATE_ROAD_SEARCH)) {
      const d = segDist(mx, mz, seg.a[0], seg.a[1], seg.b[0], seg.b[1]);
      if (d < gd) {
        gd = d;
        gate = s;
      }
    }
  }
  if (gd === Infinity || polyLen([box[gate], box[(gate + 1) % 4]]) < 5.25) return;
  b.gate = gate;
  scanRing(box, (k) => (wallOcc[k] = 1));
  walled++;
});

/* ================= SPAWN ================= */
const spawnLm = lmById.rajvihar;
if (!spawnLm) throw new Error('Rajvihar landmark not found, cannot place the spawn point');
let spawnNode = 0;
let sd = Infinity;
nodes.forEach(([x, z], n) => {
  const d = Math.hypot(x - spawnLm.x, z - spawnLm.z);
  if (d < sd) {
    sd = d;
    spawnNode = n;
  }
});
const spawnEdge = edges.find((e) => e.a === spawnNode || e.b === spawnNode);
const sp = roads[spawnEdge.road].pts;
const [sx, sz] = nodes[spawnNode];
const [tx, tz] = spawnEdge.a === spawnNode ? sp[spawnEdge.i0 + 1] : sp[spawnEdge.i1 - 1];
const spawn = { x: sx, z: sz, heading: Math.round(Math.atan2(tx - sx, tz - sz) * 1000) / 1000 };

/* ================= STREET DETAILS (task K.3) ================= */
// Electric poles with wires, roadside neem trees, hoardings, places of worship and auto
// stands, placed where the ground is free: no building, water or other road. Kerbs,
// dividers and divider lights come from the road shapes in the game (src/map/props.ts).
const dm = (v) => Math.round(v * 10);
const propOcc = new Uint8Array(ovW * ovH); // props already placed
/** True if a disc of radius r is clear of buildings, water, placed props and every road's surface (plus margin). */
const clearZones = corrections.clearProps.map((c) => {
  const [x, z] = P(c.at);
  return { x, z, r: c.radius, used: 0, c };
});
const inClearZone = (x, z, r) => clearZones.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r && ++q.used);
function spotFree(x, z, r, roadMargin) {
  if (!inPA(x, z) || inClearZone(x, z, r)) return false;
  for (let dz = -r; dz <= r + 1e-6; dz += Math.max(r, 0.5)) {
    for (let dx = -r; dx <= r + 1e-6; dx += Math.max(r, 0.5)) {
      const k = cellAt(x + dx, z + dz);
      if (k < 0 || bOcc[k] || waterOcc[k] || propOcc[k] || wallOcc[k]) return false;
    }
  }
  const m = maxHalfWidth + roadMargin + r;
  for (const s of segGrid.query(x - m, z - m, x + m, z + m)) {
    if (segDist(x, z, s.a[0], s.a[1], s.b[0], s.b[1]) < s.hw + roadMargin + r) return false;
  }
  return true;
}
const markProp = (x, z) => {
  const k = cellAt(x, z);
  if (k >= 0) propOcc[k] = 1;
};
// Junctions (3 or more road pieces): props keep clear of them.
const nodeDeg = new Map();
for (const e of edges) for (const n of [e.a, e.b]) nodeDeg.set(n, (nodeDeg.get(n) || 0) + 1);
const junctionGrid = new Grid(50);
for (const [n, d] of nodeDeg) if (d >= 3) junctionGrid.add(nodes[n], nodes[n][0], nodes[n][1], nodes[n][0], nodes[n][1]);
const nearJunction = (x, z, r) => [...junctionGrid.query(x - r, z - r, x + r, z + r)].some((p) => Math.hypot(p[0] - x, p[1] - z) < r);
/** Walks a polyline, calling fn(x, z, ux, uz) every `step` metres, starting `start` metres in. */
function walkRoad(pts, step, start, fn) {
  let next = start;
  let done = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    while (next <= done + L) {
      const t = next - done;
      fn(a[0] + ux * t, a[1] + uz * t, ux, uz);
      next += step;
    }
    done += L;
  }
}

// Electric poles on the left verge of town roads, every 38 m, wired in runs.
const POLE_ROADS = new Set(['secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'road', 'living_street']);
const poleRuns = [];
let poleCount = 0;
roads.forEach((road) => {
  if (road.id === -1 || road.bridge || !POLE_ROADS.has(road.kind)) return;
  const off = road.width / 2 + 0.6;
  let run = [];
  const flush = () => {
    if (run.length >= 4) {
      // Stored as [x0, z0, dx1, dz1, ...] in decimetres (poles are close together).
      poleRuns.push(run.map((v, i) => (i < 2 ? v : v - run[i - 2])));
      poleCount += run.length / 2;
    }
    run = [];
  };
  walkRoad(road.pts, 38, 10, (x, z, ux, uz) => {
    const px = x + uz * off, pz = z - ux * off; // left of travel direction
    if (nearJunction(px, pz, 9) || !spotFree(px, pz, 0.3, 0.25)) return flush();
    markProp(px, pz);
    run.push(dm(px), dm(pz));
  });
  flush();
});

// Neem trees on the verges of town and colony roads, alternating sides, every 26 m.
const TREE_ROADS = new Set(['tertiary', 'tertiary_link', 'residential', 'unclassified', 'road', 'secondary', 'secondary_link', 'primary', 'trunk']);
const trees = [];
roads.forEach((road, ri) => {
  if (road.id === -1 || road.bridge || !TREE_ROADS.has(road.kind)) return;
  const rng = makeRng(hash32('trees', roadNumber[ri]));
  let side = rng() < 0.5 ? 1 : -1;
  walkRoad(road.pts, 26, 6 + rng() * 14, (x, z, ux, uz) => {
    side = -side;
    if (rng() < 0.35) return;
    const off = road.width / 2 + 2.2 + rng() * 1.2;
    const tx = x + uz * off * side, tz = z - ux * off * side;
    if (nearJunction(tx, tz, 12) || !spotFree(tx, tz, 1.2, 0.8)) return;
    markProp(tx, tz);
    trees.push(dm(tx), dm(tz));
  });
});

// Hoardings facing main roads, every 240 m or so.
const HOARDING_ROADS = new Set(['trunk', 'primary', 'secondary']);
const hoardings = [];
roads.forEach((road, ri) => {
  if (road.id === -1 || road.bridge || !HOARDING_ROADS.has(road.kind)) return;
  const rng = makeRng(hash32('hoarding', roadNumber[ri]));
  walkRoad(road.pts, 240, 60 + rng() * 120, (x, z, ux, uz) => {
    const side = rng() < 0.5 ? 1 : -1;
    const off = road.width / 2 + 3.5;
    const hx = x + uz * off * side, hz = z - ux * off * side;
    // Board 6 m wide along the road: check both ends and the middle.
    const ends = [-2.6, 0, 2.6].map((t) => [hx + ux * t, hz + uz * t]);
    if (nearJunction(hx, hz, 15) || !ends.every(([px, pz]) => spotFree(px, pz, 0.6, 1.5))) return;
    for (const [px, pz] of ends) markProp(px, pz);
    // Board faces the road: its front normal points from the board to the road.
    const a = Math.round((Math.atan2(-uz * side, ux * side) * 180) / Math.PI);
    hoardings.push(dm(hx), dm(hz), a);
  });
});

// Places of worship: OSM points and outlines. A small building under the point becomes
// the temple, mosque or church; otherwise a small one is placed on free ground, facing the road.
const RELIGION = { hindu: 'h', muslim: 'm', christian: 'c' };
const worship = [];
const removeBuilding = new Set();
let worshipSkipped = 0;
const worshipEls = [...detailEls, ...main].filter((el) => el.tags?.amenity === 'place_of_worship' || /^(temple|mosque|church|chapel|shrine)$/.test(el.tags?.building || ''));
const seenWorship = [];
for (const el of worshipEls) {
  const t = el.tags;
  const c = centreOf(el);
  if (!c || !inPA(c[0], c[1])) continue;
  if (seenWorship.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 25)) continue;
  seenWorship.push(c);
  const kindByBuilding = { mosque: 'm', church: 'c', chapel: 'c', temple: 'h', shrine: 'h' };
  const r = RELIGION[t.religion] || kindByBuilding[t.building] || (/masjid|mosque|dargah|idgah/i.test(t.name || '') ? 'm' : /church|chapel/i.test(t.name || '') ? 'c' : 'h');
  // The building under the point, if any.
  let host = -1;
  for (let i = 0; i < buildings.length && host < 0; i++) {
    const b = buildings[i];
    const p0 = b.pts[0];
    if (Math.abs(p0[0] - c[0]) > 80 || Math.abs(p0[1] - c[1]) > 80) continue;
    if (pointInRing(c[0], c[1], b.pts)) host = i;
  }
  let rec;
  if (inClearZone(c[0], c[1], 5)) {
    worshipSkipped++;
    continue;
  }
  if (host >= 0) {
    const b = buildings[host];
    if (Math.abs(ringArea(b.pts)) > 1200 || removeBuilding.has(host)) {
      worshipSkipped++;
      continue;
    }
    const box = orientedBox(b.pts, 0);
    const w = Math.hypot(box[1][0] - box[0][0], box[1][1] - box[0][1]);
    const d = Math.hypot(box[3][0] - box[0][0], box[3][1] - box[0][1]);
    const cx = (box[0][0] + box[2][0]) / 2, cz = (box[0][1] + box[2][1]) / 2;
    const a = Math.atan2(box[1][0] - box[0][0], box[1][1] - box[0][1]);
    rec = { x: r1(cx), z: r1(cz), a: Math.round(a * 1000) / 1000, w: r1(Math.max(4, w)), d: r1(Math.max(4, d)), r };
    removeBuilding.add(host);
  } else {
    const size = r === 'm' ? 12 : 9;
    if (!spotFree(c[0], c[1], size / 2, 1)) {
      worshipSkipped++;
      continue;
    }
    // Face the nearest road.
    let best = null;
    for (const s of segGrid.query(c[0] - 60, c[1] - 60, c[0] + 60, c[1] + 60)) {
      const d = segDist(c[0], c[1], s.a[0], s.a[1], s.b[0], s.b[1]);
      if (!best || d < best.d) best = { d, s };
    }
    const a = best ? Math.atan2(best.s.b[0] - best.s.a[0], best.s.b[1] - best.s.a[1]) : 0;
    rec = { x: r1(c[0]), z: r1(c[1]), a: Math.round(a * 1000) / 1000, w: size, d: size, r };
  }
  Object.assign(rec, parody(t.name || { h: 'Unnamed temple', m: 'Unnamed mosque', c: 'Unnamed church' }[r]));
  worship.push(rec);
  for (let dx = -rec.w / 2; dx <= rec.w / 2; dx += 2) for (let dz = -rec.d / 2; dz <= rec.d / 2; dz += 2) markProp(rec.x + dx, rec.z + dz);
}
const keptBuildings = buildings.filter((_, i) => !removeBuilding.has(i));
buildings.length = 0;
buildings.push(...keptBuildings);

// Auto stands: a row of parked autos at the kerb of a main road near busy landmarks.
const autoStands = [];
const STAND_AT = ['busstand', 'station', 'rajvihar', 'ccamp', 'ggh', 'kmc', 'fort'];
for (const id of STAND_AT) {
  const lm = lmById[id];
  if (!lm) continue;
  let best = null;
  roads.forEach((road) => {
    if (road.id === -1 || road.bridge || road.width < 7) return;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 30) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      const d = Math.hypot(mx - lm.x, mz - lm.z);
      if (d > 200 || Math.hypot(mx - spawn.x, mz - spawn.z) < 70 || nearJunction(mx, mz, 18)) continue;
      const score = d - road.width * 4;
      if (!best || score < best.score) best = { score, a, b, L, hw: road.width / 2 };
    }
  });
  if (!best) continue;
  const ux = (best.b[0] - best.a[0]) / best.L, uz = (best.b[1] - best.a[1]) / best.L;
  const off = best.hw - 1.3;
  const x = (best.a[0] + best.b[0]) / 2 + uz * off, z = (best.a[1] + best.b[1]) / 2 - ux * off;
  autoStands.push(dm(x), dm(z), Math.round((Math.atan2(ux, uz) * 180) / Math.PI),
    ['busstand', 'station', 'fort'].includes(id) ? 6 : 4);
}

// Level crossings: only where OSM marks one (railway=level_crossing), on the road through it.
const crossings = [];
for (const el of detailEls) {
  if (el.type !== 'node' || el.tags?.railway !== 'level_crossing') continue;
  const [x, z] = P([el.lat, el.lon]);
  if (!inPA(x, z)) continue;
  let best = null;
  roads.forEach((r, ri) => {
    if (r.bridge || r.lift || (lifts[ri] && lifts[ri].some((v) => v < -0.05))) return;
    for (let k = 1; k < r.pts.length; k++) {
      const a = r.pts[k - 1], b = r.pts[k];
      const d = segDist(x, z, a[0], a[1], b[0], b[1]);
      if (d < 15 && (!best || d < best.d)) best = { d, a, b, hw: r.width / 2 };
    }
  });
  if (!best) continue;
  const L = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]) || 1;
  crossings.push({ x: r1(x), z: r1(z), a: Math.round(Math.atan2(best.b[0] - best.a[0], best.b[1] - best.a[1]) * 1000) / 1000, hw: best.hw });
  void L;
}

// Speed breakers (task R.3): on the smaller roads next to schools, colleges, hospitals and
// clinics (OSM amenities), and on some colony roads. Across the road: [x, z, headingDeg, halfWidth] in decimetres.
const bumps = [];
const bumpAt = [];
const BUMP_ROADS = /^(secondary|tertiary|residential|unclassified|living_street)$/;
const addBump = (x, z) => {
  let best = null;
  for (const s of segGrid.query(x - 60, z - 60, x + 60, z + 60)) {
    const road = roads[s.road];
    if (!road || !BUMP_ROADS.test(road.kind) || road.bridge || road.lift) continue;
    const d = segDist(x, z, s.a[0], s.a[1], s.b[0], s.b[1]);
    if (d < 60 && (!best || d < best.d)) best = { d, s };
  }
  if (!best) return;
  const { a, b, hw } = best.s;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0.15, Math.min(0.85, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
  const px = a[0] + dx * t, pz = a[1] + dz * t;
  if (nearJunction(px, pz, 15) || bumpAt.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 60)) return;
  bumpAt.push([px, pz]);
  bumps.push(dm(px), dm(pz), Math.round((Math.atan2(dx, dz) * 180) / Math.PI), dm(hw));
};
for (const el of [...detailEls, ...main].filter((e) => /^(school|college|hospital|clinic|kindergarten)$/.test(e.tags?.amenity || ''))) {
  const c = centreOf(el);
  if (c && inPA(c[0], c[1])) addBump(c[0], c[1]);
}
roads.forEach((road, ri) => {
  if (road.kind !== 'residential' || road.bridge || road.lift || road.id === -1) return;
  const rng = makeRng(hash32('bump', roadNumber[ri]));
  if (rng() > 0.06) return;
  const m = road.pts[Math.floor(road.pts.length / 2)];
  addBump(m[0], m[1]);
});

const boundaryWays = detailEls.flatMap((el) => {
  const kind = el.tags?.barrier;
  if (el.type !== 'way' || !['wall', 'fence'].includes(kind) || !el.geometry?.length) return [];
  const pts = el.geometry.map(({ lat, lon }) => P([lat, lon]).map(r1));
  if (pts.length < 2 || !pts.every(([x, z]) => inPA(x, z))) return [];
  const height = metres(el.tags.height);
  return [{ id: el.id, pts, kind, h: height >= 0.6 && height <= 5 ? height : kind === 'wall' ? 1.9 : 1.65 }];
});
for (const wall of corrections.campusWalls) {
  const pts = wall.pts.map(p => P(p).map(r1));
  if (!pts.every(p => inPA(...p))) throw new Error(`Campus wall ${wall.id} is outside the play area`);
  boundaryWays.push({ id: wall.id, pts, kind: wall.kind, h: wall.height });
}
const gateNodes = new Map();
for (const el of detailEls) {
  if (el.type !== 'node' || !/^(gate|lift_gate|sliding_gate|entrance)$/.test(el.tags?.barrier ?? '')) continue;
  const at = P([el.lat, el.lon]).map(r1);
  if (inPA(...at)) gateNodes.set(el.id, { at, w: metres(el.tags.width) || (el.tags.barrier === 'entrance' ? 2 : 4) });
}
for (const gate of corrections.boundaryGates) {
  const at = P(gate.at).map(r1);
  if (inPA(...at) && !gateNodes.has(gate.id)) gateNodes.set(gate.id, { at, w: gate.width });
}
const boundaryGates = [...gateNodes.values()];
const props = { poles: poleRuns, trees, hoardings, worship, autoStands, crossings, platforms, bumps, boundaryWays, boundaryGates, canopies };
for (const q of clearZones) applied.push(`props cleared around ${q.c.at} (${q.r} m)${q.c.note ? ': ' + q.c.note : ''}`);

// Hand corrections to buildings (K.4).
for (const rb of corrections.removeBuildings) {
  const [x, z] = P(rb.at);
  const r = rb.radius || 0;
  const before = buildings.length;
  const keep = buildings.filter((b) => {
    if (r > 0) {
      const c = ringCentroid(b.pts);
      return Math.hypot(c[0] - x, c[1] - z) > r;
    }
    return !pointInRing(x, z, b.pts);
  });
  if (keep.length === before) throw new Error(`corrections.json removeBuildings: no building at ${rb.at}${r ? ' within ' + r + ' m' : ''}`);
  buildings.length = 0;
  buildings.push(...keep);
  applied.push(`removed ${before - keep.length} building(s) at ${rb.at}${rb.note ? ': ' + rb.note : ''}`);
}
for (const ab of corrections.addBuildings) {
  let ring = ab.pts.map(P);
  if (ringArea(ring) < 0) ring = ring.reverse();
  const c = ringCentroid(ring);
  const st = { dropped: 0, shrunk: 0, broken: 0 };
  const fr = fitBuilding(ring, c, st);
  if (!fr) throw new Error(`corrections.json addBuildings: the building at ${ab.pts[0]} blocks a road or is broken`);
  if (ab.style !== undefined && !(ab.style in STYLE)) throw new Error(`corrections.json addBuildings: unknown style "${ab.style}"`);
  buildings.push({ pts: fr, h: r1(ab.floors * FLOOR_H), style: STYLE[ab.style ?? 'plain'], seed: 0, real: true });
  applied.push(`added a ${ab.floors}-floor ${ab.style ?? 'plain'} building at ${ab.pts[0]}${st.shrunk ? ' (shrunk off a road)' : ''}${ab.note ? ': ' + ab.note : ''}`);
}

/* ================= ASSEMBLE + VALIDATE ================= */
// The map ends where the city data ends (Bunny, 2026-12-28: the empty strip in the east is gone).
const bounds = { ...PA };
/* ================= TERRAIN (task K.5) ================= */
// Ground heights from the Copernicus DEM (roofs and trees taken off), on a 20 m grid over the
// whole map plus a margin, in metres relative to Raj Vihar (the spawn). Under rivers, canals and
// lakes the ground is lowered to the lowest point within 60 m, so water lies flat on it.
// Written as public/map/terrain.bin: Int16 decimetres, row by row (z), little-endian.
const TER_CELL = 20;
const TER_MARGIN = 300;
const tgrid = eeGrids.terrain;
function elevAt(x, z) {
  const [fi, fj] = gridPx(tgrid, x, z);
  const u = Math.min(tgrid.width - 1.001, Math.max(0, fi - 0.5));
  const v = Math.min(tgrid.height - 1.001, Math.max(0, fj - 0.5));
  const i = Math.floor(u), j = Math.floor(v);
  const fx = u - i, fy = v - j;
  const c = (a, b) => tgrid.data[b * tgrid.width + a];
  const raw = c(i, j) * (1 - fx) * (1 - fy) + c(i + 1, j) * fx * (1 - fy) + c(i, j + 1) * (1 - fx) * fy + c(i + 1, j + 1) * fx * fy;
  return raw / 10 + tgrid.base;
}
// Keep the elevation datum fixed when edits change the nearest drivable spawn node.
const terrainRef = r1(elevAt(spawnLm.x, spawnLm.z));
const terX0 = Math.floor((bounds.minX - TER_MARGIN) / TER_CELL) * TER_CELL;
const terZ0 = Math.floor((bounds.minZ - TER_MARGIN) / TER_CELL) * TER_CELL;
const terW = Math.ceil((bounds.maxX + TER_MARGIN - terX0) / TER_CELL) + 1;
const terH = Math.ceil((bounds.maxZ + TER_MARGIN - terZ0) / TER_CELL) + 1;
const terRaw = new Float32Array(terW * terH);
for (let j = 0; j < terH; j++) for (let i = 0; i < terW; i++) terRaw[j * terW + i] = elevAt(terX0 + i * TER_CELL, terZ0 + j * TER_CELL) - terrainRef;
const terOut = Float32Array.from(terRaw);
let terFlat = 0;
{
  const R = 3; // vertices (60 m)
  for (let j = 0; j < terH; j++) {
    for (let i = 0; i < terW; i++) {
      const x = terX0 + i * TER_CELL, z = terZ0 + j * TER_CELL;
      if (!inPA(x, z)) continue;
      const k = cellAt(x, z);
      if (k < 0 || !waterOcc[k]) continue;
      let lo = Infinity;
      for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
        const ii = i + di, jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < terW && jj < terH) lo = Math.min(lo, terRaw[jj * terW + ii]);
      }
      terOut[j * terW + i] = lo;
      terFlat++;
    }
  }
}
// Underpasses: dig each tunnel road and its ramps into the ground (full depth across the road,
// easing out over 12 m beyond its edge).
let terDug = 0;
roads.forEach((r, ri) => {
  const L = lifts[ri];
  if (!L || !L.some((v) => v < -0.05)) return;
  const hw = r.width / 2;
  const reach = hw + 13;
  for (let k = 1; k < r.pts.length; k++) {
    const a = r.pts[k - 1], b = r.pts[k];
    const la = Math.min(0, L[k - 1]), lb = Math.min(0, L[k]);
    if (la === 0 && lb === 0) continue;
    const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - reach - terX0) / TER_CELL));
    const i1 = Math.min(terW - 1, Math.ceil((Math.max(a[0], b[0]) + reach - terX0) / TER_CELL));
    const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - reach - terZ0) / TER_CELL));
    const j1 = Math.min(terH - 1, Math.ceil((Math.max(a[1], b[1]) + reach - terZ0) / TER_CELL));
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const x = terX0 + i * TER_CELL, z = terZ0 + j * TER_CELL;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
        if (d > reach) continue;
        const w = d <= hw + 1 ? 1 : Math.max(0, 1 - (d - hw - 1) / 12);
        const v = terRaw[j * terW + i] + (la + (lb - la) * t) * w;
        if (v < terOut[j * terW + i]) {
          terOut[j * terW + i] = v;
          terDug++;
        }
      }
    }
  }
});
// The railway keeps the undug ground under it (it crosses underpasses on its bridges): heights
// every 20 m from the DEM, so tracks never sag into a cutting.
for (const run of rail) {
  const dense = [];
  for (let i = 0; i < run.pts.length; i++) {
    if (i) {
      const a = run.pts[i - 1], b = run.pts[i];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20));
      for (let k = 1; k < n; k++) dense.push([r1(a[0] + ((b[0] - a[0]) * k) / n), r1(a[1] + ((b[1] - a[1]) * k) / n)]);
    }
    dense.push(run.pts[i]);
  }
  run.pts = dense;
  run.y = dense.map(([x, z]) => r1(elevAt(x, z) - terrainRef));
}

const terBin = Buffer.alloc(terW * terH * 2);
let terMin = Infinity, terMax = -Infinity;
for (let k = 0; k < terW * terH; k++) {
  const v = Math.max(-32767, Math.min(32767, Math.round(terOut[k] * 10)));
  terBin.writeInt16LE(v, k * 2);
  terMin = Math.min(terMin, v / 10);
  terMax = Math.max(terMax, v / 10);
}
const terrain = { file: 'terrain.bin', x0: terX0, z0: terZ0, cell: TER_CELL, w: terW, h: terH, ref: terrainRef };

const busStops = [];
for (const el of detailEls) {
  const t = el.tags || {};
  if (t.highway !== 'bus_stop' && !(t.public_transport === 'platform' && t.bus === 'yes')) continue;
  const c = centreOf(el);
  if (!c || !inPA(c[0], c[1])) continue;
  let nearest;
  for (const s of segGrid.query(c[0] - 30, c[1] - 30, c[0] + 30, c[1] + 30)) {
    if (roads[s.road].bridge || roads[s.road].lift || roadTunnel[s.road]) continue;
    const d = segDist(c[0], c[1], ...s.a, ...s.b);
    const score = d + (roads[s.road].kind === 'service' ? 6 : 0);
    if (!nearest || score < nearest.score) nearest = { d, s, score };
  }
  let sign;
  if (nearest && nearest.d < 30) {
    const { a, b, hw } = nearest.s;
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const offset = (c[0] - a[0]) * (-dz / length) + (c[1] - a[1]) * (dx / length);
    // Stop-position nodes can sit on the carriageway. Only build street furniture when the side is known.
    if (Math.abs(offset) > 1) {
      const nx = (-dz / length) * Math.sign(offset), nz = (dx / length) * Math.sign(offset);
      for (const shelter of t.shelter === 'yes' ? [true, false] : [false]) {
        const shift = Math.max(0, hw + (shelter ? 2.4 : 0.5) - Math.abs(offset));
        for (const along of [0, -2.5, 2.5, -5, 5, -8, 8]) {
          const x = r1(c[0] + nx * shift + (dx / length) * along);
          const z = r1(c[1] + nz * shift + (dz / length) * along);
          if (!spotFree(x, z, shelter ? 2.25 : 0.25, 0)) continue;
          sign = { x, z, a: Math.round(Math.atan2(-nx, -nz) * 1000) / 1000, ...(shelter ? { shelter } : {}) };
          break;
        }
        if (sign) break;
      }
    }
  }
  const stopName = t['name:en'] || t.name || 'Bus stop';
  const stopLabel = ['Chowrasta', 'Bus stop'].includes(stopName)
    ? { name: stopName, ...(t['name:te'] ? { nameTe: t['name:te'] } : {}) }
    : parody(stopName);
  busStops.push({ x: r1(c[0]), z: r1(c[1]), ...stopLabel,
    ...(nearest?.d < 30 ? { road: nearest.s.road } : {}), ...(sign ? { sign } : {}) });
}

const placeTypes = new Map([
  [265429342, 'park'], [617812623, 'park'], [740780066, 'park'], [662317086, 'park'], [220215063, 'park'],
  [613344112, 'sport'], [265157415, 'sport'],
  [659498636, 'civic'], [10269519, 'civic'], [265416208, 'civic'], [620921173, 'civic'], [627425796, 'civic'], [620925939, 'civic'],
  [742784121, 'heritage'], [10840265044, 'transit'],
]);
const cityPlaces = [];
const publicPlaces = new Set(['Kurnool City Outdoor Stadium', 'Vinayaka Ghat Park', 'Abdul Wahab Gumbaj']);
for (const el of new Map([...main, ...wide, ...detailEls].filter((e) => placeTypes.has(e.id)).map((e) => [uid(e), e])).values()) {
  const c = centreOf(el);
  const name = el.id === 10840265044 ? 'APSRTC Raj Vihar Bus Station' : el.tags?.['name:en'] || el.tags?.name;
  if (!name || !c || !inPA(c[0], c[1])) continue;
  const label = publicPlaces.has(name) ? { name, ...(el.tags['name:te'] ? { nameTe: el.tags['name:te'] } : {}) } : parody(name);
  cityPlaces.push({ ...label, x: r1(c[0]), z: r1(c[1]), kind: placeTypes.get(el.id) });
}
// Mappls CB84SC and the district court's public entrance photography.
const [courtX, courtZ] = project(15.836629, 78.047956);
if (!buildings.some((b) => pointInRing(courtX, courtZ, b.pts))) throw new Error('Kurnool District Court pin no longer matches a footprint');
cityPlaces.push({ ...parody('Kurnool District Court'), kind: 'civic', x: r1(courtX), z: r1(courtZ) });

// FC.1: keep an explicit list of public stations. See MAP-SPEC for the source pins.
const police = [];
const ruralStation = [...detailEls, ...main].find((e) => e.type === 'way' && e.id === 618736886);
if (!ruralStation) throw new Error('Missing mapped Kurnool Rural police station');
const townPolice = 'II Town Police Station';
const publicStations = [
  ['I Town Police Station', project(15.8251379, 78.0517583)],
  [townPolice, project(15.834187, 78.0451325)],
  ['III Town Police Station', project(15.8186, 78.0413)],
  ['IV Town Police Station', project(15.8248698, 78.0200354)],
  ['Kurnool Taluk Police Station', project(15.8354, 78.0466)],
  ['Kurnool Rural Police Station', centreOf(ruralStation)],
  ['Kurnool Traffic Police Station', project(15.8346576, 78.0450366)],
  ['Disha Women Police Station', project(15.8353466, 78.0468153)],
];
for (const [name, c] of publicStations) {
  if (!c || !inPA(c[0], c[1])) throw new Error(name + ' is outside the playable map');
  let best = null;
  for (const sg of segGrid.query(c[0] - 120, c[1] - 120, c[0] + 120, c[1] + 120)) {
    const d = segDist(c[0], c[1], sg.a[0], sg.a[1], sg.b[0], sg.b[1]);
    if (!best || d < best.d) best = { d, sg };
  }
  if (!best || best.d > 120) throw new Error('No roadside approach for ' + name);
  const { a, b, hw } = best.sg;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dz) / L2));
  const px = a[0] + dx * t, pz = a[1] + dz * t;
  // From the road centre towards the station, just past the road edge.
  const ox = c[0] - px, oz = c[1] - pz;
  const ol = Math.hypot(ox, oz) || 1;
  const k = Math.min(hw + 1.5, ol);
  const station = { ...parody(name), x: r1(px + (ox / ol) * k), z: r1(pz + (oz / ol) * k), a: Math.round(Math.atan2(-ox, -oz) * 1000) / 1000 };
  if (name === townPolice) {
    const building = buildings.find((b) => pointInRing(c[0], c[1], b.pts));
    if (!building) throw new Error('II Town Police Station pin no longer matches a building footprint');
    building.kind = 'police';
    building.style = STYLE.campus;
    delete building.gate;
  }
  police.push(station);
}
police.sort((p, q) => p.x - q.x || p.z - q.z);

// Hospitals (task M.7): OSM amenity=hospital. Players whose health runs out get up at the
// nearest one: a spot at the edge of the road in front of it, facing away from the building,
// worked out the same way as the police stations.
const hospitals = [];
const seenHosp = [];
for (const el of [...detailEls, ...main].filter((e) => e.tags?.amenity === 'hospital')) {
  const c = centreOf(el);
  if (!c || !inPA(c[0], c[1])) continue;
  if (seenHosp.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 60)) continue;
  seenHosp.push(c);
  let best = null;
  for (const sg of segGrid.query(c[0] - 120, c[1] - 120, c[0] + 120, c[1] + 120)) {
    const d = segDist(c[0], c[1], sg.a[0], sg.a[1], sg.b[0], sg.b[1]);
    if (!best || d < best.d) best = { d, sg };
  }
  if (!best || best.d > 120) continue;
  const { a, b, hw } = best.sg;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dz) / L2));
  const px = a[0] + dx * t, pz = a[1] + dz * t;
  const ox = c[0] - px, oz = c[1] - pz;
  const ol = Math.hypot(ox, oz) || 1;
  const k = Math.min(hw + 1.5, ol);
  const sourceName = (el.tags.name || 'Hospital').slice(0, 60);
  const label = parodies.get(`${sourceName} (OSM ${el.type} ${el.id})`) ?? parody(sourceName);
  hospitals.push({ ...label, x: r1(px + (ox / ol) * k), z: r1(pz + (oz / ol) * k), a: Math.round(Math.atan2(-ox, -oz) * 1000) / 1000 });
}
// Only ten stay in the game (Bunny, 2027-01-01), spread over the city, each with its own hospital
// building (src/map/hospitalPlans.ts). The others keep their buildings, without a board or an icon.
const HOSPITALS_KEPT = [
  'Kurnool Government Hospital', 'Kurnool Police Hospital', 'Tolakari Veedhi Hospital', 'Chukkala Veedhi Hospital',
  'Kurnool Urban Health Centre 2', 'Velugu Chavadi Eye Hospital', 'Tolakari Thodu Multispecialty Hospital',
  'Malle Veedhi Hospital', 'Merupu Chavadi Hospital', 'Vennela Veedhi Orthopaedic Hospital',
];
for (const name of HOSPITALS_KEPT) {
  const n = hospitals.filter((h) => h.name === name).length;
  if (n !== 1) throw new Error(`Hospital "${name}": expected one on the map, found ${n}`);
}
hospitals.splice(0, hospitals.length, ...hospitals.filter((h) => HOSPITALS_KEPT.includes(h.name)));
hospitals.sort((p, q) => p.x - q.x || p.z - q.z);

// Prefer a clear verge near each location. The discs enclose the full models including
// the bullocks and keep their scenery clear of moving traffic, existing props and buildings.
const parkedScenery = [];
for (const [kind, id, radius] of [
  ['bicycle', 'station', 1.2],
  ['bicycle', 'busstand', 1.2],
  ['bullockCart', 'fort', 2.8],
  ['bullockCart', 'akestate', 2.8],
  ['suv', 'ccamp', 2.5],
  ['suv', 'rajvihar', 2.5],
]) {
  const { x: lx, z: lz } = lmById[id];
  const range = 250;
  let best = null;
  for (const { a, b, hw, road: roadIndex } of segGrid.query(lx - range, lz - range, lx + range, lz + range)) {
    const road = roads[roadIndex];
    if (road.bridge || road.lift || roadTunnel[roadIndex] || road.traffic === 'none') continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 9) continue;
    const ux = (b[0] - a[0]) / length, uz = (b[1] - a[1]) / length;
    for (let t = 4; t <= length - 4; t += 5) {
      for (const side of [-1, 1]) {
        const off = (hw + radius + 1.4) * side;
        const x = r1(a[0] + ux * t + uz * off), z = r1(a[1] + uz * t - ux * off);
        const dist = Math.hypot(lx - x, lz - z);
        if (dist > range || (best && dist >= best.dist) || nearJunction(x, z, 10)) continue;
        if (parkedScenery.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue;
        if (police.some((p) => Math.hypot(p.x - x, p.z - z) < radius + 3)) continue;
        if (!spotFree(x, z, radius, 1)) continue;
        const heading = side === 1 ? Math.atan2(ux, uz) : Math.atan2(-ux, -uz);
        best = { x, z, a: Math.round(heading * 1000) / 1000, dist };
      }
    }
  }
  if (!best) throw new Error('No clear verge for ' + kind + ' near ' + id);
  parkedScenery.push({ kind, x: best.x, z: best.z, a: best.a });
}

// FC.4: pick usable verges from the mapped road network, after buildings and props.
function roadsideSpot(anchor, radius, reserve) {
  let best;
  let distance = radius;
  for (const road of roads) {
    if (road.bridge || road.lift || !/^(primary|secondary|tertiary|residential|unclassified|service)$/.test(road.kind)) continue;
    if (reserve.mainRoad && road.traffic !== 'main') continue;
    walkRoad(road.pts, 3, 2, (x, z, ux, uz) => {
      if (Math.hypot(x - anchor[0], z - anchor[1]) > radius + 15) return;
      for (const side of [-1, 1]) for (const extra of [0, 2, 4]) {
        const off = side * (road.width / 2 + reserve.radius + 0.8 + extra);
        const px = r1(x - uz * off), pz = r1(z + ux * off);
        const d = Math.hypot(px - anchor[0], pz - anchor[1]);
        if (d >= distance || nearJunction(px, pz, reserve.junction)) continue;
        if (!reserve.along.every(s => spotFree(px + ux * s, pz + uz * s, reserve.radius, 0.15))) continue;
        best = { x: px, z: pz, heading: Math.atan2(ux, uz) };
        distance = d;
      }
    });
  }
  if (!best) throw new Error(`No clear verge near ${anchor.join(', ')}`);
  return best;
}

const yard = detailEls.find(el => el.type === 'way' && el.id === 265077165 && el.tags?.amenity === 'marketplace');
if (!yard) throw new Error('Missing OSM Market Yard polygon');
const market = {
  ...roadsideSpot(ringCentroid(closedRings(yard)[0]), 200, { radius: 1.8, along: [-5, -2.5, 0, 2.5, 5], junction: 15 }),
  name: 'Paddy Courtyard Market', nameTe: 'వడ్ల మండువ సంత',
};
const bellary = roads.find(r => r.id === 220215064);
const cowStretch = [];
walkRoad(bellary.pts, 25, 100, (x, z) => {
  if (cowStretch.length < 25) cowStretch.push([r1(x), r1(z)]);
});
const ramps = [[-1750, -4950], [1300, -1820], [1500, -990], [3500, -1610], [1790, 1250], [-1050, 4650], [-1850, 6150], [3100, 4100]]
  .map(at => ({
    ...roadsideSpot(at, 440, { radius: 2.25, along: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18], junction: 18 }),
    length: 8, height: 1.1,
  }));

// FC.3: fictional vendors near real foot-traffic destinations.
const stallNames = {
  tea: { name: 'Chukka Irani Chai', nameTe: 'చుక్క ఇరానీ చాయ్' },
  tiffin: { name: 'Gavva Tiffins', nameTe: 'గవ్వ టిఫిన్లు' },
  meals: { name: 'Muvva Meals', nameTe: 'మువ్వ భోజనం' },
};
const foodStalls = [
  [lmById.busstand, 'tiffin'], [lmById.station, 'tea'], [lmById.fort, 'meals'],
  [lmById.rajvihar, 'tiffin'], [lmById.ccamp, 'meals'],
  [{ x: -300, z: -1680 }, 'tea'], [{ x: 2165, z: -1008 }, 'tea'],
  [{ x: 2656, z: 479 }, 'tea'],
].map(([anchor, kind], index) => {
  const spot = roadsideSpot([anchor.x, anchor.z], 230, { radius: 2.2, along: [0], junction: 9, mainRoad: index >= 5 });
  markProp(spot.x, spot.z);
  return { ...spot, kind, ...stallNames[kind] };
});

// N.2: the villas, an invented colony on empty land where the Handri meets the Tungabhadra
// (Bunny, 2026-12-28). Only the middle of the gate; src/map/villas.ts has the plan.
const villas = { x: 4146, z: -1385 };

// A.7: the Old City boss's palace, an invented place on open land by the river road (Bunny chose
// the spot, 2026-12-30). Its middle and the way its gate faces; src/map/palace.ts has the plan.
const palace = { x: 3654, z: -2996, heading: 1.5708 };
// No roadside tree inside its walls (52 x 44 m) or on the ramp up to its gate.
for (let i = trees.length - 2; i >= 0; i -= 2) {
  const dx = trees[i] / 10 - palace.x, dz = trees[i + 1] / 10 - palace.z;
  if ((Math.abs(dz) < 28 && Math.abs(dx) < 24) || (Math.abs(dz) < 6 && dx > 0 && dx < 40)) trees.splice(i, 2);
}

const map = {
  version: 2,
  center: { lat: CENTER.lat, lon: CENTER.lon },
  bounds,
  playArea: PA,
  roads,
  graph: { nodes, edges },
  buildings,
  water,
  parks,
  pedestrianWays,
  stationFootbridge,
  busStops,
  cityPlaces,
  rail,
  waterways,
  landmarks,
  props,
  market,
  cowStretch,
  ramps,
  foodStalls,
  villas,
  palace,
  parkedScenery,
  terrain,
  police,
  hospitals,
  spawn,
  meta: { osmBase: raw.osmBase, overtureRelease: overture.release, credit: '© OpenStreetMap contributors, Overture Maps Foundation, Google Open Buildings, Dynamic World, Copernicus DEM' },
};

function validate(m) {
  const errs = [];
  const err = (s) => errs.length < 40 && errs.push(s);
  const B = m.bounds;
  const pt = (p, what) => {
    if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) err(`${what}: not a finite point`);
    else if (p[0] < B.minX - 0.05 || p[0] > B.maxX + 0.05 || p[1] < B.minZ - 0.05 || p[1] > B.maxZ + 0.05) err(`${what}: outside bounds (${p})`);
  };
  const poly = (pts, what, checkCross = true) => {
    if (!Array.isArray(pts) || pts.length < 3) return err(`${what}: fewer than 3 points`);
    pts.forEach((p, i) => pt(p, `${what} point ${i}`));
    if (checkCross && selfIntersects(pts)) err(`${what}: self-crossing`);
  };
  if (m.version !== 2) err('version is not 2');
  for (const k of ['minX', 'minZ', 'maxX', 'maxZ']) if (!Number.isFinite(B[k])) err(`bounds.${k} not finite`);
  m.roads.forEach((r, i) => {
    if (!Number.isFinite(r.width) || r.width <= 0) err(`road ${i}: bad width`);
    if (r.pts.length < 2) err(`road ${i}: fewer than 2 points`);
    r.pts.forEach((p, k) => pt(p, `road ${i} point ${k}`));
  });
  m.graph.nodes.forEach((p, i) => pt(p, `graph node ${i}`));
  m.graph.edges.forEach((e, i) => {
    if (!(e.a >= 0 && e.a < m.graph.nodes.length && e.b >= 0 && e.b < m.graph.nodes.length)) err(`edge ${i}: bad node index`);
    const road = m.roads[e.road];
    if (!road) return err(`edge ${i}: bad road index`);
    if (!(e.i0 >= 0 && e.i0 < e.i1 && e.i1 < road.pts.length)) err(`edge ${i}: bad point range`);
    if (!Number.isFinite(e.len) || e.len < 0) err(`edge ${i}: bad length`);
  });
  m.buildings.forEach((b, i) => {
    poly(b.pts, `building ${i}`);
    (b.holes ?? []).forEach((h, k) => poly(h, `building ${i} courtyard ${k}`));
    if (!Number.isFinite(b.h) || b.h <= 0) err(`building ${i}: bad height`);
  });
  m.water.forEach((w, i) => {
    poly(w.pts, `water ${i}`);
    (w.holes || []).forEach((h, k) => poly(h, `water ${i} hole ${k}`));
  });
  m.parks.forEach((p, i) => poly(p.pts, `park ${i}`));
  m.pedestrianWays.forEach((p, i) => p.pts.forEach((p, k) => pt(p, `pedestrian way ${i} point ${k}`)));
  m.stationFootbridge.forEach((p, i) => pt(p, `station footbridge ${i}`));
  for (const stop of m.busStops) {
    pt([stop.x, stop.z], stop.name);
    if (stop.road !== undefined && !m.roads[stop.road]) err(`${stop.name}: invalid road`);
    if (stop.sign) pt([stop.sign.x, stop.sign.z], `${stop.name} sign`);
  }
  for (const place of m.cityPlaces) pt([place.x, place.z], place.name);
  m.rail.forEach((r, i) => r.pts.forEach((p, k) => pt(p, `rail ${i} point ${k}`)));
  m.waterways.forEach((w, i) => {
    if (!(w.w > 0) || w.pts.length < 2) err(`waterway ${i}: bad width or too short`);
    w.pts.forEach((p, k) => pt(p, `waterway ${i} point ${k}`));
  });
  m.landmarks.forEach((l) => {
    pt([l.x, l.z], `landmark ${l.id}`);
    if (!l.nameEn || !l.nameTe) err(`landmark ${l.id}: missing name`);
    if (l.pts) poly(l.pts, `landmark ${l.id} outline`);
  });
  const flatPts = (arr, stride, what) => {
    if (!Array.isArray(arr) || arr.length % stride) return err(`${what}: bad flat array`);
    for (let i = 0; i < arr.length; i += stride) pt([arr[i] / 10, arr[i + 1] / 10], `${what} ${i / stride}`);
  };
  if (!m.props) err('props missing');
  else {
    m.props.poles.forEach((run, i) => {
      const abs = run.slice();
      for (let k = 2; k < abs.length; k++) abs[k] += abs[k - 2];
      flatPts(abs, 2, `pole run ${i}`);
    });
    flatPts(m.props.trees, 2, 'tree');
    flatPts(m.props.hoardings, 3, 'hoarding');
    flatPts(m.props.autoStands, 4, 'auto stand');
    flatPts(m.props.bumps, 4, 'speed breaker');
    m.props.worship.forEach((w, i) => {
      pt([w.x, w.z], `worship ${i}`);
      if (!(w.w > 0 && w.d > 0 && Number.isFinite(w.a) && 'hmc'.includes(w.r))) err(`worship ${i}: bad shape`);
    });
  }
  pt([m.spawn.x, m.spawn.z], 'spawn');
  if (!Number.isFinite(m.spawn.heading)) err('spawn heading not finite');
  if (errs.length) throw new Error(`Map validation failed:\n  ${errs.join('\n  ')}`);
}
const pilotSettings = JSON.parse(await readFile(new URL('./busstand-pilot.json', import.meta.url), 'utf8'));
developPilotRoads(map, pilotSettings);
developBusStandHub(map, STYLE);
validate(map);
const corners = streetCorners({ roads: map.roads, nodes, edges });

// Building outlines go into the file as whole-decimetre deltas (src/map/loadMap.ts unpacks them).
function packBuildingRing(ring) {
  const p = [];
  let px = 0, pz = 0;
  for (const [x, z] of ring) {
    const X = Math.round(x * 10), Z = Math.round(z * 10);
    p.push(X - px, Z - pz);
    px = X;
    pz = Z;
  }
  return p;
}
function packBuilding(b) {
  const o = { p: packBuildingRing(b.pts), h: b.h };
  if (b.holes?.length) o.holes = b.holes.map(packBuildingRing);
  if (b.kind) o.k = b.kind;
  if (b.style) o.s = b.style;
  if (b.gate !== undefined) o.w = b.gate;
  if (b.hub) o.hub = b.hub;
  return o;
}
// Graph edges go into the file as one flat list [a, b, road, len in decimetres, i0, i1, ...]
// (src/map/loadMap.ts unpacks them).
const packedEdges = edges.flatMap((e) => [e.a, e.b, e.road, Math.round(e.len * 10), e.i0, e.i1]);
// Street corners go in as centimetre deltas, like the building outlines.
const packLine = (line) => line.flatMap((p, i) => [0, 1].map((k) => Math.round(p[k] * 100) - (i ? Math.round(line[i - 1][k] * 100) : 0)));
map.corners = { spots: corners.spots.flat(), kerbs: corners.kerbs.map(packLine), fills: corners.fills.map(packLine), islands: corners.islands.map(packLine) };
const json = JSON.stringify({ ...map, graph: { nodes, edges: packedEdges }, buildings: buildings.map(packBuilding) });
await mkdir(dirname(MAP_OUT_PATH), { recursive: true });
await writeFile(MAP_OUT_PATH, json);
await writeFile(TERRAIN_OUT_PATH, terBin);
await writeFile(signNamesPath, JSON.stringify(signNames(parodies), null, 2) + '\n');
const terSha = createHash('sha256').update(terBin).digest('hex').slice(0, 16);
const gzBytes = gzipSync(json, { level: 9 }).length;
const sha = createHash('sha256').update(json).digest('hex').slice(0, 16);

/* ================= REPORT ================= */
console.log('\n================ Kurnool map build ================');
console.log(`Wrote public/map/kurnool.json: ${(json.length / 1e6).toFixed(2)} MB (gzip ${(gzBytes / 1e6).toFixed(2)} MB), sha256 ${sha}`);
console.log(`Street corners: ${corners.spots.length} junctions, ${corners.kerbs.length} kerb lines, ${corners.fills.length} rounded corners, ${corners.islands.length} circle gardens`);
console.log(`Speed breakers (R.3): ${bumps.length / 4}`);
console.log(`Transport grounds: ${clearedTransportBuildings} conflicting building footprints removed`);
console.log(`Public police stations (FC.1): ${police.length} (${police.map((p) => p.name).join(', ')})`);
console.log(`Hospitals (M.7): ${hospitals.length} (${hospitals.map((p) => p.name).join(', ')})`);
console.log(`Roads: ${roads.length} from OSM, graph ${nodes.length} nodes / ${edges.length} edges`);
console.log(
  `Buildings: ${bStats.kept} from OSM (${bStats.shrunk} shrunk off roads). ` +
    `Dropped: ${bStats.dropped} on roads, ${bStats.tiny} tiny, ${bStats.broken} broken, ${bStats.outside} outside`,
);
console.log(
  `Overture (${overture.release}): ${oStats.kept} added (${oStats.shrunk} shrunk off roads; real height ${oStats.realHeight}, real floors ${oStats.realFloors}) of ${oStats.total}. ` +
    `Skipped: ${oStats.onOsm} already in OSM, ${oStats.dropped} on roads, ${oStats.tiny} tiny, ${oStats.broken} broken, ${oStats.outside} outside`,
);
console.log(`  Overture added by source: ${Object.entries(oBySource).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log(`Bunny's marks: ${marksUsed.size} roads. Divided roads: highway ${layout.highwayKm.toFixed(1)} km, main ${layout.mainKm.toFixed(1)} km, connecting ${layout.linkKm.toFixed(1)} km; ${layout.moved} points moved, at most ${layout.most.toFixed(1)} m; ${layout.service} service roads moved clear`);
console.log(`Buildings total: ${buildings.length} = OSM ${bStats.kept} + Overture ${oStats.kept} - ${inWater} in water - ${removeBuilding.size} replaced by temples, mosques, churches (corrections listed below)`);
console.log('Minor service way conflicts (OSM way followed by building IDs):', JSON.stringify(Object.fromEntries(minorCuts)));
if (conflictAudit) {
  const dir = new URL('./.cache/', import.meta.url);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('building-road-conflicts.json', dir), JSON.stringify(conflictAudit));
}
console.log(`Styles (K.2): ${Object.entries(styleCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}; ${walled} colony houses with compound walls`);
console.log(`  from ${zoneCount} land-use/amenity areas, ${shopCount} shops and businesses, ${places.length} named places (${places.filter((p) => p.kind === 'old').map((p) => p.name).join(', ')} = old city)`);
console.log(
  `Street details (K.3): ${poleCount} electric poles in ${poleRuns.length} wired runs, ${trees.length / 2} roadside trees, ${hoardings.length / 3} hoardings, ` +
    `${worship.length} places of worship (${['h', 'm', 'c'].map((r) => `${worship.filter((w) => w.r === r).length} ${{ h: 'temples', m: 'mosques', c: 'churches' }[r]}`).join(', ')}; ${removeBuilding.size} replace a building, ${worshipSkipped} skipped), ${autoStands.length / 4} auto stands`,
);
console.log(`Heights (K.5): ${hStats.satellite} from Google Open Buildings 2.5D, ${hStats.osmLevels} from OSM levels, ${hStats.notSeen} not seen by the satellite (style height). Floors 1/2/3/4/5/6+: ${hFloors.join('/')}`);
console.log(`Water widths (K.5, Dynamic World): ${eeWidths.map((e) => `${e.name} ${e.len} m: ${e.wet}/${e.stations} wet, ${e.width ?? '-'} m${e.offset != null ? ' (centre ' + e.offset + ' m off OSM)' : ''} [${e.used}]`).join('; ')}`);
console.log(`Terrain (K.5, Copernicus DEM): public/map/terrain.bin ${terW} x ${terH} at ${TER_CELL} m, ${(terBin.length / 1e6).toFixed(2)} MB, sha256 ${terSha}. Raj Vihar = ${terrainRef} m above sea level; ground from ${terMin} to ${terMax} m relative to it; ${terFlat} points under water lowered to the water level, ${terDug} dug for underpasses`);
console.log(`Station (K.5): ${stStats.osmPlatforms} OSM platforms (${stStats.underPlatform} satellite outlines on them became their shelters), ${stStats.roofs} platform roofs from satellite outlines beside the tracks, ${stStats.onTracks} buildings on the tracks dropped`);
console.log(`Grade separation (K.5): ${gStats.flyovers} flyover ways raised ${FLYOVER_H} m, ${gStats.underpasses} underpass ways dug ${UNDERPASS_D} m, ${gStats.ramps} ramp ways; ${crossings.length} level crossings (OSM)`);
console.log(`Corrections (K.4, scripts/osm/corrections.json): ${applied.length ? applied.join('; ') : 'none'}`);
console.log(
  `Rail (K.5): ${rail.length} runs, ${rail.filter((r) => r.bridge).length} bridges (${rail.filter((r) => r.overWater).length} over water, drawn high), ${rail.filter((r) => r.electric).length} electrified${railSkipped.length ? '; skipped ' + railSkipped.join(', ') : ''}. ` +
    `Waterways: ${waterways.length} canal/river lines (${waterways.filter((w) => w.part === 'aqueduct').length} aqueduct, ${waterways.filter((w) => w.part === 'culvert').length} culvert). ${inWater} buildings dropped for standing in water`,
);
console.log(`Parks: ${osmParks} from OSM. Water: ${wStats.polygons} OSM polygons + ${wStats.lineStrips} canal strips + ${wStats.satellite} satellite outlines (${wStats.satelliteHoles} islands; ${wStats.satelliteSkipped} not on any OSM river or lake, left out) + ${riverbed.length} river-bed strips (${wStats.broken} broken dropped). Rail: ${rail.length}`);
console.log(`City detail: ${pedestrianWays.length} mapped pedestrian ways, ${busStops.length} stops (${busStops.filter((s) => s.sign?.shelter).length} shelters), ${cityPlaces.length} destinations`);
console.log(`Landmarks: ${landmarks.map((l) => l.id).join(', ')}`);
if (missing.length) console.log(`MISSING landmarks (need a pin from Bunny in scripts/osm/corrections.json landmarkPins): ${missing.join(', ')}`);
console.log(`Spawn: x=${spawn.x} z=${spawn.z} heading=${spawn.heading} (${Math.round(sd)} m from Rajvihar)`);

/* ================= PREVIEW ================= */
const ROAD_CLASS = {
  trunk: 0, trunk_link: 0, primary: 0, primary_link: 0,
  secondary: 1, secondary_link: 1, tertiary: 2, tertiary_link: 2,
  residential: 3, unclassified: 3, road: 3, service: 4, living_street: 4,
};
const flat = (pts) => pts.flatMap((p) => [Math.round(p[0]), Math.round(p[1])]);
const preview = {
  box: [[PA.minX, PA.minZ], [PA.maxX, PA.maxZ]],
  wide: [[bounds.minX, bounds.minZ], [bounds.maxX, bounds.maxZ]],
  roads: roads.map((r) => [ROAD_CLASS[r.kind], ...flat(r.pts)]),
  buildings: buildings.map((b) => flat(b.pts)),
  filler: [],
  water: water.map((w) => flat(w.pts)),
  waterLines: [],
  rail: rail.map((r) => flat(r.pts)),
  parks: parks.map((p) => flat(p.pts)),
  bridges: roads.filter((r) => r.bridge).map((r) => flat(r.pts)),
  landmarks: [
    ...landmarks.map((l) => ({ id: l.id, en: l.nameEn, found: true, inside: true, x: l.x, z: l.z })),
    ...missing.map((id) => ({ id, en: names[id]?.en ?? id, found: false })),
  ],
  stats: {
    title: 'Kurnool map preview (built map)',
    osmBase: raw.osmBase,
    roads: roads.length,
    roadKm: Math.round(roads.reduce((s, r) => s + polyLen(r.pts), 0) / 1000),
    buildings: buildings.length,
    sizeKm: `${((PA.maxX - PA.minX) / 1000).toFixed(1)} x ${((PA.maxZ - PA.minZ) / 1000).toFixed(1)} km`,
  },
};
const template = await readFile(new URL('./preview-template.html', import.meta.url), 'utf8');
await writeFile(MAP_PREVIEW_PATH, template.replace('__DATA__', () => JSON.stringify(preview).replace(/</g, '\\u003c')));
console.log(`Preview: scripts/osm/map-preview.html`);
