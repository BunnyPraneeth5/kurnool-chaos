import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, Sheet, type V } from './kit';
import { armouredVan, barricade, blackSuv, cone, policeBike, policeJeep, vanDoors } from './vehicles';

// Every police vehicle of the stars (A.15b), built once and shared: a body the vehicle material can
// paint, dent and light like any other, and the red and blue lamps as a second small mesh.

export type PoliceBody = 'policeBike' | 'policeJeep' | 'blackSuv' | 'policeVan' | 'policeVanOpen';
export const POLICE_BODIES: readonly PoliceBody[] = ['policeBike', 'policeJeep', 'blackSuv', 'policeVan', 'policeVanOpen'];
export const isPoliceBody = (id: string): id is PoliceBody => (POLICE_BODIES as readonly string[]).includes(id);

/** Drawn a little smaller than in the pictures where the game's own vehicle of that kind is shorter. */
const SIZE: Record<PoliceBody, number> = { policeBike: 0.95, policeJeep: 1, blackSuv: 0.9, policeVan: 1, policeVanOpen: 1 };
/** Where people sit (seat 0 drives, on the right), in the size drawn. */
export const POLICE_SEATS: Record<PoliceBody, readonly V[]> = {
  policeBike: [[0, 0.79, -0.26], [0, 0.85, -0.52]],
  policeJeep: [[-0.4, 0.84, -0.06], [0.4, 0.84, -0.06], [-0.4, 1.02, -0.95], [0.4, 1.02, -0.95]],
  blackSuv: [[-0.4, 0.75, 0.1], [0.4, 0.75, 0.1], [-0.4, 0.75, -0.75], [0.4, 0.75, -0.75]],
  policeVan: [[-0.5, 1.2, 1.1], [0, 1.2, 1.1], [0.5, 1.2, 1.1]],
  policeVanOpen: [[-0.5, 1.2, 1.1], [0, 1.2, 1.1], [0.5, 1.2, 1.1]],
};

export interface Shape {
  body: THREE.BufferGeometry;
  flash: THREE.BufferGeometry | null;
}
interface Fleet {
  shapes: Record<PoliceBody, Shape>;
  /** the STOP board and its cones, set beside a parked vehicle at a roadblock */
  stop: Shape;
  sheet: Sheet;
}

let fine = true;
let made: Fleet | null = null;

/** Fewer corners for phones. Before the first one is built. */
export function setPoliceDetail(level: 'low' | 'high'): void {
  if (made && fine !== (level === 'high')) throw new Error('Police vehicles: their detail is set after they were built');
  fine = level === 'high';
}

/** Is everything drawn in full detail? */
export const policeFine = (): boolean => fine;

function fleet(): Fleet {
  if (made) return made;
  const sheet = new Sheet(1024, 1024);
  const build = (size: number, make: (k: Kit) => void): Shape => {
    const k = new Kit(sheet, fine, 270);
    make(k);
    const s = { body: k.body(), flash: k.flash() };
    for (const g of [s.body, s.flash]) g?.scale(size, size, size);
    return s;
  };
  const van = build(SIZE.policeVan, armouredVan);
  const withDoors = (open: boolean): Shape => {
    const doors = build(SIZE.policeVan, (k) => vanDoors(k, open)), body = mergeGeometries([van.body, doors.body]);
    if (!body) throw new Error('Could not put the van together');
    doors.body.dispose();
    return { body, flash: van.flash };
  };
  const shapes: Record<PoliceBody, Shape> = {
    policeBike: build(SIZE.policeBike, policeBike),
    policeJeep: build(SIZE.policeJeep, policeJeep),
    blackSuv: build(SIZE.blackSuv, blackSuv),
    policeVan: withDoors(false),
    policeVanOpen: withDoors(true),
  };
  van.body.dispose();
  const stop = build(1, (k) => {
    barricade(k);
    cone(k, 1.55, 0.5);
    cone(k, -1.55, 0.5);
  });
  for (const s of [...Object.values(shapes), stop]) for (const g of [s.body, s.flash]) {
    g?.computeBoundingBox();
    g?.computeBoundingSphere();
  }
  return (made = { shapes, stop, sheet });
}

export const policeShape = (id: PoliceBody): Shape => fleet().shapes[id];
export const stopShape = (): Shape => fleet().stop;
/** The picture with all the writing (null without a page, in the unit tests). */
export const policeWriting = (): THREE.Texture | null => fleet().sheet.texture();
