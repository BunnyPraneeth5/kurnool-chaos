// Who plays whom in the game. Everything chosen by a number is the same on every screen in a room.
import * as THREE from 'three';
import type { VehicleType } from '../vehicles/params';
import { Person, playerLook, seated, shapesOf, type Look } from './figure';

/** The police on foot, by what they are (the number travels to friends). */
export type OfficerKind = 'constable' | 'inspector' | 'black';
export const OFFICER_KINDS: readonly OfficerKind[] = ['constable', 'inspector', 'black'];
const OFFICERS: Record<OfficerKind, Look> = {
  constable: { who: 'constable', dress: { armed: true } },
  inspector: { who: 'inspector', dress: { armed: true } },
  black: { who: 'commando', dress: { armed: true, helmet: true } },
};
export const officerLook = (kind: OfficerKind): Look => OFFICERS[kind];
/** On the police bike: the constable in a white helmet. */
export const POLICE_RIDER: Look = { who: 'constable', dress: { armed: true, helmet: true } };
export const GANG_LOOK: Look = { who: 'gangMan', dress: { armed: true } };
export const BOSS_LOOK: Look = { who: 'boss', dress: { armed: true } };

/** Drivers in traffic, by their vehicle: khaki shirts in autos and on carts, bike riders by its colour. */
const RIDERS: readonly Look[] = [
  { who: 'player', dress: { shirt: 0x6c7a99, trousers: 0x4a4038, skin: 0x9a6442, shaved: true, armed: true } },
  { who: 'player', dress: { shirt: 0xb4512e, trousers: 0x2c3440, skin: 0xa8704a, armed: true } },
  { who: 'player', dress: { shirt: 0xd8cfb8, trousers: 0x5a4a3a, skin: 0x7c4c30, shaved: true, armed: true } },
];
export const AUTO_DRIVER: Look = { who: 'driver' };
const CART: Look = { who: 'driver', dress: {} };
export const riderLook = (colour: number, type: VehicleType): Look =>
  type === 'bullockCart' ? CART : type === 'auto' ? AUTO_DRIVER : RIDERS[colour % RIDERS.length];
/** People on the back of a bike or in an auto. */
const PASSENGERS: readonly Look[] = [{ who: 'student' }, RIDERS[1], { who: 'doctor' }, RIDERS[2]];
export const passengerLook = (k: number): Look => PASSENGERS[k % PASSENGERS.length];

export const DELIVERY_LOOK = playerLook(0xffd21f);
/** Who opens the door for a meal. */
const CUSTOMERS: readonly Look[] = [{ who: 'shopkeeper' }, { who: 'student' }, { who: 'uncle' }];
export const customerLook = (k: number): Look => CUSTOMERS[k % CUSTOMERS.length];
export const THIEF: Look = { who: 'thief' };

/**
 * People on the footpaths, by the look code (0 to 9) sent over the network. No child among them:
 * Bunny has not decided yet whether children walk about in the game.
 */
export const STREET: readonly Look[] = [
  { who: 'driver' },
  { who: 'aunty' },
  { who: 'uncle' },
  { who: 'student' },
  { who: 'player', dress: { shirt: 0xd86c33, trousers: 0x3a3430, skin: 0xac7453, shaved: true } },
  { who: 'grandmother' },
  { who: 'doctor' },
  { who: 'shopkeeper' },
  { who: 'teaSeller' },
  { who: 'aunty', dress: { saree: 0x2f7f86, gold: 0xe6c26a, blouse: 0xb3482c, skin: 0x9a6442 } },
];

/** Builds every person the game shows by itself, a few at a time, so nobody is built in the middle of play. */
export function peopleToBuild(): (() => void)[] {
  return [
    ...[...STREET, ...OFFICER_KINDS.map(officerLook), GANG_LOOK, BOSS_LOOK, ...CUSTOMERS].map((l) => () => void shapesOf(l)),
    ...RIDERS.map((l) => () => { seated(l, 'driver'); seated(l, 'cycle'); }),
    () => void seated(DELIVERY_LOOK, 'driver'),
    () => void seated(CART, 'cabin'),
    () => void seated(POLICE_RIDER, 'driver'),
    () => { seated(OFFICERS.constable, 'cabin'); seated(OFFICERS.inspector, 'cabin'); },
    ...PASSENGERS.map((l) => () => { seated(l, 'pillion'); seated(l, 'low cabin'); }),
  ];
}

/** Drawn under the ground for two frames, so the graphics chip knows every kind of person before play. */
export function peopleWarmup(): THREE.Object3D {
  const group = new THREE.Group(), red = new Person(officerLook('inspector')), sit = seated(DELIVERY_LOOK, 'driver');
  red.setRed(true);
  group.name = 'people warm-up';
  group.position.y = -200;
  group.add(new Person(officerLook('constable')).mesh, red.mesh, sit);
  group.traverse((o) => { o.frustumCulled = false; });
  let frames = 0;
  sit.onAfterRender = () => { if (++frames >= 2) group.removeFromParent(); };
  return group;
}
