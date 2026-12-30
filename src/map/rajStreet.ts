import type { MapData, Pt } from './types';

// Local axes along the hotel frontage and the southern approach, in metres.
export function rajPoint(u: number, v: number): Pt {
  const a = Math.cos(0.39), b = Math.sin(0.39);
  return [1969.3 + a * u + b * v, -2176.8 - b * u + a * v];
}

export function hasRajStreet(map: MapData): boolean {
  return map.roads.some(r => r.id === 1436494149 && r.width <= 6.6);
}
