import type { MapData } from '../map/types';
import type { Stall } from '../economy/stalls';
import { fromPlot } from '../police/sites';
import { SHOPS, SHOP_X } from './hospitalBlocks';
import type { CivicId } from './sites';

// Where you can eat at the public buildings (Hospital Side, step 8). The stalls and counters are
// drawn with their building; here is where you stand, in the building's own plot.

const shop = (name: string): number => {
  const i = SHOPS.findIndex(([n]) => n === name);
  if (i < 0) throw new Error(`No shop called ${name}`);
  return -SHOP_X + ((i + 0.5) * SHOP_X * 2) / SHOPS.length;
};

export const CAMPUS_FOOD: readonly { at: CivicId; x: number; z: number; kind: Stall['kind']; name: string }[] = [
  { at: 'collectorate', x: -13.5, z: -1.6, kind: 'tea', name: 'Chukka Irani Chai' },
  { at: 'hospitalWall', x: -42.4, z: -1.6, kind: 'tea', name: 'Chukka Irani Chai' },
  { at: 'hospitalWall', x: -8.4, z: -1.6, kind: 'tiffin', name: 'Gavva Tiffins' },
  { at: 'collegeWall', x: -19.6, z: -1.6, kind: 'tea', name: 'Doctor Chai' },
  { at: 'collegeWall', x: -41.5, z: -1.4, kind: 'fruit', name: 'Fruit cart' },
  { at: 'southWall', x: -12, z: -1.6, kind: 'tea', name: 'South Gate Chai' },
  { at: 'medicineShops', x: shop('Chukka Tiffins'), z: -5, kind: 'tiffin', name: 'Chukka Tiffins' },
  { at: 'medicineShops', x: shop('Kobbari Juice'), z: -5, kind: 'fruit', name: 'Kobbari Juice' },
  { at: 'medicineShops', x: shop('Irani Chai'), z: -5, kind: 'tea', name: 'Irani Chai' },
  { at: 'studentCentre', x: 16.5, z: -24.2, kind: 'tiffin', name: 'Student canteen' },
  { at: 'restHouse', x: 21, z: -21.4, kind: 'meals', name: 'Amma Bhojanam' },
];

export function campusStalls(map: MapData): Stall[] {
  if (!map.civic?.length) return []; // a small test map
  return CAMPUS_FOOD.map(({ at, x, z, kind, name }) => {
    const s = map.civic!.find((c) => c.id === at);
    if (!s) throw new Error(`${at} is not on the map`);
    const [X, Z] = fromPlot(s, x, z);
    return { x: X, z: Z, heading: s.a, kind, name };
  });
}
