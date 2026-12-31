// The vehicles as the game draws them (src/vehicles/looks), from all round. ?low for the phone version.
import * as THREE from 'three';
import { setPoliceDetail } from '../../../src/police/fleet';
import { buildVehicleMesh, seatedFigure, setDamageLook, setRider, setVehicleLamps, type BodyId } from '../../../src/vehicles/models';
import type { VehicleType } from '../../../src/vehicles/params';
import { place, save, sheet, shots, take } from './stage';

if (new URLSearchParams(location.search).has('low')) setPoliceDetail('low');
const ALL: [string, string, VehicleType, number, number, number, BodyId?][] = [['auto', 'Auto', 'auto', 0xf2c230, 2.8, 2], ['bike', 'Bike', 'bike', 0xd13b32, 2, 1.9], ['scooter', 'Scooter', 'bike', 0x1e8f4e, 2, 1.9, 'scooter'], ['bicycle', 'Bicycle', 'bicycle', 0x337986, 1.95, 1.9], ['small', 'Small car', 'car', 0xe4573d, 4.05, 1.6], ['family', 'Family car', 'car', 0x3d8fd6, 4.3, 1.5], ['suv', 'SUV', 'suv', 0x24252b, 4.4, 2], ['boss', 'Boss SUV', 'suv', 0xffffff, 4.4, 2], ['sports', 'Sports car', 'sports', 0xf2b33d, 4.6, 1.3], ['ambulance', 'Ambulance', 'ambulance', 0xf5f7fa, 5.15, 2.6], ['bus', 'City bus', 'bus', 0xc7392f, 9.6, 3.1], ['express', 'Express bus', 'bus', 0x2f7d5a, 9.6, 3.5], ['lorry', 'Lorry', 'lorry', 0xe0762c, 7.6, 3.1], ['cart', 'Bullock cart', 'bullockCart', 0xffffff, 5, 2.2]];
const make = (id: string, hp = 100): THREE.Object3D => {
  const [, , type, tint, , , model] = ALL.find((a) => a[0] === id)!, m = buildVehicleMesh(type, tint, false, model);
  setRider(m, 0xf2b920);
  if (type === 'auto' || type === 'bullockCart') for (const s of [1, 2]) m.add(seatedFigure(type, s, s === 1 ? 0x3d8fd6 : 0xe4573d));
  if (type === 'bike' && !model) m.add(seatedFigure(type, 1, 0x3d8fd6));
  if (hp < 100) setDamageLook(m, hp);
  m.traverse((o) => { o.castShadow = true; });
  return m;
};
for (const [id, , , , long, high] of ALL) for (const [name, turn, up, hp] of [['', 0.72, 0.26, 100], ['-back', Math.PI - 0.72, 0.26, 100], ['-side', Math.PI / 2, 0.12, 100], ['-front', 0, 0.12, 100], ['-hurt', 0.72, 0.26, 10]] as const) {
  const f = Math.max(long * 1.62, high * 2.75);
  shots[id + name] = { eye: [0, f * up, f], look: [0, high * 0.42, 0], size: f * 0.8, put: () => [place(make(id, hp), 0, 0, turn)] };
}
shots.street = { eye: [2.5, 5.2, 30], look: [0.4, 1.9, 0], size: 24, fov: 26, street: true, put: () => [place(make('bus'), -7.6, -2.6, -0.62), place(make('lorry'), 2.6, -3.4, 0.7), place(make('cart'), 8.2, 2.6, 0.95), place(make('ambulance'), -3.2, 2.4, 0.62), place(make('auto'), 1.2, 3.2, 0.4), place(make('small'), 4.6, 4.6, -0.6), place(make('sports'), -7, 4.4, 0.7), place(make('bike'), -0.9, 5.4, 0.4)] };
Object.assign(window, { __take: take, __save: save, __lamps: setVehicleLamps, __all: (from: number, to: number, ways = ['', '-back', '-side', '-front']) => sheet(ALL.slice(from, to).flatMap(([id, n]) => ways.map((w): [string, string] => [id + w, w ? '' : n])), ways.length, 'In the game', 1), __street: (night: boolean) => sheet([['street', '', night]], 1, '') });
take('street');
