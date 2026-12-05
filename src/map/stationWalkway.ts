import type { MapData, Pt } from './types';
import { groundY } from './terrain';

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
}

/** Mapped footbridge plus simplified stair approaches on either end. */
export function stationWalkway(map: MapData): StationSpan[] {
  const points = map.stationFootbridge;
  if (!points || points.length < 2) return [];
  const [east] = points;
  const west = points[points.length - 1];
  const [first, last] = [[1380.8, -2651.7], [1274.8, -2666.4]] as Pt[];
  const deck = Math.max(...points.map(([x, z]) => groundY(x, z))) + 7.4;
  return [
    { a: first, b: east, ya: groundY(...first), yb: deck, ramp: true },
    ...points.slice(1).map((b, i) => ({ a: points[i], b, ya: deck, yb: deck, ramp: false })),
    { a: west, b: last, ya: deck, yb: groundY(...last), ramp: true },
  ];
}
