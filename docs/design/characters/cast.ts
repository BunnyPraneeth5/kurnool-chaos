// The game's own people (src/people), wrapped for the two test pages.
import * as THREE from 'three';
import { DESIGNS, type Who } from '../../../src/people/designs';
import { Person } from '../../../src/people/figure';
import { detail } from '../../../src/people/shapes';

export type Act = 'stand' | 'walk' | 'run';
/** A shown hit takes this long, and lands at this share of it. */
export const HIT_TIME = 0.95, HIT_AT = 0.46;
const SPEED: Record<Act, number> = { stand: 0, walk: 1.35, run: 5 };

export class Actor {
  readonly group = new THREE.Group();
  readonly person: Person;
  speed = 0;
  hurtLater = false;
  constructor(who: Who) {
    this.person = new Person({ who }, true);
    this.group.name = this.person.name;
    this.group.add(this.person.mesh);
  }
  update(dt: number, act: Act): void {
    this.speed += (SPEED[act] - this.speed) * Math.min(1, dt * 6);
    this.person.motion.update(dt, { speed: this.speed });
  }
  hit(): void { this.person.motion.hit(undefined, undefined, false); }
  hurt(): void { this.person.motion.hurt(); }
}
export const setDetail = (k: number): void => { detail.k = k; };
export const cast = (): Actor[] => (Object.keys(DESIGNS) as Who[]).map((who) => new Actor(who));
