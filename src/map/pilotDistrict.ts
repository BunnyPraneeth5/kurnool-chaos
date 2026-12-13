import type { MapData, Pt } from './types';

export function pilotContains(map: MapData): ([x, z]: Pt) => boolean {
  const pilot = map.pilot;
  const pin = pilot && map.landmarks.find(l => l.id === pilot.landmark);
  if (!pin || !pilot) return () => false;
  const radiusSquared = pilot.radius ** 2;
  return ([x, z]) => (x - pin.x) ** 2 + (z - pin.z) ** 2 <= radiusSquared;
}

export function mapCanopies(map: MapData): { pts: Pt[]; posts: Pt[]; clearance: number }[] {
  const canopies = map.props.canopies ?? [];
  const stand = map.pilot?.autoTaxi;
  return stand ? [...canopies, stand.canopy] : canopies;
}
