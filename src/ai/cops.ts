import type * as THREE from 'three';
import type { CollisionWorld } from '../map/collision';
import type { Pt } from '../map/types';
import { dropBoard, setCopLook } from '../police/look';
import type { VehicleType } from '../vehicles/params';
import { Agent, angDiff } from './agent';
import { stats } from '../ui/stats';
import { sound } from '../audio/sound';
import { pointAlong, type RoadGraph } from './graph';
import { LADDER, MAX_HEAT, SIGHT_M, coolSeconds, type Rung } from './ladder';

// Cops and heat (TASKS 5.3), ported from the demo onto the road graph. Heat 1 to 3 brings
// that many cops. They spawn on the roads 140 to 320 m away, follow the shortest road path
// to you (re-planned about once a second, so dead ends do not trap them), and drive straight
// at you when they can see you within 30 m (H.9: at 3 stars they aim ahead of you and ram;
// and a roadblock appears on the road ahead; in narrow lanes some come on bikes). Stop near a cop for 2.2 s and you are busted;
// stay 45 m clear of every cop for 7 s and the heat drops a star (new heat first gives
// the cops 12 s to get to you, or they would give up while still driving over). Softened on
// 2026-12-04 (Bunny: cops too strong): slower, slower to bust, quicker to give up. Local to each player.
//
// F.9 (design: docs/design/free-roam.md section 7): five stars, a ladder. 1 star is one bike
// cop; at 2 a jeep joins; at 3 roadblocks and ramming start. A.15b (Bunny, 2026-12-31): at 4 the
// usual police leave it to the black team: one black SUV stays behind you, the other comes in
// from a side road ahead; at 5 their armoured van too, slow and strong. Escaping is a skill: the stars only cool while
// no chasing cop can see you (break their line of sight) and none is close (hide), and losing
// them all pays a bonus for the highest star you reached (game.ts).

export { MAX_HEAT, LADDER, SIGHT_M, coolSeconds, type Rung };
const SIGHT_EVERY_S = 0.3;
const SPAWN_MIN = 140;
const SPAWN_MAX = 320;
const DIRECT_M = 30;
const BUST_M = 5.5;
const BUST_SPEED = 3;
const BUST_S = 2.2;
const COOL_M = 35;
const SEARCH_S = 12; // after new heat, cops get this long to reach you before it can cool
const REPLAN_S = 1;
const TOP = 22; // m/s (about 80 km/h: a fast car gets away)
const COP_COLOUR = 0xf4f1ea;
const LEAD_MAX_S = 1.5; // 3+ stars: aim this far ahead of you at most
const RAM_SPEED = 16; // 3+ stars: keep pushing when close instead of slowing
const BLOCK_AHEAD_M = 160; // 3+ stars: roadblock this far ahead on your road
const BLOCK_LIFE_S = 45;
const CUT_S = 4.5; // the SUV that cuts in aims this many seconds ahead of you, from this far off
const CUT_FROM_M = 35;
const BOX_M = 24; // ... and this close in front of you it brakes
const WAIT_M = 90; // (there already, it waits for you from this far)
const TAIL_M = 45; // the other one goes this much faster while it is further behind than this
const TAIL_SPEED = 1.2;
const CUT_LOST_M = 130; // left this far behind, it tries again from ahead, at most this often (s)
const CUT_AGAIN_S = 10;
const VAN_SPEED = 0.7; // the armoured van next to the others
const VAN_NEAR_M = 150; // no second van this close
const LEAVE_M = 300; // police who leave it to others drive off towards a place this far away
const LEFT_M = 110; // ... and are gone from this far
const NARROW_W = 7; // roads this narrow or less bring bike cops

/** Looking for you where a crime was reported (you had left): this long, and they know you from this close. */
const LOOK_S = 45;
const SPOT_M = 40;
/** They stop this close to the place, and never turn up this close to you. */
const LOOK_STOP_M = 8;
const LOOK_AWAY_M = 70;
/** The way there by road is at most this long (he does about 20 m/s), if a few tries find one. */
const LOOK_ROAD_M = 500;
const LOOK_TRIES = 20;

/** spotted: a searching cop found you; gaveup: they did not. */
export type CopEvent = 'busted' | 'lost' | 'cooler' | 'spotted' | 'gaveup';

export class Cop extends Agent {
  replan = 0;
  /** part of a roadblock: parked across the road, does not chase */
  block = false;
  /** stopped while its officer chases you on foot (task M.11) */
  hold = false;
  age = 0;
  /** leaving it to others (the black team, or back from them): where it drives to */
  leaving: Target | null = null;
  /** the black SUV that comes in from the side */
  cut = false;

  /** Its officers got out, or are back in. */
  men(out: boolean): void {
    this.hold = out;
    this.people = out ? 1 : 0; // (friends see it from this)
    setCopLook(this.mesh, this.block, out);
  }
}

/** Where the player is going: position, heading, speed. */
export interface Target {
  x: number;
  z: number;
  a: number;
  speed: number;
  /** on a bicycle (F.7): the cops only notice you from right beside you */
  quiet?: boolean;
  /** safe at the villas: cops lose you, so the stars cool */
  home?: boolean;
}

/** Where to send them; with the way you are going, if you are. */
type Place = { x: number; z: number; a?: number; speed?: number };

/** A cop this close knows you, bicycle or not. */
const QUIET_M = 12;

export class Cops {
  readonly cops: Cop[] = [];
  heat = 0;
  private bustT = 0;
  private coolT = 0;
  /** 0..1 while a bust is building up (for the HUD). */
  bustLevel = 0;
  /** 0..1 while the stars cool (out of sight), for the HUD; 0 while they can see you. */
  hideLevel = 0;
  /** A chasing cop can see you now. */
  seen = false;
  /** The highest stars of this chase (the escape bonus). */
  peak = 0;
  /** The highest stars of the chase just escaped (read on 'lost'). */
  lastPeak = 0;
  /** where the cops last knew you were (they go there while you pass on a bicycle) */
  private known: Target | null = null;
  private sightT = 0;
  private blockCd = 0;
  private cutCd = 0;
  /** The stars do not cool below this (driving a stolen black SUV). */
  floor = 0;
  /** No stars, but a cop looks round this place (a reported crime), for `t` more seconds. */
  private look: { x: number; z: number; t: number; tries: number } | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly graph: RoadGraph,
    private readonly world: CollisionWorld,
    /** network ids for new cops (Phase S) */
    private readonly nextId: () => number = () => -1,
  ) {}

  /** `n` more stars; 0: the same stars, but they are on to you again. */
  add(n: number, target: Place): void {
    stats.stars += Math.min(n, MAX_HEAT - this.heat);
    if (n > 0 && this.heat < MAX_HEAT) sound.cue('star');
    this.heat = Math.min(MAX_HEAT, this.heat + n);
    this.peak = Math.max(this.peak, this.heat);
    this.coolT = -SEARCH_S;
    this.seen = true;
    if (this.look) {
      this.look = null;
      for (const c of this.cops) c.hold = false;
    }
    this.relieve(target);
    for (let tries = 0; this.chasers() < LADDER[this.heat].chasers && tries < 40; tries++) this.spawn(target);
  }

  /** Send one cop to look round (x, z), where a crime was reported and you are gone. */
  search(x: number, z: number): void {
    if (this.heat === 0) this.look = { x, z, t: LOOK_S, tries: 0 };
  }

  /** 1..0 while they search (for the HUD), 0 when they do not. */
  get searching(): number {
    return this.look ? this.look.t / LOOK_S : 0;
  }

  /** Searching: drive there, wait, and look out for you. */
  private lookRound(dt: number, target: Target): CopEvent | null {
    const at = this.look!;
    at.t -= dt;
    if (!this.cops.length) {
      this.spawn(at, true, target);
      // Over a river or a railway the way round can be kilometres: start where it is short
      // (after a few tries, anywhere).
      const c = this.cops[0];
      if (c && at.tries++ < LOOK_TRIES && this.roadTo(c, at) > LOOK_ROAD_M) this.remove(c);
    }
    const there: Target = { x: at.x, z: at.z, a: 0, speed: 0 };
    for (const c of this.cops) if (this.drive(c, dt, there) < LOOK_STOP_M) c.hold = true;
    this.sightT -= dt;
    if (this.sightT <= 0) {
      this.sightT = SIGHT_EVERY_S;
      const reach = target.home ? 0 : target.quiet ? QUIET_M : SPOT_M;
      if (this.cops.some((c) => c.wreck <= 0 && Math.hypot(c.x - target.x, c.z - target.z) < reach && this.clearLine(c.px, c.pz, target.x, target.z))) return 'spotted';
    }
    if (at.t > 0) return null;
    this.clear();
    return 'gaveup';
  }

  /** Metres by road from a cop to a place (Infinity: no way). */
  private roadTo(c: Cop, at: { x: number; z: number }): number {
    const from = this.graph.nearest(c.px, c.pz, 200), to = this.graph.nearest(at.x, at.z, 400);
    const way = from && to && this.graph.path(from, to);
    if (!way) return Infinity;
    let m = 0;
    for (let k = 1; k < way.length; k++) m += Math.hypot(way[k][0] - way[k - 1][0], way[k][1] - way[k - 1][1]);
    return m;
  }

  private chasers(type?: VehicleType): number {
    let n = 0;
    for (const c of this.cops) if (!c.block && !c.leaving && c.wreck <= 0 && (!type || c.type === type)) n++;
    return n;
  }

  /** The wrong police for these stars drive away: the black team takes over, or hands back. */
  private relieve(t: Place): void {
    const { black, vans } = this.rung;
    for (const c of this.cops) {
      if (c.block || c.leaving || c.wreck > 0) continue;
      const team = c.type === 'suv' || c.type === 'lorry';
      if (team === black && (vans || c.type !== 'lorry')) continue;
      const d = Math.hypot(c.x - t.x, c.z - t.z) || 1;
      c.leaving = { x: c.x + ((c.x - t.x) / d) * LEAVE_M, z: c.z + ((c.z - t.z) / d) * LEAVE_M, a: 0, speed: 0 };
    }
  }

  /** The next one to send. In narrow lanes (old city) half the jeeps are bikes. */
  private kind(t: Place): VehicleType {
    const r = this.rung;
    if (r.black) return this.chasers('suv') < r.chasers - r.vans ? 'suv' : 'lorry';
    if (this.chasers('bike') < r.bikes) return 'bike';
    const here = this.graph.nearest(t.x, t.z, 30);
    const narrow = !!here && this.graph.map.roads[this.graph.map.graph.edges[here.edge].road].width <= NARROW_W;
    return narrow && Math.random() < 0.5 ? 'bike' : 'car';
  }

  /** The rung of the ladder we are on. */
  get rung(): Rung {
    return LADDER[this.heat];
  }

  clear(): void {
    for (const c of this.cops) this.scene.remove(c.mesh);
    this.cops.length = 0;
    this.heat = 0;
    this.bustT = this.coolT = this.bustLevel = this.hideLevel = this.peak = 0;
    this.seen = false;
    this.look = null;
  }

  /**
   * 3 stars: two police vehicles (or the van) parked across the road about 160 m ahead of you, following the
   * roads the way you are heading. Null if there is no road ahead to block.
   */
  private roadblock(t: Target): void {
    const start = this.graph.nearest(t.x, t.z, 40);
    if (!start) return;
    const e = this.graph.map.graph.edges[start.edge];
    const arcs = [...this.graph.out[e.a], ...this.graph.out[e.b]].filter((a) => a.edge === start.edge);
    const dirOf = (pts: Pt[], i: number): number => Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    // The way along this road that matches our heading.
    let arc = arcs.find((a) => {
      const p = this.graph.points(a);
      return p.length > 1 && Math.cos(dirOf(p, 0) - t.a) > 0;
    });
    if (!arc) return;
    let along = arc.from === e.a ? start.along : this.graph.length(start.edge) - start.along;
    let need = BLOCK_AHEAD_M;
    for (let hops = 0; hops < 8; hops++) {
      const len = this.graph.length(arc.edge);
      if (len - along >= need) {
        const pts = this.graph.points(arc);
        const [x, z] = pointAlong(pts, along + need);
        const [x2, z2] = pointAlong(pts, Math.min(len, along + need + 1));
        const h = Math.atan2(x2 - x, z2 - z);
        const road = this.graph.map.roads[arc.road];
        if (road.lift || road.bridge || road.id === -1) return;
        const black = this.rung.black;
        const van = this.rung.vans > 0 && !this.cops.some((c) => c.type === 'lorry' && c.wreck <= 0 && Math.hypot(c.x - t.x, c.z - t.z) < VAN_NEAR_M);
        for (const side of van ? [0] : [-1, 1]) {
          // Across the road: noses pointing sideways, one each side of the centre.
          const off = side * road.width * 0.22;
          const cx = x + Math.cos(h) * off, cz = z - Math.sin(h) * off;
          const c = new Cop(van ? 'lorry' : black ? 'suv' : 'car', COP_COLOUR, cx, cz, h + Math.PI / 2, this.world.heightAt(cx, cz, this.world.heightAt(cx, cz, -1e9) + 0.5));
          c.block = true;
          c.stays = true;
          c.nid = this.nextId();
          c.men(false);
          c.settle(this.world);
          this.cops.push(c);
          this.scene.add(c.mesh);
        }
        return;
      }
      need -= len - along;
      along = 0;
      // Carry on along the road that turns least.
      const here = this.graph.points(arc);
      const inH = dirOf(here, here.length - 2);
      const next = this.graph.out[arc.to].filter((a) => a.edge !== arc!.edge);
      let best: typeof arc | undefined;
      let bc = -2;
      for (const a of next) {
        const p = this.graph.points(a);
        if (p.length < 2) continue;
        const c = Math.cos(dirOf(p, 0) - inH);
        if (c > bc) {
          bc = c;
          best = a;
        }
      }
      if (!best || bc < 0.3) return;
      arc = best;
    }
  }

  /** Move the cops after `target` (the player). Returns what happened, if anything. */
  update(dt: number, target: Target): CopEvent | null {
    if (this.heat === 0) {
      this.known = null;
      return this.look ? this.lookRound(dt, target) : null;
    }
    const hidden = !!target.home || !!target.quiet && !this.cops.some((c) => c.wreck <= 0 && Math.hypot(c.x - target.x, c.z - target.z) < QUIET_M);
    if (!hidden || !this.known) this.known = { x: target.x, z: target.z, a: target.a, speed: hidden ? 0 : target.speed };
    const chase = this.known;
    const rung = this.rung;
    // Top up (a spawn may have failed on a quiet road, or a cop was wrecked).
    if (this.chasers() < rung.chasers) this.spawn(target);
    // 3+ stars: a roadblock ahead now and then; old ones are cleared away.
    this.blockCd -= dt;
    for (const c of [...this.cops]) {
      if (!c.block) continue;
      c.age += dt;
      if (c.wreck > 0) c.wreck += dt;
      c.place(dt, this.world); // shoved or rammed out of the way (F.7)
      if (c.wreck > 0 || Math.hypot(c.x - c.px, c.z - c.pz) > 0.6) dropBoard(c.mesh);
      if (c.hold && Math.hypot(c.x - target.x, c.z - target.z) < 100) continue; // its officers are out
      if (c.age > BLOCK_LIFE_S || !rung.blocks || Math.hypot(c.x - target.x, c.z - target.z) > 400) this.remove(c);
    }
    // Burnt-out cop cars are towed away once you are far off.
    for (const c of [...this.cops]) if (c.wreck > 30 && Math.hypot(c.x - target.x, c.z - target.z) > 150) this.remove(c);
    if (rung.blocks && this.blockCd <= 0 && !this.cops.some((c) => c.block) && Math.abs(target.speed) > 5) {
      this.blockCd = rung.blockGap;
      this.roadblock(target);
    }
    // The SUV that cuts in was left behind: it tries again from a side road ahead.
    this.cutCd -= dt;
    const late = this.cutCd <= 0 && target.speed > 8 && this.cops.find((c) => c.cut && !c.hold && !c.leaving && c.wreck <= 0 && Math.hypot(c.x - target.x, c.z - target.z) > CUT_LOST_M && (c.x - target.x) * Math.sin(target.a) + (c.z - target.z) * Math.cos(target.a) < 0);
    if (late) {
      this.cutCd = CUT_AGAIN_S;
      this.remove(late);
      this.spawn(target);
    }
    for (const c of [...this.cops]) {
      if (!c.leaving || c.wreck > 0) continue;
      c.age += dt;
      this.drive(c, dt, c.leaving);
      const d = Math.hypot(c.x - target.x, c.z - target.z);
      if (!c.hold && (d > LEFT_M || (c.age > 8 && d > 40 && !this.clearLine(c.px, c.pz, target.x, target.z)))) this.remove(c);
    }
    // Can a chasing cop see you? (A clear line within SIGHT_M; checked a few times a second.)
    this.sightT -= dt;
    if (this.sightT <= 0) {
      this.sightT = SIGHT_EVERY_S;
      this.seen = !hidden && this.cops.some((c) => !c.block && !c.leaving && c.wreck <= 0 && Math.hypot(c.x - target.x, c.z - target.z) < SIGHT_M && this.clearLine(c.px, c.pz, target.x, target.z));
    }
    let nearest = Infinity;
    for (const c of this.cops) if (!c.leaving) nearest = Math.min(nearest, c.block ? Math.hypot(target.x - c.x, target.z - c.z) : this.drive(c, dt, chase));
    if (hidden) nearest = Infinity;

    if (nearest < BUST_M && Math.abs(target.speed) < BUST_SPEED) {
      this.bustT += dt;
      if (this.bustT > BUST_S) {
        this.clear();
        return 'busted';
      }
    } else this.bustT = Math.max(0, this.bustT - dt * 0.5);
    this.bustLevel = this.bustT / BUST_S;

    // Out of sight and nobody close: the stars cool, one at a time.
    const need = coolSeconds(this.heat);
    if (nearest > COOL_M && !this.seen && this.heat > this.floor) {
      this.coolT += dt;
      this.hideLevel = Math.max(0, this.coolT / need);
      if (this.coolT > need) {
        this.coolT = 0;
        this.hideLevel = 0;
        this.heat--;
        this.relieve(target);
        // The furthest cops give up, down to the new level.
        while (this.chasers() > LADDER[this.heat].chasers) {
          let far: Cop | null = null;
          let fd = -1;
          for (const c of this.cops) {
            if (c.block || c.leaving) continue;
            const d = Math.hypot(c.x - target.x, c.z - target.z);
            if (d > fd) {
              fd = d;
              far = c;
            }
          }
          if (!far) break;
          this.remove(far);
        }
        if (this.heat === 0) {
          this.lastPeak = this.peak;
          this.clear();
          return 'lost';
        }
        return 'cooler';
      }
    } else {
      this.coolT = Math.min(this.coolT, 0);
      this.hideLevel = 0;
    }
    return null;
  }

  /** Take a cop out of the chase (its car was towed, a test). */
  remove(c: Cop): void {
    const i = this.cops.indexOf(c);
    if (i >= 0) this.cops.splice(i, 1);
    this.scene.remove(c.mesh);
  }

  private drive(c: Cop, dt: number, t: Target): number {
    const d = Math.hypot(t.x - c.x, t.z - c.z);
    if (c.hold || c.wreck > 0) {
      // Parked for its officer, or wrecked: stop and stay.
      if (c.wreck > 0) c.wreck += dt;
      c.speed = Math.max(0, c.speed - 20 * dt);
      c.px += Math.sin(c.a) * c.speed * dt;
      c.pz += Math.cos(c.a) * c.speed * dt;
      c.path.length = 0;
      c.place(dt, this.world);
      return c.wreck > 0 ? Infinity : d;
    }
    // 3+ stars: aim where you are going, not where you are.
    const rung = this.rung;
    const lead = c.cut && !c.leaving && d > CUT_FROM_M ? CUT_S : rung.blocks ? Math.min(LEAD_MAX_S, d / TOP) : 0;
    const ax = t.x + Math.sin(t.a) * t.speed * lead;
    const az = t.z + Math.cos(t.a) * t.speed * lead;
    const direct = d < DIRECT_M && this.clearLine(c.px, c.pz, t.x, t.z);
    c.replan -= dt;
    if (direct) {
      c.path = [[ax, az]];
      c.replan = 0;
    } else if (c.replan <= 0 || c.path.length === 0) {
      c.replan = REPLAN_S * (0.8 + Math.random() * 0.4);
      const from = this.graph.nearest(c.px, c.pz, 200);
      const to = this.graph.nearest(ax, az, 400) ?? this.graph.nearest(t.x, t.z, 400);
      const path = from && to ? this.graph.path(from, to) : null;
      if (path) {
        // Join the road from where we are, then follow it.
        c.path = path.slice(1);
        c.path.unshift([from!.x, from!.z]);
      } else if (!c.path.length) c.path = [[t.x, t.z]];
    }
    const next: Pt | undefined = c.path[0];
    const bend = next ? Math.abs(angDiff(Math.atan2(next[0] - c.px, next[1] - c.pz), c.a)) : 0;
    let target = TOP * rung.speed * (c.type === 'lorry' ? VAN_SPEED : 1) * (bend > 0.7 ? 0.35 : 1);
    // Close up: slow to box you in, or at 3+ stars keep pushing (ramming).
    const chasing = c.type === 'suv' && !c.leaving;
    // The black SUVs: the one behind catches up from far off, the one ahead brakes in front of you.
    if (chasing && !c.cut && d > TAIL_M) target *= TAIL_SPEED;
    const front = (c.x - t.x) * Math.sin(t.a) + (c.z - t.z) * Math.cos(t.a) > 0.6 * d;
    if (chasing && c.cut && front && Math.abs(t.speed) > 5 && (d < BOX_M || (c.path.length <= 2 && d < WAIT_M))) target = Math.abs(t.speed) * 0.4;
    else if (direct && d < 6 && !c.leaving) target = rung.blocks ? Math.max(RAM_SPEED, Math.abs(t.speed) + 3) : 3;
    c.speed += Math.max(-26 * dt, Math.min(12 * dt, target - c.speed));
    c.advance(c.speed * dt, () => false);
    c.place(dt, this.world);
    return d;
  }

  /** No wall between two points (sampled every 2 m). */
  private clearLine(x0: number, z0: number, x1: number, z1: number): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2));
    for (let k = 1; k < n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      const z = z0 + ((z1 - z0) * k) / n;
      if (this.world.collide(x, z, 0.6).hit) return false;
    }
    return true;
  }

  /** `bike`: on a bike whatever the stars; `away`: not close to there (you would see it appear). */
  private spawn(t: Place, bike = false, away: { x: number; z: number } | null = null): void {
    const type = bike ? 'bike' : this.kind(t);
    const here = this.graph.nearest(t.x, t.z, 30);
    // The second black SUV waits ahead of you, on another road.
    const cut = type === 'suv' && this.chasers('suv') > 0 && !this.cops.some((c) => c.cut && !c.leaving && c.wreck <= 0);
    const ahead = cut && t.a !== undefined && Math.abs(t.speed ?? 0) > 5;
    for (let tries = 0; tries < 12; tries++) {
      const ang = ahead ? t.a! + (Math.random() - 0.5) * 1.8 : Math.random() * Math.PI * 2;
      const dist = SPAWN_MIN + Math.random() * (SPAWN_MAX - SPAWN_MIN);
      const p = this.graph.nearest(t.x + Math.sin(ang) * dist, t.z + Math.cos(ang) * dist, 80);
      if (!p) continue;
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < SPAWN_MIN * 0.8 || d > SPAWN_MAX * 1.2) continue;
      if (away && Math.hypot(p.x - away.x, p.z - away.z) < LOOK_AWAY_M) continue;
      const road = this.graph.map.roads[this.graph.map.graph.edges[p.edge].road];
      if (road.id === -1) continue;
      if (ahead && tries < 8 && here && road === this.graph.map.roads[this.graph.map.graph.edges[here.edge].road]) continue;
      const y = this.world.heightAt(p.x, p.z, road.lift || road.bridge ? 1e9 : this.world.heightAt(p.x, p.z, -1e9) + 0.5);
      const c = new Cop(type, COP_COLOUR, p.x, p.z, Math.atan2(t.x - p.x, t.z - p.z), y);
      c.nid = this.nextId();
      c.cut = cut;
      c.men(false);
      c.settle(this.world);
      this.cops.push(c);
      this.scene.add(c.mesh);
      return;
    }
  }
}
