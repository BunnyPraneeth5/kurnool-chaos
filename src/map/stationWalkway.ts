import type { MapData, Pt } from './types';
import { groundY } from './terrain';
import { pointInRing } from '../util/rng';

export const STATION_BRIDGE_WIDTH = 4.6;
export const STATION_PLATFORM_HEIGHT = 0.85;

export function atKurnoolStation(map: MapData, x: number, z: number): boolean {
  const station = map.landmarks?.find((place) => place.id === 'station');
  return !!station && Math.hypot(x - station.x, z - station.z) < 510;
}

export function platformCentre(ring: Pt[]): Pt {
  return [
    ring.reduce((sum, p) => sum + p[0], 0) / ring.length,
    ring.reduce((sum, p) => sum + p[1], 0) / ring.length,
  ];
}

export interface StationSpan {
  a: Pt;
  b: Pt;
  ya: number;
  yb: number;
  ramp: boolean;
  southRailGap?: 'start' | 'end';
  platformBranch?: boolean;
}

/** Rail sections leave the south side of the crossing open at the platform stairs. */
export function stationRailRange(span: StationSpan, side: number): [number, number] {
  if (!span.platformBranch && (side !== -1 || !span.southRailGap)) return [0, 1];
  const length = Math.hypot(span.b[0] - span.a[0], span.b[1] - span.a[1]);
  const gap = Math.min(1, (STATION_BRIDGE_WIDTH / 2 + 0.4) / length);
  return span.platformBranch || span.southRailGap === 'start' ? [gap, 1] : [0, 1 - gap];
}

/** Mapped crossing with covered access stairs and the photographed island-platform branch. */
export function stationWalkway(map: MapData): StationSpan[] {
  const points = map.stationFootbridge;
  if (!points || points.length < 2) return [];
  const [east] = points;
  const west = points[points.length - 1];
  const [first, last] = [[1380.8, -2651.7], [1274.8, -2666.4]] as Pt[];
  const deck = Math.max(...points.map(([x, z]) => groundY(x, z))) + 7.4;
  const spans: StationSpan[] = [
    { a: first, b: east, ya: groundY(...first), yb: deck, ramp: true },
    ...points.slice(1).map((b, i) => ({ a: points[i], b, ya: deck, yb: deck, ramp: false })),
    { a: west, b: last, ya: deck, yb: groundY(...last), ramp: true },
  ];
  const islandLanding: Pt = [1323.6, -2636.8];
  const island = map.props?.platforms?.find((p) => !p.roof && pointInRing(...islandLanding, p.pts));
  // The branch joins the mapped node above the island. Older test maps may omit it.
  if (island && points.length === 4) {
    spans[2].southRailGap = 'end';
    spans[3].southRailGap = 'start';
    spans.push({
      a: points[2], b: islandLanding, ya: deck,
      yb: groundY(...platformCentre(island.pts)) + STATION_PLATFORM_HEIGHT, ramp: true, platformBranch: true,
    });
  }
  return spans;
}
