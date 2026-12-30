import { Agent } from '../ai/agent';
import { RoadDriver } from '../ai/roadDriver';
import type { CollisionWorld } from '../map/collision';
import type { Pt } from '../map/types';
import type { Bumper } from '../vehicles/hull';
import type { VehicleType } from '../vehicles/params';
import type { RoadGraph } from '../ai/graph';
import { leftOf, roadWay } from './rules';

/** How far beside you he drives, from middle to middle. */
const BESIDE_M = 2.8;

/** The racer who pulls up beside you (task A.7c): drives a line, or comes alongside. */
export class Rival extends RoadDriver {
  constructor(world: CollisionWorld, type: VehicleType, colour: number, ci: number, nid: number, x: number, z: number, heading: number) {
    super(new Agent(type, colour, x, z, heading, world.heightAt(x, z)), world, true);
    this.car.nid = nid;
    this.car.ci = ci;
    this.car.settle(world);
  }

  /** Drive this road line, on the left of it. */
  follow(line: readonly Pt[]): void {
    this.lane = 0;
    this.car.path = leftOf(line, 1.6).slice(1);
  }

  /** Come up from behind over the ground you just drove, a little to your right. */
  tail(trail: readonly Pt[]): void {
    this.lane = BESIDE_M;
    this.car.path = [...trail];
  }

  /** On your right, or on your left when a divider or a wall is there. */
  pickSide(you: { x: number; z: number; a: number; y: number }): void {
    const free = (s: number): boolean => !this.world.collide(you.x - Math.cos(you.a) * s, you.z + Math.sin(you.a) * s, 1, you.y + 0.3).hit;
    if (!free(this.lane) && free(-this.lane)) this.lane = -this.lane;
  }

  /** Off he goes, to somewhere in the city. */
  leave(graph: RoadGraph, x: number, z: number): void {
    const way = roadWay(graph, this.car.px, this.car.pz, x, z);
    if (way) this.follow(way);
  }

  /** You drove on: one more point. */
  add(p: Pt): void {
    this.car.path.push(p);
  }

  drive(dt: number, want: number, solids: readonly Bumper[]): void {
    this.step(dt, want, solids, () => false);
  }
}
