import type { Pt, Road } from '../map/types';

// What Bunny marks on the marking page (mark.html, 2026-12-29): which roads are really highways,
// main roads and so on, dividers, missing roads and wrong places. The page keeps it on the phone
// and gives it out as one file; it goes into the map by hand through scripts/osm/corrections.json.

export const ROAD_TYPES = {
  highway: { name: 'Highway', colour: '#d9402a' },
  main: { name: 'Main road', colour: '#ef8f00' },
  link: { name: 'Connecting road', colour: '#8a5cc7' },
  colony: { name: 'Colony road', colour: '#8f8876' },
  lane: { name: 'Small lane', colour: '#b9b09a' },
  service: { name: 'Service road', colour: '#2f8fd0' },
  none: { name: 'Not a road', colour: '#121212' },
} as const;
export type RoadType = keyof typeof ROAD_TYPES;

/** Metres for how many vehicles fit side by side on one drawn line (a divided road can be two lines). */
export const WIDTHS = [
  { m: 3.5, name: '1' },
  { m: 7, name: '2' },
  { m: 10.5, name: '3' },
  { m: 14, name: '4' },
  { m: 21, name: '6' },
] as const;

export const DIVIDERS = { none: 'No divider', thin: 'Thin divider', wide: 'Wide, with plants' } as const;
export type Divider = keyof typeof DIVIDERS;

export const PLACE_KINDS = {
  empty: 'Buildings are missing here',
  building: 'Wrong building here',
  name: 'Wrong name here',
  roadside: 'Needs lamps, dustbins or benches',
  other: 'Something else',
} as const;
export type PlaceKind = keyof typeof PLACE_KINDS;

export interface RoadMark {
  type?: RoadType;
  width?: number;
  divider?: Divider;
  note?: string;
}
export interface LineMark extends RoadMark {
  pts: Pt[];
}
export interface PlaceMark {
  x: number;
  z: number;
  kind: PlaceKind;
  note?: string;
}
export interface Marks {
  version: 1;
  /** By road id in the map file (OpenStreetMap way id). */
  roads: Record<string, RoadMark>;
  /** Roads the map does not have, in game metres. */
  lines: LineMark[];
  places: PlaceMark[];
}

export const noMarks = (): Marks => ({ version: 1, roads: {}, lines: [], places: [] });
export const countMarks = (m: Marks): number => Object.keys(m.roads).length + m.lines.length + m.places.length;

/** What the game thinks a road is now. */
export function typeNow(kind: string): RoadType {
  const k = kind.replace('_link', '');
  if (k === 'trunk' || k === 'motorway') return 'highway';
  if (k === 'primary' || k === 'secondary') return 'main';
  if (k === 'tertiary') return 'link';
  if (k === 'service') return 'service';
  if (k === 'living_street') return 'lane';
  return 'colony';
}

/** Read a saved file or what the phone kept. Throws with a plain message when it is not ours. */
export function parseMarks(text: string): Marks {
  const bad = (why: string): Error => new Error(`This is not a marks file (${why}).`);
  let d: unknown;
  try {
    d = JSON.parse(text);
  } catch {
    throw bad('it cannot be read');
  }
  const m = d as Partial<Marks> | null;
  if (!m || typeof m !== 'object' || m.version !== 1 || !m.roads || typeof m.roads !== 'object' || !Array.isArray(m.lines) || !Array.isArray(m.places)) throw bad('parts are missing');
  const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  const mark = (r: RoadMark): boolean =>
    !!r && typeof r === 'object' &&
    (r.type === undefined || Object.hasOwn(ROAD_TYPES, r.type)) && (r.width === undefined || (num(r.width) && r.width >= 2.5 && r.width <= 30)) &&
    (r.divider === undefined || Object.hasOwn(DIVIDERS, r.divider)) && (r.note === undefined || typeof r.note === 'string');
  for (const [id, r] of Object.entries(m.roads)) if (!/^-?\d+$/.test(id) || !mark(r)) throw bad(`road ${id}`);
  for (const l of m.lines) if (!mark(l) || !Array.isArray(l.pts) || l.pts.length < 2 || !l.pts.every((p) => Array.isArray(p) && num(p[0]) && num(p[1]))) throw bad('a new road');
  for (const p of m.places) if (!p || !num(p.x) || !num(p.z) || !Object.hasOwn(PLACE_KINDS, p.kind) || (p.note !== undefined && typeof p.note !== 'string')) throw bad('a place');
  return { version: 1, roads: m.roads, lines: m.lines, places: m.places };
}

const STRAIGHT = Math.cos((40 * Math.PI) / 180);
const key = (p: Pt): string => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;

/** The whole street a road belongs to: on from both ends while it runs straight on as the same kind or name. */
export function wholeStreet(roads: readonly Road[], names: Readonly<Record<string, string>>, start: Road): Road[] {
  const ends = new Map<string, Road[]>();
  for (const r of roads) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) {
    const list = ends.get(key(p));
    if (list) list.push(r);
    else ends.set(key(p), [r]);
  }
  const out = new Set([start]);
  /** Direction leaving a road at one of its ends. */
  const leave = (r: Road, atEnd: boolean): Pt => {
    const n = r.pts.length;
    const [a, b] = atEnd ? [r.pts[n - 2], r.pts[n - 1]] : [r.pts[1], r.pts[0]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  for (const atEnd of [true, false]) {
    let r = start;
    let end = atEnd;
    for (;;) {
      const p = r.pts[end ? r.pts.length - 1 : 0];
      const dir = leave(r, end);
      let best: { r: Road; end: boolean; dot: number } | null = null;
      for (const o of ends.get(key(p)) ?? []) {
        if (out.has(o) || (o.kind !== r.kind && !(names[o.id] && names[o.id] === names[r.id]))) continue;
        const from = key(o.pts[0]) === key(p);
        const back = leave(o, !from);
        const dot = -(back[0] * dir[0] + back[1] * dir[1]);
        if (dot > STRAIGHT && (!best || dot > best.dot)) best = { r: o, end: from, dot };
      }
      if (!best) break;
      out.add(best.r);
      r = best.r;
      end = best.end;
    }
  }
  return [...out];
}
