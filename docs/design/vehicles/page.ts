// Pictures of the vehicle samples. ?view=auto, auto-back, car ...
import * as THREE from 'three';
import { GARAGE_SIZE, garageGeometry, garageMaterial, type GarageId } from '../../../src/assets/garageVehicles';
import type { Look } from '../../../src/people/figure';
import { officer, sit, type Stand } from '../police/officers';
import { auto, bicycle, bike, bullockCart, scooter } from './small';
import { ambulance, hatch, sedan, sports, suv } from './cars';
import { CITY, EXPRESS, bus, lorry } from './big';
import { place, save, sheet, shot, shots, take, type Shot } from './stage';

const TURN = 0.72;
/** The vehicles in the game now, for "before". */
const NOW: [GarageId, string][] = [['auto', 'Auto'], ['scooter', 'Scooter'], ['streetfighter', 'Bike'], ['bicycle', 'Bicycle'], ['familyCar', 'Car'], ['bossSuv', 'SUV'], ['driftCoupe', 'Sports car'], ['ambulance', 'Ambulance'], ['cityBus', 'City bus'], ['expressBus', 'Express bus'], ['lorry', 'Lorry'], ['bullockCart', 'Bullock cart']];
const far = (id: GarageId): number => Math.max(GARAGE_SIZE[id].len * 1.62, GARAGE_SIZE[id].h * 2.75);
for (const [id] of NOW) {
  const f = far(id);
  shots[`now-${id}`] = { eye: [0, f * 0.26, f], look: [0, GARAGE_SIZE[id].h * 0.5, 0], size: f * 0.8, put: () => { const m = new THREE.Mesh(garageGeometry(id), garageMaterial); m.castShadow = m.receiveShadow = true; return [place(m, 0, 0, TURN)]; } };
}
type Ride = [Look, 'driver' | 'cycle' | 'pillion' | 'cabin'];
const with_ = (g: THREE.Group, ...who: (Ride | null)[]): THREE.Group => { who.forEach((r, i) => r && sit(g, i, ...r)); return g; };
/** The new ones, with somebody on those you can see into. */
export const NEW: Record<string, { name: string; long: number; high: number; make: () => THREE.Group }> = {
  auto: { name: 'Auto', long: 2.9, high: 2, make: () => with_(auto(), [{ who: 'driver' }, 'cabin'], [{ who: 'aunty' }, 'cabin'], [{ who: 'student' }, 'cabin']) },
  bike: { name: 'Bike', long: 2.05, high: 2.05, make: () => with_(bike(), [{ who: 'player' }, 'driver'], [{ who: 'student' }, 'pillion']) },
  scooter: { name: 'Scooter', long: 1.85, high: 1.85, make: () => with_(scooter(), [{ who: 'player', dress: { shirt: 0xf2b920, armed: true } }, 'driver']) },
  bicycle: { name: 'Bicycle', long: 1.95, high: 1.95, make: () => with_(bicycle(), [{ who: 'uncle' }, 'cycle']) },
  hatch: { name: 'Small car', long: 3.7, high: 1.5, make: () => hatch() },
  sedan: { name: 'Family car', long: 4.3, high: 1.5, make: () => sedan() },
  suv: { name: 'SUV', long: 4.6, high: 2, make: () => suv() },
  sports: { name: 'Sports car', long: 4.5, high: 1.3, make: () => sports() },
  ambulance: { name: 'Ambulance', long: 5.1, high: 2.6, make: ambulance },
  bus: { name: 'City bus', long: 9.6, high: 3.1, make: () => bus(CITY) },
  express: { name: 'Express bus', long: 9.6, high: 3.5, make: () => bus(EXPRESS) },
  lorry: { name: 'Lorry', long: 7.7, high: 3.1, make: () => lorry() },
  cart: { name: 'Bullock cart', long: 5, high: 2.2, make: () => with_(bullockCart(), [{ who: 'uncle' }, 'cabin']) },
};
for (const [id, v] of Object.entries(NEW)) {
  const f = Math.max(v.long * 1.62, v.high * 2.75), at = (turn: number, up = 0.26) => ({ eye: [0, f * up, f] as [number, number, number], look: [0, v.high * 0.4, 0] as [number, number, number], size: f * 0.8, put: () => [place(v.make(), 0, 0, turn)] });
  shots[id] = at(TURN);
  shots[`${id}-back`] = at(Math.PI - TURN);
  shots[`${id}-left`] = at(-TURN);
  shots[`${id}-side`] = at(Math.PI / 2, 0.12);
  shots[`${id}-front`] = at(0, 0.12);
}
const stand = (look: Look, x: number, z: number, turn = 0, doing?: Stand['doing'], beat = 0): THREE.Group => officer({ look, x, z, turn, doing, beat });
Object.assign(shots, {
  small: { eye: [1.2, 2.5, 15], look: [0.1, 1.35, 0], size: 12, fov: 20, street: true, put: () => [place(NEW.auto.make(), -3.1, -0.3, 0.68), place(NEW.bike.make(), -0.35, 1.0, 0.55), place(NEW.scooter.make(), 1.75, 0.5, 0.35), place(NEW.bicycle.make(), 3.9, 1.0, -0.5), place(auto(0x2f9e5b, 0xf7c21e), 3.9, -4.2, -0.9)] },
  cars: { eye: [1.5, 3.6, 19], look: [0.4, 1.35, 0], size: 16, fov: 21.5, street: true, put: () => [place(hatch(), -4.6, 0.6, 0.62), place(sedan(), -0.9, -2.0, 0.5), place(sports(), 1.6, 2.4, 0.72), place(suv(), 5.3, -0.8, -0.5), stand({ who: 'boss' }, 2.7, -1.4, 0.05), stand({ who: 'student' }, -2.2, 1.7, 0.2)] },
  big: { eye: [2.5, 5.2, 29], look: [0.4, 2.1, 0], size: 24, fov: 22.5, street: true, put: () => [place(bus(CITY), -5.6, -2.2, -0.62), place(lorry(), 3.4, -2.6, 0.7), place(NEW.cart.make(), 6.6, 3.7, 0.95), place(ambulance(), -0.9, 3.4, 0.62), stand({ who: 'aunty' }, -4.6, 3.6, -0.3), stand({ who: 'uncle' }, -5.6, 3.9, 0.1)] },
  night: { eye: [2, 3.4, 23], look: [0.2, 1.9, 0], size: 20, fov: 23.5, street: true, put: () => [place(bus(EXPRESS), -5.4, -2.6, 0.7), place(NEW.auto.make(), 0.4, 1.6, 0.35), place(ambulance(), 5.2, -1.6, -0.45), place(sports(0x3d8fd6), -3.6, 3.0, 0.5), place(NEW.bike.make(), 2.9, 3.0, -0.2)] },
} satisfies Record<string, Shot>);
const HUES: [string, string, () => THREE.Group][] = [['auto', 'Auto, yellow', () => auto()], ['auto', 'Auto, green', () => auto(0x2f9e5b, 0xf7c21e)], ['bike', 'Bike, black', () => bike(0x2b2f38)], ['bike', 'Bike, blue', () => bike(0x2c66c4)], ['hatch', 'Small car, white', () => hatch(0xeeeae0)], ['hatch', 'Small car, green', () => hatch(0x49b08c)], ['sedan', 'Family car, silver', () => sedan(0xb4bac2)], ['sedan', 'Family car, maroon', () => sedan(0x8a2a33)], ['suv', 'SUV, black', () => suv(0x24252b)], ['suv', 'SUV, blue', () => suv(0x2a3a66)], ['sports', 'Sports car, red', () => sports(0xe4573d)], ['lorry', 'Lorry, blue', () => lorry(0x2d74b8)]];
HUES.forEach(([id, , make], i) => { shots[`hue-${i}`] = { ...shots[id], put: () => [place(make(), 0, 0, TURN)] }; });
const PAIRS: [GarageId, string, string][] = [['auto', 'auto', 'Auto'], ['familyCar', 'sedan', 'Car'], ['streetfighter', 'bike', 'Bike'], ['bossSuv', 'suv', 'SUV'], ['scooter', 'scooter', 'Scooter'], ['driftCoupe', 'sports', 'Sports car'], ['bicycle', 'bicycle', 'Bicycle'], ['ambulance', 'ambulance', 'Ambulance'], ['cityBus', 'bus', 'Bus'], ['lorry', 'lorry', 'Lorry'], ['expressBus', 'express', 'Express bus'], ['bullockCart', 'cart', 'Bullock cart']];
const ids = Object.keys(NEW);
const pictures: Record<string, () => HTMLCanvasElement> = {
  '1-small-ones': () => shot('small', 'Auto, bike, scooter, bicycle', 'You see everybody who rides'),
  '2-cars': () => shot('cars', 'Cars', 'Small car, family car, sports car, SUV'),
  '3-big-ones': () => shot('big', 'Bus, lorry, ambulance, bullock cart'),
  '4-night': () => shot('night', 'At night', '', true),
  '5-all-new': () => sheet([...ids.map((id): [string, string] => [id, NEW[id].name]), ['hue-1', 'Auto, green'], ['hue-8', 'SUV, black'], ['hue-11', 'Lorry, blue']], 4, 'All the new ones', 0.95),
  '6-from-behind': () => sheet([...ids, 'bus', 'lorry', 'ambulance'].map((id, i): [string, string] => (i < ids.length ? [`${id}-back`, NEW[id].name] : [`${id}-left`, `${NEW[id].name}, left side`])), 4, 'From behind and from the left', 0.95),
  '7-before-and-new': () => sheet(PAIRS.flatMap(([old, id, name]) => [[`now-${old}`, `${name}: today`], [id, `${name}: new`]] as [string, string][]), 4, 'Today and new', 0.95),
  '8-colours': () => sheet(HUES.map(([, name], i) => [`hue-${i}`, name]), 4, 'More colours', 0.95),
};
Object.assign(window, { __pictures: pictures, __four: (...ids: string[]) => sheet(ids.flatMap((id) => [[id, NEW[id].name], [`${id}-back`, ''], [`${id}-side`, ''], [`${id}-front`, '']] as [string, string][]), 4, ids.join(' '), 1), __tris: () => Object.entries(NEW).map(([id, v]) => { const g = v.make(); return [id, g.userData.tris]; }), __take: take, __shot: shot, __sheet: sheet, __save: save, __shots: shots, __now: () => sheet(NOW.map(([id, name]) => [`now-${id}`, name]), 4, 'In the game today', 0.95) });
take(new URLSearchParams(location.search).get('view') ?? 'now-auto');
