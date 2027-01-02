// Shared settings for the OSM map pipeline (scripts/osm/*).
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

export const DIR = dirname(fileURLToPath(import.meta.url));
export const RAW_PATH = join(DIR, 'raw.json');
export const RAW_GZ_PATH = join(DIR, 'raw.json.gz');
export const PREVIEW_PATH = join(DIR, 'preview.html');
export const MAP_PREVIEW_PATH = join(DIR, 'map-preview.html');
export const MAP_OUT_PATH = join(DIR, '..', '..', 'public', 'map', 'kurnool.json');
export const TERRAIN_OUT_PATH = join(DIR, '..', '..', 'public', 'map', 'terrain.bin');

/**
 * The OSM snapshot: a local raw.json if it was fetched for the current BBOX, otherwise the
 * committed raw.json.gz. A raw.json left over from an older box is ignored with a warning
 * (it once made the build quietly produce an older map).
 */
export async function loadRaw() {
  const sameBox = (b) => b && ['south', 'west', 'north', 'east'].every((k) => b[k] === BBOX[k]);
  if (existsSync(RAW_PATH)) {
    const raw = JSON.parse(await readFile(RAW_PATH, 'utf8'));
    if (sameBox(raw.bbox)) return raw;
    console.warn(`Ignoring scripts/osm/raw.json: it was fetched for a different box (${JSON.stringify(raw.bbox)}). Using raw.json.gz.`);
  }
  if (existsSync(RAW_GZ_PATH)) {
    const raw = JSON.parse(gunzipSync(await readFile(RAW_GZ_PATH)).toString('utf8'));
    if (!sameBox(raw.bbox)) throw new Error(`raw.json.gz was fetched for ${JSON.stringify(raw.bbox)}, not the current BBOX. Run: npm run osm:fetch`);
    return raw;
  }
  throw new Error('No OSM data found. Run: npm run osm:fetch');
}

// Overture Maps buildings snapshot (task K.1), written by scripts/osm/overture.py.
export const OVERTURE_GZ_PATH = join(DIR, 'overture-buildings.json.gz');

/** The committed Overture buildings snapshot. Fails loudly if it is missing. */
export async function loadOverture() {
  if (!existsSync(OVERTURE_GZ_PATH)) {
    throw new Error('No Overture buildings snapshot (scripts/osm/overture-buildings.json.gz). Run scripts/osm/overture.py, see its header.');
  }
  return JSON.parse(gunzipSync(await readFile(OVERTURE_GZ_PATH)).toString('utf8'));
}

// OSM details snapshot for building styles and street props (tasks K.2/K.3), from fetch-details.mjs.
export const DETAILS_GZ_PATH = join(DIR, 'details.json.gz');

/** The committed OSM details snapshot. Fails loudly if it is missing. */
export async function loadDetails() {
  if (!existsSync(DETAILS_GZ_PATH)) throw new Error('No OSM details snapshot (scripts/osm/details.json.gz). Run: npm run osm:details');
  return JSON.parse(gunzipSync(await readFile(DETAILS_GZ_PATH)).toString('utf8'));
}

// Hand corrections (task K.4), see the _help list inside the file.
export const CORRECTIONS_PATH = join(DIR, 'corrections.json');

/** scripts/osm/corrections.json, checked for shape. Fails loudly if it is missing or malformed. */
export async function loadCorrections() {
  if (!existsSync(CORRECTIONS_PATH)) throw new Error('scripts/osm/corrections.json is missing');
  let c;
  try {
    c = JSON.parse(await readFile(CORRECTIONS_PATH, 'utf8'));
  } catch (err) {
    throw new Error(`scripts/osm/corrections.json is not valid JSON: ${err.message}`);
  }
  const isLatLon = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
  const bad = [];
  for (const k of ['removeBuildings', 'addBuildings', 'waterWidths', 'clearProps', 'roadOverrides', 'addRoads', 'buildingFloors', 'boundaryGates', 'canopyWays', 'deferOverture']) if (!Array.isArray(c[k])) bad.push(`${k} must be a list`);
  if (!c.landmarkPins || typeof c.landmarkPins !== 'object') bad.push('landmarkPins must be an object');
  if (!bad.length) {
    if (!Array.isArray(c.campusWalls) || c.campusWalls.some(w => !Number.isSafeInteger(w.id) || w.id >= 0 ||
      !['wall', 'fence'].includes(w.kind) || !(w.height >= 1 && w.height <= 4) ||
      !Array.isArray(w.pts) || w.pts.length < 2 || !w.pts.every(isLatLon) || !w.note?.trim()) ||
      new Set(c.campusWalls.map(w => w.id)).size !== c.campusWalls.length) {
      bad.push('campusWalls: needs unique negative IDs, a wall or fence, height, outline and source note');
    }
    c.addRoads.forEach((r, i) => (!Number.isSafeInteger(r.id) || r.id > -101 || c.addRoads.findIndex((q) => q.id === r.id) !== i || typeof r.kind !== 'string' || !(r.width >= 3 && r.width <= 12) ||
      !Array.isArray(r.pts) || r.pts.length < 2 || !r.pts.every(isLatLon) || !r.note?.trim()) && bad.push(`addRoads[${i}]: needs a unique id of -101 or below, kind, width 3..12, 2+ pts [lat, lon] and a note`));
    const overtureIds = new Set();
    for (const entry of c.deferOverture) {
      if (!/^[a-z0-9-]+$/i.test(entry.id) || typeof entry.id !== 'string' || !entry.note?.trim() || overtureIds.has(entry.id)) {
        bad.push('deferOverture: needs a unique source id and a source note');
      }
      overtureIds.add(entry.id);
    }
    for (const [id, p] of Object.entries(c.landmarkPins)) if (!isLatLon(p)) bad.push(`landmarkPins.${id}: needs [lat, lon]`);
    c.removeBuildings.forEach((r, i) => !isLatLon(r.at) && bad.push(`removeBuildings[${i}].at: needs [lat, lon]`));
    c.clearProps.forEach((r, i) => (!isLatLon(r.at) || !(r.radius > 0)) && bad.push(`clearProps[${i}]: needs at [lat, lon] and radius > 0`));
    c.addBuildings.forEach((b, i) => (!Array.isArray(b.pts) || b.pts.length < 3 || !b.pts.every(isLatLon) || !(b.floors > 0)) && bad.push(`addBuildings[${i}]: needs 3+ pts [lat, lon] and floors > 0`));
    c.waterWidths.forEach((w, i) => (typeof w.name !== 'string' || !(w.width > 1 && w.width < 300)) && bad.push(`waterWidths[${i}]: needs name and width 1..300`));
    for (const [key, valid] of [
      ['roadOverrides', (r) => {
        const widthOK = r.width === undefined || (Number.isFinite(r.width) && r.width >= 2.5 && r.width <= 30);
        const kindOK = r.kind === undefined || DRIVABLE.has(r.kind);
        const tunnelOK = r.tunnel === undefined || typeof r.tunnel === 'boolean';
        const segmentsOK = r.segments === undefined || (Array.isArray(r.segments) && r.segments.length > 1 &&
          new Set(r.segments.map((s) => s.id)).size === r.segments.length &&
          r.segments.every((s) => Number.isSafeInteger(s.id) && s.id > 0 && Number.isSafeInteger(s.endNode) &&
            s.endNode > 0 && (s.bridge === undefined || typeof s.bridge === 'boolean')));
        const hasOverride = r.kind !== undefined || r.clipToPlayArea === true || r.width !== undefined ||
          r.tunnel !== undefined || r.segments !== undefined;
        return widthOK && kindOK && tunnelOK && segmentsOK && (r.keepNumbers === undefined || (r.keepNumbers === true && r.remove === true)) && (r.remove === true ? !hasOverride : hasOverride);
      }],
      ['buildingFloors', (r) => Number.isInteger(r.floors) && r.floors > 0 && r.floors < 40],
      ['canopyWays', (r) => Number.isFinite(r.clearance) && r.clearance >= 3 && r.clearance <= 12],
      ['boundaryGates', (r) => isLatLon(r.at) && r.width > 0 && r.width <= 16],
    ]) {
      const ids = new Set();
      c[key].forEach((r, i) => {
        if (!Number.isSafeInteger(r.id) || r.id <= 0 || ids.has(r.id) || !valid(r) || !r.note?.trim()) {
          bad.push(`${key}[${i}]: needs a unique positive OSM way id, a valid override and a source note`);
        }
        ids.add(r.id);
      });
    }
  }
  if (bad.length) throw new Error(`scripts/osm/corrections.json:\n  ${bad.join('\n  ')}`);
  return c;
}

// Satellite grids from Google Earth Engine (task K.5), written by scripts/osm/earthengine.py.
export const EARTHENGINE_PATH = join(DIR, 'earthengine.json');

/** Heights (half metres, 4 m) and water probability (percent, 5 m) grids. Fails loudly if missing. */
export async function loadEarthEngine() {
  if (!existsSync(EARTHENGINE_PATH)) throw new Error('No Earth Engine snapshot (scripts/osm/earthengine.json). Run scripts/osm/earthengine.py, see its header.');
  const meta = JSON.parse(await readFile(EARTHENGINE_PATH, 'utf8'));
  const out = { licence: meta.licence };
  for (const k of ['heights', 'water', 'terrain', 'trees']) {
    const g = meta[k];
    if (!g) throw new Error(`Earth Engine snapshot has no ${k} layer. Run scripts/osm/earthengine.py ${k}`);
    const buf = gunzipSync(await readFile(join(DIR, g.file)));
    const bytes = g.dtype === 'uint16' ? 2 : 1;
    if (buf.length !== g.width * g.height * bytes) throw new Error(`Earth Engine ${k} grid is ${buf.length} bytes, expected ${g.width} x ${g.height} x ${bytes}`);
    const data = bytes === 2 ? new Uint16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)) : buf;
    out[k] = { ...g, data };
  }
  return out;
}

// Play area from docs/MAP-SPEC.md. Stretched north at task 1.3 so the NH44
// Tungabhadra bridge (about 15.862, 78.010) is inside, then (2026-11-26) south to include
// Jagannath Gattu hill and IIITDM Kurnool (summit about 15.764, 78.033); earlier south to G. Pulla Reddy
// College (15.775, 78.057) and west to Peddapadu (15.807, 77.981) on Bunny's request.
export const BBOX = { south: 15.748, west: 77.975, north: 15.870, east: 78.065 };

// Wider box used to look for landmarks, rivers and bridges just outside the play area.
export const PAD = 0.02;
export const WIDE = {
  south: BBOX.south - PAD,
  west: BBOX.west - PAD,
  north: BBOX.north + PAD,
  east: BBOX.east + PAD,
};

export const CENTER = { lat: (BBOX.south + BBOX.north) / 2, lon: (BBOX.west + BBOX.east) / 2 };

// Metres per degree at the map centre. Equirectangular is fine for a few km.
const phi = (CENTER.lat * Math.PI) / 180;
const M_LAT = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
const M_LON = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);

/** lat/lon -> local metres. X = east, Z = south (matches Three.js with Y up). */
export function project(lat, lon) {
  return [(lon - CENTER.lon) * M_LON, (CENTER.lat - lat) * M_LAT];
}

/** Local metres -> [lat, lon] (inverse of project). */
export function unproject(x, z) {
  return [CENTER.lat - z / M_LAT, CENTER.lon + x / M_LON];
}

export const bboxStr = (b) => `${b.south},${b.west},${b.north},${b.east}`;

export function inBox(lat, lon, b = BBOX) {
  return lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east;
}

// OSM highway types we keep as drivable roads (see MAP-SPEC road table).
export const DRIVABLE = new Set([
  'trunk', 'trunk_link', 'primary', 'primary_link',
  'secondary', 'secondary_link', 'tertiary', 'tertiary_link',
  'residential', 'unclassified', 'road', 'service', 'living_street',
]);
