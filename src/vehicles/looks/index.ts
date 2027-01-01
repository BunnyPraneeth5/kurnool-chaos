import * as THREE from 'three';
import { Kit, Sheet, type V } from '../../police/kit';
import { policeFine } from '../../police/fleet';
import { bus, CITY, EXPRESS, lorry } from './big';
import { ambulance, hatch, sedan, sports, suv } from './cars';
import { officerCar } from './officer';
import { auto, bicycle, bike, bullockCart, scooter } from './small';

// Every vehicle of the city in the smooth looks Bunny chose (A.15f), built once and shared: one mesh
// each, which the vehicle material paints, dents and lights (vehicles/models.ts), and all their
// writing on one picture. On "low" graphics they have fewer corners, as the police vehicles do.

export const LOOKS = ['smallCar', 'familyCar', 'auto', 'bike', 'scooter', 'cityBus', 'expressBus', 'lorry', 'suv', 'bossSuv', 'bicycle', 'bullockCart', 'sportsCar', 'ambulance', 'officerCar', 'collectorCar'] as const;
export type LookId = (typeof LOOKS)[number];
export const isLook = (id: string): id is LookId => (LOOKS as readonly string[]).includes(id);

interface Plan {
  make: (k: Kit) => void;
  /** length in the game (m), nose to tail with bumpers, and how much wider than drawn */
  len: number;
  wide?: number;
  /** pixels for a metre of writing */
  sharp?: number;
  /** the light on the road under it at night */
  under?: number;
  /** where people sit (seat 0 drives, on the right), in the numbers of the drawing */
  seats: readonly V[];
}
const FOUR = (y: number, z: number, back: number): V[] => [[-0.38, y, z], [0.38, y, z], [-0.38, y, back], [0.38, y, back]];
const BUS: V[] = [[-0.68, 1.44, 3.55], [0.66, 1.38, 2.4], [-0.66, 1.38, 1.4], [0.66, 1.38, 1.4], [-0.66, 1.38, 0.4], [0.66, 1.38, 0.4], [-0.66, 1.38, -0.6], [0.66, 1.38, -1.6]];
const PLAN: Record<LookId, Plan> = {
  // A little bigger than its picture, so its collision box (the family car's) fits it.
  smallCar: { make: hatch, len: 4.05, seats: FOUR(0.54, 0.02, -0.75) },
  familyCar: { make: sedan, len: 4.3, seats: FOUR(0.5, 0, -0.75) },
  auto: { make: auto, len: 2.8, under: 0x00cfe8, seats: [[0, 0.74, 0.27], [-0.32, 0.78, -0.72], [0.32, 0.78, -0.72]] },
  bike: { make: bike, len: 2, under: 0xff7420, seats: [[0, 0.84, -0.24], [0, 0.94, -0.58]] },
  scooter: { make: scooter, len: 2, seats: [[0, 0.83, -0.24], [0, 0.85, -0.55]] },
  cityBus: { make: (k) => bus(k, CITY), len: 9.6, wide: 1.05, sharp: 190, seats: BUS },
  expressBus: { make: (k) => bus(k, EXPRESS), len: 9.6, wide: 1.05, under: 0x00cfe8, sharp: 190, seats: BUS },
  lorry: { make: lorry, len: 7.6, wide: 1.05, under: 0xffa020, sharp: 190, seats: [[-0.6, 1.4, 2.3], [0, 1.4, 2.3], [0.6, 1.4, 2.3]] },
  suv: { make: (k) => suv(k), len: 4.4, wide: 1.02, under: 0x00cfe8, seats: FOUR(0.95, 0.05, -0.85) },
  bossSuv: { make: (k) => suv(k, true), len: 4.4, wide: 1.02, under: 0xffa020, seats: FOUR(0.95, 0.05, -0.85) },
  bicycle: { make: bicycle, len: 1.95, seats: [[0, 0.95, -0.3]] },
  bullockCart: { make: bullockCart, len: 5, seats: [[0, 1.2, -0.42], [-0.38, 0.93, -1.2], [0.38, 0.93, -1.2]] },
  sportsCar: { make: sports, len: 4.59, under: 0xff2fa8, seats: [[-0.38, 0.6, -0.35], [0.38, 0.6, -0.35]] },
  ambulance: { make: ambulance, len: 5.15, wide: 1.03, sharp: 210, seats: [[-0.48, 1.0, 0.96], [0.48, 1.0, 0.96], [0, 1.0, -0.95]] },
  officerCar: { make: (k) => officerCar(k, 'GOVT OF KURNOOL'), len: 4.3, seats: FOUR(0.5, 0, -0.75) },
  collectorCar: { make: (k) => officerCar(k, 'COLLECTOR', true), len: 4.3, seats: FOUR(0.5, 0, -0.75) },
};

export interface LookShape {
  body: THREE.BufferGeometry;
  /** the ambulance's roof lamps: red on the left half of their little picture, white on the right */
  flash: THREE.BufferGeometry | null;
  seats: readonly V[];
  /** the light on the road under it at night, if it has one */
  under: THREE.Color | null;
  /** the lines it can show behind (`Kit.words`): how many, and how far apart on the picture */
  words: { count: number; step: number };
}
let made: { shapes: Record<LookId, LookShape>; sheet: Sheet } | null = null;

function garage(): NonNullable<typeof made> {
  if (made) return made;
  const sheet = new Sheet(1024, 1280), shapes = {} as Record<LookId, LookShape>;
  for (const id of LOOKS) {
    const p = PLAN[id], k = new Kit(sheet, policeFine(), p.sharp ?? 230);
    p.make(k);
    const body = k.body(), flash = k.flash(), box = body.boundingBox!, size = p.len / (box.max.z - box.min.z), wide = size * (p.wide ?? 1), up = -box.min.y * size, on = (-(box.max.z + box.min.z) / 2) * size;
    for (const g of [body, flash]) {
      g?.scale(wide, size, size).translate(0, up, on);
      g?.computeBoundingBox();
      g?.computeBoundingSphere();
    }
    shapes[id] = { body, flash, words: k.choice, under: p.under === undefined ? null : new THREE.Color(p.under), seats: p.seats.map(([x, y, z]): V => [x * wide, y * size + up, z * size + on]) };
  }
  return (made = { shapes, sheet });
}

export const lookShape = (id: LookId): LookShape => garage().shapes[id];
/** The picture with all their writing (null without a page, in the unit tests). */
export const lookWriting = (): THREE.Texture | null => garage().sheet.texture();
