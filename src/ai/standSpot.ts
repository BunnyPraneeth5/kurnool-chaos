import type { CollisionWorld } from '../map/collision';
import type { RoadGraph } from './graph';

/** A place to stand beside the road near (x, z): off the road, with `room` metres free all round. */
export function standSpot(graph: RoadGraph, world: CollisionWorld, x: number, z: number, room: number, random: () => number, ok: (x: number, z: number) => boolean = () => true): { x: number; z: number } | null {
  const p = graph.nearest(x, z, 40);
  if (!p) return null;
  const road = graph.map.roads[graph.map.graph.edges[p.edge].road];
  if (road.lift || road.bridge) return null;
  const free = (fx: number, fz: number): boolean => !world.collide(fx, fz, 0.6, world.heightAt(fx, fz) + 0.3).hit;
  const out = road.width / 2 + 0.8 + room, first = random() * Math.PI * 2;
  for (let i = 0; i < 12; i++) {
    const a = first + (i * Math.PI) / 6, cx = p.x + Math.sin(a) * out, cz = p.z + Math.cos(a) * out;
    if (graph.roadAt(cx, cz, 0.4) || !ok(cx, cz) || !free(cx, cz)) continue;
    if ([0, 1, 2, 3].every((k) => free(cx + Math.sin((k * Math.PI) / 2) * room, cz + Math.cos((k * Math.PI) / 2) * room))) return { x: cx, z: cz };
  }
  return null;
}
