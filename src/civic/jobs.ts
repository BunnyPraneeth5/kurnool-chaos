import type { Clip } from '../people/crowd';
import type { Who } from '../people/designs';
import type { CollisionWorld } from '../map/collision';
import { groundY } from '../map/terrain';
import type { MapData } from '../map/types';
import { fromPlot } from '../police/sites';
import { onCampus } from './campusLand';
import { civicOf } from './plans';

// What the people at the public buildings do all day (Bunny, 2027-01-02: "real people doing the task").
// Each one has stops: a place, what they do there and for how long, and they walk from one to the next.
// src/ai/pedestrians.ts moves and draws them, so they run away and fall like everybody in the street.
// Only on this phone: friends see their own.

/** A place where somebody does something for a while. */
export interface Stop { x: number; z: number; a: number; acts: readonly Clip[]; /** seconds, at least and at most; 0: goes straight on */ stay: readonly [number, number] }
export interface Spot { who: Who; x: number; z: number; a: number; kind: Kind }
type Kind = 'sells' | 'guards' | 'plays' | 'waits' | 'talks' | 'walks' | 'queues' | 'game';

/** People this close (m) talk to each other; that many make a queue. */
const TALK_M = 1.9, QUEUE = 4;
/** How far somebody goes on an errand (m), and how many places are tried. */
const NEAR_M = 7, FAR_M = 42, TRIES = 14;
/** Room somebody needs on the way (m), a look this often, and the highest step. */
const BODY_M = 0.4, LOOK_M = 0.6, STEP_M = 0.45;

const sells = (w: Who): boolean => w === 'teaSeller' || w === 'shopkeeper';
const spots = new WeakMap<MapData, Spot[]>();

/** Everybody at the public buildings, and the kind of work they have. */
export function spotsOf(map: MapData): Spot[] {
  let out = spots.get(map);
  if (out) return out;
  out = civicOf(map).flatMap(({ site, people }) => people.map(({ look, x, z, turn }): Spot => {
    const [X, Z] = fromPlot(site, x, z);
    return { who: look.who, x: X, z: Z, a: site.a + turn, kind: site.id === 'sportsGround' && look.who === 'student' ? 'game' : 'walks' };
  }));
  for (const s of out) {
    if (s.kind === 'game') continue;
    const near = out.filter((o) => o !== s && !sells(o.who) && Math.hypot(o.x - s.x, o.z - s.z) < TALK_M);
    const row = out.filter((o) => o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 5 && Math.abs(Math.cos(o.a - s.a)) > 0.99);
    s.kind = sells(s.who) ? 'sells' : s.who === 'constable' ? 'guards' : s.who === 'kid' ? 'plays' : s.who === 'driver' ? 'waits' : row.length >= QUEUE ? 'queues' : near.length ? 'talks' : 'walks';
    if (s.kind === 'talks' || (s.kind === 'waits' && near.length)) s.a = Math.atan2(near[0].x - s.x, near[0].z - s.z); // they look at each other
  }
  spots.set(map, out);
  return out;
}

/** Can somebody walk straight from here to there? Never over a city road. */
export function clearWalk(world: CollisionWorld, onRoad: (x: number, z: number) => boolean, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / LOOK_M));
  let y = groundY(a.x, a.z);
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, up = world.heightAt(x, z, y);
    if (Math.abs(up - y) > STEP_M && i) return false;
    y = up;
    if (world.collide(x, z, BODY_M, y + 0.3).hit || (onRoad(x, z) && !onCampus(x, z))) return false;
  }
  return true;
}

/** What they do, worked out when you first come near. */
export function stopsOf(s: Spot, all: readonly Spot[], world: CollisionWorld, onRoad: (x: number, z: number) => boolean, rnd: () => number = Math.random): Stop[] {
  const home = (acts: readonly Clip[], from: number, to: number): Stop => ({ x: s.x, z: s.z, a: s.a, acts, stay: [from, to] });
  /** Another place to go, as far as this, reached in a straight line. */
  const round = (from: { x: number; z: number }, lo: number, hi: number): { x: number; z: number; a: number } | null => {
    for (let i = 0; i < TRIES; i++) {
      const h = rnd() * Math.PI * 2, d = lo + rnd() * (hi - lo), to = { x: from.x + Math.sin(h) * d, z: from.z + Math.cos(h) * d, a: h };
      if (clearWalk(world, onRoad, from, to)) return to;
    }
    return null;
  };
  switch (s.kind) {
    case 'sells': return [home(['serve', 'serve', 'talk'], 1e9, 1e9)];
    case 'queues': return [home(['stand', 'phone', 'talk'], 1e9, 1e9)];
    case 'game': return [home(['stand'], 1e9, 1e9)];
    case 'guards': {
      const to = round(s, 4, 9);
      return to ? [home(['stand', 'talk'], 6, 14), { ...to, acts: ['stand'], stay: [3, 7] }] : [home(['stand', 'talk'], 1e9, 1e9)];
    }
    case 'plays': {
      const out: Stop[] = [home(['stand'], 0.3, 1.5)];
      for (let i = 0; i < 4; i++) { const to = round(out[out.length - 1], 3, 7); if (to && clearWalk(world, onRoad, to, s)) out.push({ ...to, acts: ['stand'], stay: [0, 0.6] }); }
      return out;
    }
    case 'waits': {
      const to = round(s, 2, 5);
      return to ? [home(['talk', 'phone', 'stand'], 12, 26), { ...to, acts: ['phone', 'stand'], stay: [5, 11] }] : [home(['talk', 'phone', 'stand'], 1e9, 1e9)];
    }
    default: {
      // An errand: to somebody they can walk to, or anywhere near.
      const first: readonly Clip[] = s.kind === 'talks' ? ['talk', 'stand', 'talk'] : ['phone', 'stand'], long = s.kind === 'talks' ? [12, 30] : [3, 8];
      const near = all.filter((o) => { const d = Math.hypot(o.x - s.x, o.z - s.z); return o !== s && o.kind !== 'game' && o.kind !== 'plays' && d > NEAR_M && d < FAR_M; });
      for (let i = 0; i < TRIES && near.length; i++) {
        const o = near.splice(Math.floor(rnd() * near.length), 1)[0], d = Math.hypot(o.x - s.x, o.z - s.z), k = (d - 1.3) / d, to = { x: s.x + (o.x - s.x) * k, z: s.z + (o.z - s.z) * k };
        if (clearWalk(world, onRoad, s, to)) return [home(first, long[0], long[1]), { ...to, a: Math.atan2(o.x - to.x, o.z - to.z), acts: ['talk', 'stand'], stay: [5, 12] }];
      }
      const to = round(s, 6, 20) ?? round(s, 2, 5);
      return to ? [home(first, long[0], long[1]), { ...to, acts: ['phone', 'stand'], stay: [3, 8] }] : [home(first, 1e9, 1e9)];
    }
  }
}
