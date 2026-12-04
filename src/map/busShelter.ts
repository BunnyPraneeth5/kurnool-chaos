import type { MapData, Pt } from './types';
import { RoadIndex } from './roadIndex';

// The bus station pin is on the apron, north of its mapped access lane.
// Local x runs along the lane and local +z faces the lane.
function locateShelter(map: MapData) {
  const pin = map.landmarks?.find(l => l.id === 'busstand');
  if (!pin) return null;
  const road = new RoadIndex(map).nearest(pin.x, pin.z, 0, 45);
  if (!road || road.dist < road.hw + 9) return null;
  let angle = road.heading + Math.PI / 2;
  if (Math.sin(angle) * (road.x - pin.x) + Math.cos(angle) * (road.z - pin.z) < 0) angle += Math.PI;
  const point = (x: number, z: number): Pt => [
    pin.x + Math.cos(angle) * x + Math.sin(angle) * z,
    pin.z - Math.sin(angle) * x + Math.cos(angle) * z,
  ];
  return { angle, point };
}

const layouts = new WeakMap<MapData, ReturnType<typeof locateShelter>>();

export function busShelter(map: MapData) {
  const cached = layouts.get(map);
  if (cached !== undefined) return cached;
  const shelter = locateShelter(map);
  layouts.set(map, shelter);
  return shelter;
}

export const BAY_POSTS = [-20, -12, -4, 4, 12, 20];

export function busShelterWalls(map: MapData): Pt[][] {
  const shelter = busShelter(map);
  if (!shelter) return [];
  return BAY_POSTS.flatMap(x => [-3, 3].map(z =>
    [[-.22,-.22],[.22,-.22],[.22,.22],[-.22,.22],[-.22,-.22]].map(([dx,dz]) => shelter.point(x+dx,z+dz))
  ));
}
