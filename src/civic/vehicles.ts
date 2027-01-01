import type { MapData } from '../map/types';
import { fromPlot } from '../police/sites';
import { COLLECTOR_WHITE, OFFICER_WHITE, vehicleColour, type VehicleType } from '../vehicles/params';
import { bay, GUARDS, PORCH } from './collectorate';

// Vehicles you can take at the public buildings (Hospital Side, step 1: eight at the Collectorate).
// The same list in the same order on every phone.

export interface CivicVehicle { type: VehicleType; colour: number; x: number; z: number; a: number }

export function civicVehicles(map: MapData): CivicVehicle[] {
  const s = map.civic?.find((c) => c.id === 'collectorate');
  if (!s) return []; // a small test map
  const at = (type: VehicleType, colour: number, { x, z, turn }: { x: number; z: number; turn: number }): CivicVehicle => {
    const [X, Z] = fromPlot(s, x, z);
    return { type, colour, x: X, z: Z, a: s.a + turn };
  };
  return [
    at('car', COLLECTOR_WHITE, PORCH),
    at('car', OFFICER_WHITE, bay('official', 1, 7)),
    at('car', OFFICER_WHITE, bay('official', 1, 5)),
    at('car', OFFICER_WHITE, bay('official', -1, 4)),
    at('suv', vehicleColour('suv', 0), bay('official', -1, 8)),
    at('car', vehicleColour('car', 2), bay('visitors', 1, 9)),
    at('bike', vehicleColour('bike', 2), bay('visitors', -1, 10)),
    at('auto', vehicleColour('auto', 0), { x: -20, z: -2.4, turn: Math.PI / 2 }),
  ];
}

/** Where the constables of the public buildings stand: they see what you do there. */
export function civicGuards(map: MapData): { x: number; z: number }[] {
  const s = map.civic?.find((c) => c.id === 'collectorate');
  return s ? GUARDS.map(([x, z]) => { const [X, Z] = fromPlot(s, x, z); return { x: X, z: Z }; }) : [];
}
