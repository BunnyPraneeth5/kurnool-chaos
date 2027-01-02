import type { MapData } from '../map/types';
import { fromPlot } from '../police/sites';
import { civicOf } from './plans';
import { COLLECTOR_WHITE, OFFICER_WHITE, vehicleColour, type VehicleType } from '../vehicles/params';
import { lotBay, RANK } from './campusGround';
import { bay, GUARDS, PORCH } from './collectorate';
import { COLLEGE_BIKE } from './collegeBlocks';
import { RANK_E } from './hospitalBlocks';
import { AMBULANCES } from './emergency';
import { COLLEGE_BUS, COLLEGE_CAR, COLLEGE_RANK } from './medicalCollege';
import type { CivicId } from './sites';

// Vehicles you can take at the public buildings (Hospital Side: the Collectorate, the hospital and the Medical College).
// The same list in the same order on every phone.

export interface CivicVehicle { type: VehicleType; colour: number; x: number; z: number; a: number }

export function civicVehicles(map: MapData): CivicVehicle[] {
  if (!map.civic?.length) return []; // a small test map
  const on = (id: CivicId) => {
    const s = map.civic!.find((c) => c.id === id);
    if (!s) throw new Error(`${id} is not on the map`);
    return (type: VehicleType, colour: number, { x, z, turn }: { x: number; z: number; turn: number }): CivicVehicle => {
      const [X, Z] = fromPlot(s, x, z);
      return { type, colour, x: X, z: Z, a: s.a + turn };
    };
  };
  const at = on('collectorate'), front = on('general'), gate = on('hospitalWall'), lot = on('hospitalGarden'), row = on('emergency'), road = on('collegeWall'), college = on('medicalCollege');
  return [
    at('car', COLLECTOR_WHITE, PORCH),
    at('car', OFFICER_WHITE, bay('official', 1, 7)),
    at('car', OFFICER_WHITE, bay('official', 1, 5)),
    at('car', OFFICER_WHITE, bay('official', -1, 4)),
    at('suv', vehicleColour('suv', 0), bay('official', -1, 8)),
    at('car', vehicleColour('car', 2), bay('visitors', 1, 9)),
    at('bike', vehicleColour('bike', 2), bay('visitors', -1, 10)),
    at('auto', vehicleColour('auto', 0), { x: -20, z: -2.4, turn: Math.PI / 2 }),
    // The hospital: an ambulance under the porch, autos and a bike at gates A and B, and three in the visitors' parking.
    front('ambulance', vehicleColour('ambulance', 0), { x: 2.2, z: -16.5, turn: 0 }),
    ...RANK.spots.map(([x, type], i) => gate(type, vehicleColour(type, i), { x, z: RANK.z, turn: RANK.turn })),
    lot('car', vehicleColour('car', 1), lotBay(1, 12)),
    lot('car', vehicleColour('car', 3), lotBay(-1, 4)),
    lot('suv', vehicleColour('suv', 1), lotBay(-1, 9)),
    // Two of the ambulances in the row beside Emergency.
    ...AMBULANCES.take.map((i) => row('ambulance', vehicleColour('ambulance', 0), { x: AMBULANCES.x, z: AMBULANCES.z[i], turn: AMBULANCES.turn })),
    // The Medical College: an auto and a bike beside gate D, the college bus and a car inside.
    ...COLLEGE_RANK.spots.map(([x, type], i) => road(type, vehicleColour(type, i + 3), { x, z: COLLEGE_RANK.z, turn: COLLEGE_RANK.turn })),
    road('bus', vehicleColour('bus', 0), COLLEGE_BUS),
    college('car', vehicleColour('car', 4), COLLEGE_CAR),
    on('collegeParking')('bike', vehicleColour('bike', 1), COLLEGE_BIKE),
    on('southWall')('auto', vehicleColour('auto', 1), RANK_E),
    // And those the buildings say themselves: bikes in the rows, cars in the car parks, ambulances.
    ...civicOf(map).flatMap(({ site, take }) => take.map(({ type, ...at }, i) => on(site.id)(type, vehicleColour(type, i + site.id.length), at))),
  ];
}

/** Where the constables of the public buildings stand: they see what you do there. */
export function civicGuards(map: MapData): { x: number; z: number }[] {
  const s = map.civic?.find((c) => c.id === 'collectorate');
  return s ? GUARDS.map(([x, z]) => { const [X, Z] = fromPlot(s, x, z); return { x: X, z: Z }; }) : [];
}
