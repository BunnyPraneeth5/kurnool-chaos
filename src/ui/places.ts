import type { MapData } from '../map/types';
import { DEPTH, VILLAS_NAME, villaAt } from '../map/villas';
import { DRIVE_END, PALACE_NAME, palaceAt } from '../map/palace';
import { REAL_PLACES, hasPlaces } from '../map/realPlaces';
import { collegeApproach } from '../map/landmarkModels';
import { fromPlot } from '../police/sites';
import { LOBBY_NAME_EN, LOBBY_NAME_TE, lobbyPin } from '../modes/lobby';

// Named places for the full map's labels and the "you are entering" popup (Bunny 2026-12-05).
// Everything comes from the map file (landmarks, rivers and canals, police stations,
// hospitals) or the room lobby on Jagannatha Gattu. Only the villas (N.2) and the boss's palace (A.7) are made up.

export type PlaceKind = 'landmark' | 'hill' | 'water' | 'police' | 'hospital';

export interface Place {
  id: string;
  en: string;
  te?: string;
  kind: PlaceKind;
  x: number;
  z: number;
  /** 1 = always labelled, bigger numbers only when zoomed in */
  prio: number;
  /** metres: inside this you are "at" the place (0 = never announced) */
  r: number;
  /** where the way there ends, if not in the middle of it */
  gate?: { x: number; z: number };
}

const RADIUS: Record<string, number> = { junction: 320, fort: 380, station: 420, busstand: 380, hospital: 300, college: 320, bridge: 350 };

/** The middle point along a polyline. */
function midpoint(pts: [number, number][]): [number, number] {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  let half = len / 2;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (half <= d && d > 0) {
      const t = half / d;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    half -= d;
  }
  return pts[0];
}

export function buildPlaces(map: MapData): Place[] {
  const out: Place[] = [];
  for (const l of map.landmarks) {
    if (l.type === 'river') continue;
    const gate = l.id === 'kmc' ? collegeApproach(map) : null;
    out.push({ ...(gate && { gate: { x: gate.x, z: gate.z } }), id: l.id, en: l.nameEn, te: l.nameTe || undefined, kind: 'landmark', x: l.x, z: l.z, prio: 1, r: RADIUS[l.type] ?? 300 });
  }
  const [hx, hz] = lobbyPin(map);
  out.push({ id: 'gattu', en: LOBBY_NAME_EN, te: LOBBY_NAME_TE, kind: 'hill', x: hx, z: hz, prio: 1, r: 350 });

  if (map.villas) {
    const [x, z] = villaAt(map, DEPTH / 2, 0);
    const [gx, gz] = villaAt(map, 6, 0);
    out.push({ id: 'villas', en: VILLAS_NAME, kind: 'landmark', x, z, prio: 1, r: 130, gate: { x: gx, z: gz } });
  }

  if (map.palace) {
    const [gx, gz] = palaceAt(map, 0, DRIVE_END);
    out.push({ id: 'palace', en: PALACE_NAME, kind: 'landmark', x: map.palace.x, z: map.palace.z, prio: 1, r: 60, gate: { x: gx, z: gz } });
  }

  // The real places round the fort (A.7e).
  if (hasPlaces(map)) for (const p of REAL_PLACES) out.push({ id: `place-${p.id}`, en: p.name, kind: 'landmark', x: p.x, z: p.z, prio: 3, r: p.r, gate: { x: p.gate[0], z: p.gate[1] } });

  // Rivers and canals: one label per name, on the longest stretch (spellings of the canal merged).
  const longest = new Map<string, { pts: [number, number][]; len: number }>();
  for (const w of map.waterways) {
    if (!w.name || w.part) continue;
    const name = /cudd?app?ah/i.test(w.name) ? 'K-C Canal' : w.name === 'Tungabhadra' || w.name === 'Handri' ? `${w.name} River` : w.name;
    let len = 0;
    for (let i = 1; i < w.pts.length; i++) len += Math.hypot(w.pts[i][0] - w.pts[i - 1][0], w.pts[i][1] - w.pts[i - 1][1]);
    const best = longest.get(name);
    if (!best || len > best.len) longest.set(name, { pts: w.pts as [number, number][], len });
  }
  for (const [name, { pts }] of longest) {
    const [x, z] = midpoint(pts);
    out.push({ id: `w-${name}`, en: name, kind: 'water', x, z, prio: 2, r: 0 });
  }
  (map.police ?? []).forEach((p, i) => out.push({ id: `p${i}`, en: p.name, kind: 'police', x: p.x, z: p.z, prio: 3, r: 0 }));
  // The government hospital is a landmark already.
  (map.hospitals ?? []).forEach((h, i) => map.landmarks.some((l) => l.nameEn === h.name) || out.push({ id: `h${i}`, en: h.name, kind: 'hospital', x: h.x, z: h.z, prio: 4, r: 0 }));
  (map.cityPlaces ?? []).forEach((p, i) => out.push({ id: `city-${i}`, en: p.name, te: p.nameTe, kind: 'landmark', x: p.x, z: p.z, prio: 3, r: 0 }));
  // Public buildings that have no pin yet (src/civic): the way there ends at the front of the plot.
  for (const s of map.civic ?? []) {
    if (s.group === 'campus' || out.some((p) => p.en === s.name)) continue;
    const [x, z] = fromPlot(s, 0, -s.plot[1] / 2);
    out.push({ id: `civic-${s.id}`, en: s.name, kind: 'landmark', x, z, prio: 3, r: Math.max(...s.plot), gate: { x: s.x, z: s.z } });
  }
  (map.busStops ?? []).forEach((s, i) => out.push({ id: `bus-${i}`, en: s.name, te: s.nameTe, kind: 'landmark', x: s.x, z: s.z, prio: 4, r: 0 }));
  return out;
}

/**
 * Which announced place you are at. A new place is reported once when you enter it; you leave
 * it only past 1.3x its radius, so walking along the edge does not flicker.
 */
export class PlaceTracker {
  private current: Place | null = null;
  private readonly spots: Place[];

  constructor(places: readonly Place[]) {
    this.spots = places.filter((p) => p.r > 0);
  }

  /** The place just entered, or null when nothing changed (or you left a place). */
  update(x: number, z: number): Place | null {
    const cur = this.current;
    if (cur && Math.hypot(cur.x - x, cur.z - z) > cur.r * 1.3) this.current = null;
    let best: Place | null = null;
    let bd = Infinity;
    for (const p of this.spots) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < p.r && d / p.r < bd) {
        bd = d / p.r;
        best = p;
      }
    }
    if (best && best !== this.current) {
      // Stay with the place we are in unless the new one is clearly closer.
      if (this.current && Math.hypot(this.current.x - x, this.current.z - z) / this.current.r < bd + 0.25) return null;
      this.current = best;
      return best;
    }
    return null;
  }
}
