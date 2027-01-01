// Per-type handling (ARCHITECTURE: Vehicles). One physics model, different numbers.

export type VehicleType = 'car' | 'auto' | 'bike' | 'bus' | 'lorry' | 'suv' | 'bicycle' | 'bullockCart' | 'sports' | 'ambulance';

// The order goes over the network (worldWire packs the index in 4 bits): add at the end, 16 at most.
export const VEHICLE_TYPES: readonly VehicleType[] = ['car', 'auto', 'bike', 'bus', 'lorry', 'suv', 'bicycle', 'bullockCart', 'sports', 'ambulance'];

export interface VehicleParams {
  name: string;
  /** seats including the driver (friends ride in the others, task H.4) */
  seats: number;
  /** for the guide */
  about: string;
  /** top speed, m/s */
  top: number;
  /** acceleration, m/s^2 at standstill */
  acc: number;
  /** how fast travel direction follows the nose (higher = more grip) */
  grip: number;
  /** steering rate, rad/s at full lock */
  turn: number;
  /** collision circles: this radius at each of these offsets along the body (front positive) */
  radius: number;
  circles: readonly number[];
  /** body size */
  len: number;
  w: number;
  /** body roll at full lock: negative rolls out of the turn, positive leans into it (radians) */
  roll: number;
  /** how fast the roll follows the steering (lower = floppier) */
  rollRate: number;
  /** weight compared with a car: decides who gets shoved in a crash */
  mass: number;
  /** chase camera */
  camDist: number;
  camHeight: number;
  /** pedals or bulls: no engine sound, no nitro */
  noEngine?: boolean;
  /** roof height, for the police light bar and name tags */
  roof: number;
  /** grip while the handbrake is held (default 1.9): lower swings wider and drifts longer */
  slideGrip?: number;
}

/** Reverse (Bunny, 2026-12-13): every vehicle backs up at this share of its own top speed, */
export const REVERSE_TOP = 0.3;
/** picking up at this share of its own forward pick-up. */
export const REVERSE_ACC = 0.7;

// The car is the demo sedan, retuned for narrow streets: two 1.0 m circles instead of one
// 1.6 m circle, so it fits lanes about 2.5 m wide and does not catch on walls with its corners.
export const VEHICLES: Record<VehicleType, VehicleParams> = {
  car: { seats: 4, about: 'The all-rounder: quick, grippy and fits most lanes.', name: 'Car', top: 34, acc: 15, grip: 7, turn: 2.3, radius: 1.0, circles: [1.2, -1.2], len: 4.3, w: 1.9, roll: -0.07, rollRate: 8, mass: 1, camDist: 9.5, camHeight: 4.4, roof: 1.68 },
  // Slides about and rolls a lot, turns on the spot.
  auto: { seats: 3, about: 'Tiny turns for tight lanes. Tippy: slides in corners and rolls a lot.', name: 'Auto', top: 24.5, acc: 13, grip: 3.8, turn: 3.1, radius: 0.75, circles: [0.65, -0.65], len: 2.8, w: 1.45, roll: -0.18, rollRate: 4.5, mass: 0.6, camDist: 8, camHeight: 3.9, roof: 1.92 },
  // Quick off the line, leans into turns and fits through gaps.
  bike: { seats: 2, about: 'Fastest off the line, leans into turns and slips between traffic. Easy to knock about.', name: 'Bike', top: 32, acc: 21, grip: 5, turn: 2.9, radius: 0.45, circles: [0.55, -0.55], len: 2.0, w: 0.7, roll: 0.5, rollRate: 7, mass: 0.3, camDist: 7, camHeight: 3.2, roof: 1.75 },
  // Long; near unstoppable once moving.
  bus: { seats: 8, about: 'Carries a full room of friends. Near unstoppable once it moves: cars fly out of the way.', name: 'Bus', top: 26.4, acc: 10, grip: 8, turn: 1.5, radius: 1.25, circles: [3.55, 1.2, -1.2, -3.55], len: 9.6, w: 2.6, roll: -0.035, rollRate: 3, mass: 4, camDist: 17, camHeight: 7.2, roof: 3.15 },
  // The battering ram.
  lorry: { seats: 3, about: 'The battering ram: knocks cars and cop cars away and breaks roadblocks.', name: 'Lorry', top: 27.8, acc: 11, grip: 6.5, turn: 1.7, radius: 1.25, circles: [2.6, 0, -2.6], len: 7.6, w: 2.5, roll: -0.045, rollRate: 3, mass: 4.5, camDist: 15, camHeight: 6.6, roof: 3.0 },
  suv: { seats: 4, about: 'Tough and quick: pushes cars aside and takes a lot of hits.', name: 'SUV', top: 31, acc: 14, grip: 6.5, turn: 2.1, radius: 1.0, circles: [1.2, -1.2], len: 4.4, w: 1.95, roll: -0.09, rollRate: 6, mass: 2, camDist: 10, camHeight: 4.7, roof: 1.95 },
  bicycle: { seats: 1, about: 'Slow and silent. The cops do not look at someone on a bicycle unless they are right beside you.', name: 'Bicycle', top: 9.7, acc: 5, grip: 7, turn: 2.6, radius: 0.4, circles: [0.5, -0.5], len: 1.95, w: 0.55, roll: 0.3, rollRate: 7, mass: 0.15, camDist: 6.5, camHeight: 3.1, noEngine: true, roof: 1.75 },
  bullockCart: { seats: 3, about: 'Very slow, but nothing can push it: things bounce off it.', name: 'Bullock cart', top: 5.6, acc: 2.5, grip: 8, turn: 1.1, radius: 1.05, circles: [1.3, 0, -1.45], len: 5, w: 2.2, roll: -0.02, rollRate: 3, mass: 12, camDist: 10.5, camHeight: 4.8, noEngine: true, roof: 1.5 },
  // Ambulance and sports car (Bunny 2026-12-14, docs/design/ambulance-sports-car.md). Widths are the
  // garage models' own (len = model length, so bodyScale is 1): the collision box matches the body.
  sports: { seats: 2, about: 'Fastest on the road, only two seats. Light and wide: slides in corners, drifts long with the handbrake and gets knocked about.', name: 'Sports car', top: 39, acc: 17, grip: 5.2, slideGrip: 1.4, turn: 2.45, radius: 1.0, circles: [1.3, -1.3], len: 4.59, w: 2.15, roll: -0.04, rollRate: 10, mass: 0.9, camDist: 9, camHeight: 3.8, roof: 1.3 },
  ambulance: { seats: 3, about: 'Slow, tall and heavy. Siren on: traffic gives way and red lights are free. Heals everyone inside.', name: 'Ambulance', top: 28, acc: 12, grip: 6, turn: 1.9, radius: 1.1, circles: [1.5, -1.5], len: 5.15, w: 2.3, roll: -0.12, rollRate: 4, mass: 2.2, camDist: 12, camHeight: 5.6, roof: 2.53 },
};

export const CAR_COLOURS = [0xe4573d, 0xf2b33d, 0x3d8fd6, 0xeae3d6, 0x34304a, 0x49b08c, 0xb25fc4, 0xf08a5d];

const LIVERY: Record<Exclude<VehicleType, 'car'>, readonly number[]> = {
  auto: [0xf2c230, 0xf2c230, 0x2f9e5b],
  bike: [0xd13b32, 0x232833, 0x2c66c4],
  bus: [0xc7392f, 0x2f7d5a, 0xd8d3c4],
  lorry: [0xe0762c, 0x2d5fa8, 0xb8452f],
  // Ordinary SUVs in every colour but white: white is the gang convoy's (Bunny, 2026-12-13).
  suv: [0xb9bec6, 0x24252b, 0x7a2533, 0x2a3a66, 0x6b6f78],
  bicycle: [0x337986, 0x8a2f2b, 0x232833],
  bullockCart: [0xffffff],
  // The garage drift coupe's own palette (same order as CAR_COLOURS), and the ambulance's fixed white.
  sports: [0xe4573d, 0xf2b33d, 0x3d8fd6, 0xeae3d6, 0x34304a, 0x49b08c, 0xb25fc4, 0xf08a5d],
  ambulance: [0xf5f7fa],
};

/** The white of officers' cars, and the Collector's own: no other car has these, so every screen knows their shape by the colour (models.ts). */
export const OFFICER_WHITE = 0xf3f0e6, COLLECTOR_WHITE = 0xf3f0e7;

/** Body colour for a vehicle: the same type and number look the same on every screen. */
export function vehicleColour(type: VehicleType, index: number): number {
  const list = type === 'car' ? CAR_COLOURS : LIVERY[type];
  return list[((index % list.length) + list.length) % list.length];
}
