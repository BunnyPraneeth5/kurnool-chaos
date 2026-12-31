import * as THREE from 'three';
import type { Game } from '../game';
import type { MapData } from '../map/types';
import type { RoadGraph } from '../ai/graph';
import { Vehicle } from '../vehicles/vehicle';
import { buildCowMesh } from '../vehicles/models';
import type { Bumper } from '../vehicles/hull';
import { cowPoses, stretchEnds } from './cows';
import { Beacon } from '../modes/visuals';
import { makeRng } from '../util/rng';
import { pickUp } from '../combat/weapons';
import { sound } from '../audio/sound';
import { h } from '../ui/menu';
import { mmss } from '../ui/phoneWidgets';
import { CONVOY_SIZE, EVENT_PAY, dropNode, TAKEN, type EventDirector, type EventKind, type LiveEvent, type Payout, type PayWhy, type Player } from './events';
import { dock } from '../ui/dock';

// Random city events on screen (task F.10): the crate (anywhere near the players), the convoy and the rice
// lorry driving their route, festival crackers in the sky, the banner, the event bar with the
// time left and how far, the map ring and the beacon. Every screen builds the same convoy and
// lorry route from the host's seed and moves them by the time since the start, so they need
// no network messages of their own; only claims and the host's answers travel.

const BANNER_MS = 5000;
const CRATE_TAKE_M = 4;
const STATION_REACH_M = 25;
const RACE_ALONG_M = 150; // this much closer to the station and you are racing (music)
const COW_END_M = 25; // reach an end of the cow stretch
const MARKET_REACH_M = 22;
const START_MIN_M = 140;
const START_MAX_M = 320;
const ROUTE_M = 3500;
const CONVOY_SPEED = 11; // m/s, about 40 km/h
const LORRY_SPEED = 8;
const CONVOY_GAP_M = 14;
const LEAD_M = CONVOY_GAP_M * CONVOY_SIZE;
/** Damaged this far, the driver gives up and stops. */
const STOP_HP = 55;
/** Event vehicles further than this are taken out of the world (the game tidies others at 400 m). */
const KEEP_M = 380;

const SPARKS = [0xff4fa3, 0x4fe0ff, 0xffd23f, 0x7dff6a, 0xff6a3d, 0xc58bff];
export const GANG_NAME = 'Tella SUV gang';

interface Spot {
  x: number;
  z: number;
}

interface Text {
  icon: string;
  title: string;
  big: string;
  small: string;
}

const TEXT: Record<EventKind, Text> = {
  drop: { icon: '📦', title: 'Weapon drop', big: 'Aayudham drop!', small: `A crate with a rocket launcher. First one there takes it and ${EVENT_PAY.drop} Kasulu` },
  race: { icon: '🏁', title: 'Station race', big: 'Station ki race!', small: `First to the railway station gets ${EVENT_PAY.race} Kasulu` },
  wanted: { icon: '⭐', title: 'Most wanted', big: 'Most Wanted!', small: '' },
  festival: { icon: '🎆', title: 'Festival night', big: 'Pandaga raatri!', small: `Crackers in the sky for 2 minutes. A box of crackers now, ${EVENT_PAY.festival} Kasulu at the end` },
  convoy: { icon: '🚙', title: GANG_NAME, big: `${GANG_NAME} vasthunnaru!`, small: `Three white SUVs passing through. Stop each one (wreck it or take it): ${EVENT_PAY.convoy} Kasulu each` },
  cows: { icon: '🐄', title: 'Cows on Bellary Road', big: 'Aavulu road meeda!', small: `A herd on Bellary Road. First to drive the whole stretch through them gets ${EVENT_PAY.cows} Kasulu` },
  rice: { icon: '🌾', title: 'Sona Masuri lorry', big: 'Sona Masuri lorry!', small: `Stop the rice lorry and drive it to the market: ${EVENT_PAY.rice} Kasulu` },
};

const PAY_LABEL: Record<PayWhy, string> = {
  drop: 'Weapon drop',
  race: 'Station race',
  wanted: 'Most wanted bounty',
  survive: 'Most wanted: got away',
  festival: 'Pandaga bonus',
  convoy: 'Stopped a gang SUV',
  rice: 'Rice delivered',
  cows: 'Through the herd',
};

interface Route {
  pts: [number, number][];
  /** distance along the route at each point */
  at: number[];
  len: number;
}

interface Mover {
  v: Vehicle;
  idx: number;
  offset: number;
  speed: number;
  stopped: boolean;
  inWorld: boolean;
}

/** A drive along the road graph from a node, the same on every screen for the same seed. */
export function buildRoute(graph: RoadGraph, map: MapData, start: number, seed: number): Route {
  const rand = makeRng(seed);
  const pts: [number, number][] = [];
  const at: number[] = [];
  let node = start;
  let prevEdge = -1;
  let len = 0;
  for (let k = 0; k < 80 && len < ROUTE_M; k++) {
    const out = graph.out[node] ?? [];
    let arcs = out.filter((a) => a.legal && a.edge !== prevEdge && map.roads[a.road].width >= 5);
    if (!arcs.length) arcs = out.filter((a) => a.legal);
    if (!arcs.length) break;
    const w = arcs.map((a) => map.roads[a.road].width ** 2);
    let r = rand() * w.reduce((s, x) => s + x, 0);
    const arc = arcs.find((_, i) => (r -= w[i]) <= 0) ?? arcs[arcs.length - 1];
    for (const p of graph.lane(arc)) {
      const last = pts[pts.length - 1];
      if (last) {
        const d = Math.hypot(p[0] - last[0], p[1] - last[1]);
        if (d < 0.5) continue;
        len += d;
      }
      pts.push([p[0], p[1]]);
      at.push(len);
    }
    prevEdge = arc.edge;
    node = arc.to;
  }
  return { pts, at, len };
}

/** Where along the route, and which way it faces (forward = (sin, cos)). */
export function poseOn(r: Route, d: number): { x: number; z: number; heading: number } {
  const n = r.pts.length;
  if (n < 2) return { x: r.pts[0]?.[0] ?? 0, z: r.pts[0]?.[1] ?? 0, heading: 0 };
  const dd = Math.max(0, Math.min(d, r.len));
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (r.at[mid] <= dd) lo = mid;
    else hi = mid;
  }
  const [x0, z0] = r.pts[lo];
  const [x1, z1] = r.pts[hi];
  const seg = r.at[hi] - r.at[lo] || 1;
  const f = (dd - r.at[lo]) / seg;
  return { x: x0 + (x1 - x0) * f, z: z0 + (z1 - z0) * f, heading: Math.atan2(x1 - x0, z1 - z0) };
}

/** Host: a road node 140-320 m from one of the players, on a road wide enough for a convoy. */
export function startNode(graph: RoadGraph, map: MapData, rand: () => number, players: Player[]): number {
  if (!players.length) return -1;
  const p = players[Math.floor(rand() * players.length)];
  const nodes = map.graph.nodes;
  const ok: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const d = Math.hypot(nodes[i][0] - p.x, nodes[i][1] - p.z);
    if (d < START_MIN_M || d > START_MAX_M) continue;
    if ((graph.out[i] ?? []).some((a) => a.legal && map.roads[a.road].width >= 7)) ok.push(i);
  }
  return ok.length ? ok[Math.floor(rand() * ok.length)] : -1;
}

export class EventPlay {
  private readonly ev: EventDirector;
  private drop: Spot | null = null;
  private dropAt = -1;
  private dropPlace = '';
  private readonly station: Spot | null;
  private readonly market: Spot | null;
  private readonly beacon: Beacon;
  private readonly crate: THREE.Group;
  private readonly banner = h('div');
  private readonly bar = h('div');
  private bannerTimer = 0;
  private movers: Mover[] = [];
  private route: Route | null = null;
  private claimed = '';
  private festSeen = false;
  /** Cows on Bellary Road: the meshes (made once), and which end of the stretch we entered at (-1 none). */
  private cows: ReturnType<typeof buildCowMesh>[] = [];
  private cowFrom = -1;
  /** Station race: how far from the station you were when it started (or when you got in). */
  private raceFrom = Infinity;
  private festT = 0;
  private barKey = '';
  private readonly look = new THREE.Vector3();

  constructor(
    private readonly game: Game,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
  ) {
    this.ev = game.events;
    const map = game.map;
    const road = (x: number, z: number): Spot | null => {
      const p = game.roads.nearest(x, z);
      return p ? { x: p.x, z: p.z } : null;
    };
    const lm = (id: string): Spot | null => {
      const l = map.landmarks.find((m) => m.id === id);
      return l ? road(l.x, l.z) : null;
    };
    this.station = lm('station');
    // The lorry's delivery bay at the Market Yard (FC.4).
    this.market = map.market ? { x: map.market.x, z: map.market.z } : null;
    if (!map.market) console.error('Sona Masuri lorry: no market in the map; the event is off');

    this.beacon = new Beacon(scene, 0xff8a1a);
    this.crate = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), new THREE.MeshLambertMaterial({ color: 0x4f5f3c }));
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.22, 1.46), new THREE.MeshBasicMaterial({ color: 0xffc247 }));
    box.position.y = band.position.y = 0.75;
    this.crate.add(box, band);
    this.crate.visible = false;
    scene.add(this.crate);

    this.banner.id = 'evbanner';
    this.banner.hidden = true;
    this.banner.setAttribute('role', 'status');
    this.bar.id = 'eventbar';
    this.bar.hidden = true;
    dock().append(this.banner, this.bar);

    const ev = this.ev;
    ev.players = () => [{ id: ev.self, ...this.myPos() }];
    ev.pickStart = (kind, rand, players) => this.canStart(kind, rand, players);
    ev.onStart = (e) => this.started(e);
    ev.onOver = (e) => this.finished(e);
    ev.onPaid = (p) => this.paid(p);
    ev.onChange = () => {};
  }

  private myPos(): Spot {
    const me = this.game.car ?? this.game.player;
    return { x: me.x, z: me.z };
  }

  private nick(id: string): string {
    return id === this.ev.self ? 'You' : this.game.freeRound.nickOf(id);
  }

  /** Host: can this kind start here, and where. -1 = no. */
  private canStart(kind: EventKind, rand: () => number, players: Player[]): number {
    if (kind === 'drop') return (this.dropAt = dropNode(this.game.map, rand, players, this.dropAt));
    if (kind === 'race') return this.station ? 0 : -1;
    if (kind === 'rice' && !this.market) return -1;
    if (kind === 'cows') return (this.game.map.cowStretch?.length ?? 0) >= 2 ? 0 : -1;
    if (kind === 'convoy' || kind === 'rice') return startNode(this.game.life.graph, this.game.map, rand, players);
    return 0;
  }

  /** You take part in the Station race: in a vehicle, and closer to the station than you were. */
  private racesAlong(): boolean {
    if (!this.station || !this.game.car) return false;
    const me = this.myPos(), d = Math.hypot(this.station.x - me.x, this.station.z - me.z);
    if (this.raceFrom === Infinity) this.raceFrom = d;
    return d < this.raceFrom - RACE_ALONG_M;
  }

  private get quiet(): boolean {
    return this.game.freeRound.quiet();
  }

  private showBanner(big: string, small: string): void {
    this.banner.replaceChildren(h('b', '', big), h('span', '', small));
    this.banner.hidden = false;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => (this.banner.hidden = true), BANNER_MS);
  }

  private started(e: LiveEvent): void {
    this.clearMovers();
    this.claimed = '';
    this.festSeen = false;
    this.cowFrom = -1;
    this.raceFrom = Infinity;
    if (e.kind === 'drop') {
      const n = this.game.map.graph.nodes[e.at];
      this.drop = n ? { x: n[0], z: n[1] } : null;
      this.dropPlace = this.drop ? this.placeNear(this.drop) : '';
    }
    if (e.kind === 'convoy' || e.kind === 'rice') {
      this.route = buildRoute(this.game.life.graph, this.game.map, e.at, e.seed);
      const n = e.kind === 'convoy' ? CONVOY_SIZE : 1;
      for (let i = 0; i < n; i++) {
        const type = e.kind === 'convoy' ? 'suv' : 'lorry';
        const p = poseOn(this.route, LEAD_M - i * CONVOY_GAP_M);
        const v = new Vehicle(type, e.kind === 'convoy' ? 0xffffff : 0x2f8a3a, p.x, p.z, p.heading);
        v.y = this.game.world.heightAt(p.x, p.z, -1e9);
        v.settle(this.game.world);
        v.sync();
        this.movers.push({ v, idx: i, offset: i * CONVOY_GAP_M, speed: e.kind === 'convoy' ? CONVOY_SPEED : LORRY_SPEED, stopped: false, inWorld: false });
      }
    }
    if (this.quiet || this.game.missions.active) return;
    this.announce(e);
  }

  private announce(e: LiveEvent): void {
    const t = TEXT[e.kind];
    sound.cue('star');
    if (e.kind === 'wanted') {
      const mine = e.who === this.ev.self;
      const solo = !this.ev.myId;
      if (mine) {
        const cops = this.game.life.cops;
        if (cops.heat < 3) cops.add(3 - cops.heat, this.myPos());
      }
      this.showBanner(
        mine ? 'Nuvve Most Wanted!' : `${this.nick(e.who)} Most Wanted!`,
        mine
          ? `Three stars on you. Stay standing till the end: ${EVENT_PAY.survive} Kasulu${solo ? '' : `. Friends get ${EVENT_PAY.wanted} for knocking you out`}`
          : `Knock them out first: ${EVENT_PAY.wanted} Kasulu`,
      );
      return;
    }
    if (e.kind === 'festival') {
      this.festSeen = true;
      const got = pickUp(this.game.combat.inv, 'cracker');
      if (got) this.game.toast(`Pandaga gift: ${got}`);
    }
    this.showBanner(t.big, e.kind === 'drop' && this.dropPlace ? `Near ${this.dropPlace}. ${t.small}` : t.small);
  }

  /** The name of the landmark nearest a spot, for "near …". */
  private placeNear(s: Spot): string {
    let best = '';
    let bd = Infinity;
    for (const l of this.game.map.landmarks) {
      const d = Math.hypot(l.x - s.x, l.z - s.z);
      if (d < bd) {
        bd = d;
        best = l.nameEn;
      }
    }
    return best;
  }

  private finished(e: LiveEvent): void {
    for (const m of this.movers) m.stopped = true;
    if ((this.quiet || this.game.missions.active) && e.kind !== 'festival') return;
    const t = TEXT[e.kind];
    const me = this.ev.self;
    if (e.kind === 'race' && e.winner === me) sound.radio.news.note('race-won');
    let big: string;
    let small = t.title;
    if (e.kind === 'festival') {
      if (!this.festSeen) return;
      this.game.chaos.add(Math.round(EVENT_PAY.festival / 2), PAY_LABEL.festival, EVENT_PAY.festival);
      big = 'Pandaga ayipoyindi';
      small = `Festival over · +${EVENT_PAY.festival} Kasulu`;
    } else if (e.kind === 'wanted' && e.winner && e.winner === e.who) {
      big = e.who === me ? 'Thappinchukunnav!' : `${this.nick(e.who)} thappinchukunnaru`;
      small = e.who === me ? `You got away · +${EVENT_PAY.survive} Kasulu` : 'Most wanted got away';
    } else if (e.kind === 'convoy') {
      const n = [0, 1, 2].filter((i) => e.done & (1 << i)).length;
      big = n === CONVOY_SIZE ? `${GANG_NAME} aagipoyaru!` : `${GANG_NAME} vellipoyaru`;
      small = `${n} of ${CONVOY_SIZE} SUVs stopped`;
    } else if (e.winner) {
      big = e.winner === me ? 'Nuvve gelichav!' : `${this.nick(e.winner)} gelicharu`;
    } else {
      big = 'Evaru gelavaledu';
      small = `${t.title}: nobody won`;
    }
    this.showBanner(`${t.icon} ${big}`, small);
  }

  private paid(p: Payout): void {
    this.game.chaos.add(Math.round(p.money / 2), PAY_LABEL[p.why], p.money);
    sound.cue('star');
    if (p.why === 'drop') {
      const got = pickUp(this.game.combat.inv, 'rocket');
      this.game.toast(got ? `Crate opened: ${got}!` : 'Crate opened: rockets!');
    }
  }

  /** Per frame (after the game's own update). */
  update(dt: number): void {
    const ev = this.ev;
    const now = Date.now();
    ev.update(now);
    const e = ev.live;
    if (!e) this.clearMovers();
    const quiet = this.quiet || !e;
    // A mission is on: the event goes on around you, but the map and the bar are the mission's.
    const busy = this.game.missions.active;
    this.game.racing.event = !quiet && !busy && !!e && !e.over && e.kind === 'race' && this.racesAlong();
    this.updateMovers(e, quiet);
    this.updateCows(e, quiet);
    this.crate.visible = !quiet && !!e && e.kind === 'drop' && !e.over && !!this.drop;
    if (this.crate.visible && this.drop) {
      this.crate.position.set(this.drop.x, this.game.world.heightAt(this.drop.x, this.drop.z, -1e9), this.drop.z);
      this.crate.rotation.y += dt * 1.5;
    }
    if (quiet || !e || e.over || busy) {
      this.beacon.set(null, 0);
      this.bar.hidden = true;
      if (!this.quiet && !busy) this.game.minimap.target = null;
      return;
    }
    if (e.kind === 'festival') this.fireworks(dt);
    const target = this.check(e);
    this.game.minimap.target = target;
    this.beacon.set(target && (e.kind === 'drop' || e.kind === 'race' || e.kind === 'cows' || (e.kind === 'rice' && e.holder === ev.self)) ? target : null, performance.now());
    this.drawBar(e, target, now);
  }

  /** Claims for what we did this frame, and the target to point at. */
  private check(e: LiveEvent): Spot | null {
    const ev = this.ev;
    const me = this.myPos();
    const near = (s: Spot | null, m: number): boolean => !!s && Math.hypot(s.x - me.x, s.z - me.z) < m;
    const once = (key: string, f: () => void): void => this.claimOnce(key, f);
    switch (e.kind) {
      case 'drop':
        if (near(this.drop, CRATE_TAKE_M) && !this.game.player.down) once(`got:${e.n}`, () => ev.claim('got'));
        return this.drop;
      case 'race':
        if (near(this.station, STATION_REACH_M)) once(`got:${e.n}`, () => ev.claim('got'));
        return this.station;
      case 'wanted':
        if (e.who === ev.self) return null;
        return ev.players().find((p) => p.id === e.who) ?? null;
      case 'festival':
        return null;
      case 'convoy': {
        let best: Spot | null = null;
        let bd = Infinity;
        for (const m of this.movers) {
          if (m.stopped) continue;
          const d = Math.hypot(m.v.x - me.x, m.v.z - me.z);
          if (d < bd) {
            bd = d;
            best = { x: m.v.x, z: m.v.z };
          }
        }
        return best;
      }
      case 'cows': {
        const ends = stretchEnds(this.game.map.cowStretch ?? []);
        if (!ends) return null;
        // In a vehicle: reach one end, then the other.
        const at = this.game.car ? ends.findIndex((p) => near(p, COW_END_M)) : -1;
        if (this.cowFrom < 0 && at >= 0) this.cowFrom = at;
        else if (this.cowFrom >= 0 && at === 1 - this.cowFrom) once(`got:${e.n}`, () => ev.claim('got'));
        if (this.cowFrom >= 0) return ends[1 - this.cowFrom];
        return Math.hypot(ends[0].x - me.x, ends[0].z - me.z) < Math.hypot(ends[1].x - me.x, ends[1].z - me.z) ? ends[0] : ends[1];
      }
      case 'rice': {
        const lorry = this.movers[0];
        if (e.holder === ev.self) {
          if (lorry && this.game.car === lorry.v && near(this.market, MARKET_REACH_M)) once(`got:${e.n}`, () => ev.claim('got'));
          return this.market;
        }
        if (e.holder) return ev.players().find((p) => p.id === e.holder) ?? null;
        return lorry ? { x: lorry.v.x, z: lorry.v.z } : null;
      }
    }
  }

  private updateMovers(e: LiveEvent | null, quiet: boolean): void {
    if (!e || !this.route || !this.movers.length) return;
    const g = this.game;
    const ev = this.ev;
    const me = this.myPos();
    const t = ev.elapsed() / 1000;
    for (const m of this.movers) {
      const v = m.v;
      const mine = g.car === v;
      // Rice lorry: who has it decides where it is.
      if (e.kind === 'rice' && e.done & TAKEN) {
        m.stopped = true;
        if (e.holder && e.holder !== ev.self) {
          if (mine) {
            const side = v.t.w / 2 + 1.5;
            g.toFoot(v.x - Math.cos(v.a) * side, v.z + Math.sin(v.a) * side, v.a);
            g.toast(`${this.nick(e.holder)} has the lorry`, 'bad');
          }
          this.place(m, false);
          continue;
        }
        if (e.holder === ev.self && !mine && !e.over) {
          this.claimOnce(`free:${e.n}:${e.done}:${e.holder}`, () => ev.claim('free', 0, v.x, v.z));
        } else if (!e.holder && mine && !e.over) {
          this.claimOnce(`hold:${e.n}:${e.done}`, () => ev.claim('hold', 0, v.x, v.z));
        } else if (!e.holder && !mine && Math.hypot(v.x - e.lx, v.z - e.lz) > 3) {
          v.x = e.lx;
          v.z = e.lz;
          v.y = g.world.heightAt(v.x, v.z, -1e9);
          v.settle(g.world);
          v.sync();
        }
      } else if (e.kind === 'convoy' && e.done & (1 << m.idx)) {
        m.stopped = true;
      }
      if (!m.stopped && !e.over) {
        if (mine) {
          m.stopped = true;
          if (e.kind === 'convoy') ev.claim('stop', m.idx);
          else ev.claim('hold', 0, v.x, v.z);
        } else if (v.wreck > 0 || v.hp <= STOP_HP) {
          m.stopped = true;
          ev.claim('stop', m.idx, v.x, v.z);
        } else {
          const p = poseOn(this.route, LEAD_M + m.speed * t - m.offset);
          v.x = p.x;
          v.z = p.z;
          v.a = v.va = p.heading;
          v.y = g.world.heightAt(p.x, p.z, v.y + 1.5);
          v.speed = 0;
          v.sync();
        }
      }
      this.place(m, !quiet && (mine || Math.hypot(v.x - me.x, v.z - me.z) < KEEP_M));
    }
  }

  private claimOnce(key: string, f: () => void): void {
    if (this.claimed === key) return;
    this.claimed = key;
    f();
  }

  /** Cows on Bellary Road: the same herd on every screen, solid for vehicles and traffic. */
  private updateCows(e: LiveEvent | null, quiet: boolean): void {
    const g = this.game;
    const on = !!e && e.kind === 'cows' && !quiet;
    if (!on) {
      for (const c of this.cows) c.mesh.visible = false;
      g.eventSolids.length = 0;
      return;
    }
    const poses = cowPoses(g.map.cowStretch ?? [], e.seed, this.ev.elapsed() / 1000);
    while (this.cows.length < poses.length) {
      const c = buildCowMesh();
      this.scene.add(c.mesh);
      this.cows.push(c);
    }
    g.eventSolids.length = 0;
    poses.forEach((p, i) => {
      const c = this.cows[i];
      c.mesh.visible = true;
      c.mesh.position.set(p.x, g.world.heightAt(p.x, p.z, -1e9), p.z);
      c.mesh.rotation.y = p.a;
      c.walk(p.phase, 1);
      // A cow is about a bike's size; it does not move when hit (no shove), so cars bounce off.
      const body: Bumper = { x: p.x, z: p.z, a: p.a, type: 'bike', speed: 0 };
      g.eventSolids.push(body);
    });
  }

  /** In the world (drawn, hit, enterable) or not. */
  private place(m: Mover, on: boolean): void {
    const g = this.game;
    const i = g.vehicles.indexOf(m.v);
    if (on && i < 0) {
      g.vehicles.push(m.v);
      this.scene.add(m.v.mesh);
    } else if (!on && i >= 0 && g.car !== m.v) {
      g.vehicles.splice(i, 1);
      this.scene.remove(m.v.mesh);
    }
    m.inWorld = on;
  }

  private clearMovers(): void {
    for (const m of this.movers) if (this.game.car !== m.v) this.place(m, false);
    this.movers = [];
    this.route = null;
  }

  private fireworks(dt: number): void {
    this.festT -= dt;
    if (this.festT > 0) return;
    this.festT = 0.25 + Math.random() * 0.35;
    const me = this.myPos();
    // Mostly in front of the camera, low over the rooftops, so they are seen.
    this.camera.getWorldDirection(this.look);
    const a = Math.atan2(this.look.x, this.look.z) + (Math.random() - 0.5) * 2.4;
    const d = 60 + Math.random() * 110;
    const x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d;
    const y = this.game.world.heightAt(x, z, -1e9) + 14 + Math.random() * 16;
    // A burst of coloured sparks: a bright centre and a ring around it.
    const fx = this.game.combat.effects;
    const colour = SPARKS[Math.floor(Math.random() * SPARKS.length)];
    const r = 4 + Math.random() * 4;
    fx.flash(x, y, z, 3, 0xfff4c0, 0.35);
    for (let i = 0; i < 10; i++) {
      const b = (i / 10) * Math.PI * 2;
      const up = (Math.random() - 0.5) * r;
      fx.flash(x + Math.sin(b) * r, y + up, z + Math.cos(b) * r, 1.8, colour, 0.6 + Math.random() * 0.3);
    }
    if (Math.random() < 0.5) sound.thud(0.12 + Math.random() * 0.12);
  }

  private drawBar(e: LiveEvent, target: Spot | null, now: number): void {
    const t = TEXT[e.kind];
    const me = this.myPos();
    const left = mmss(this.ev.left(now));
    const dist = target ? Math.hypot(target.x - me.x, target.z - me.z) : -1;
    const far = dist < 0 ? '' : dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
    const goal = this.goal(e);
    const key = `${t.title}|${left}|${far}|${goal}`;
    if (key === this.barKey && !this.bar.hidden) return;
    this.barKey = key;
    this.bar.replaceChildren(h('span', 'ei', t.icon), h('b', '', t.title), h('span', 'eg', goal), h('em', '', far ? `${far} · ${left}` : left));
    this.bar.hidden = false;
  }

  private goal(e: LiveEvent): string {
    const self = this.ev.self;
    switch (e.kind) {
      case 'drop':
        return this.dropPlace ? `Get to the crate near ${this.dropPlace}` : 'Get to the crate';
      case 'race':
        return 'Race to the railway station';
      case 'wanted':
        return e.who === self ? 'Three stars: stay standing' : `Knock out ${this.nick(e.who)}`;
      case 'festival':
        return 'Enjoy the crackers';
      case 'convoy': {
        const left = CONVOY_SIZE - [0, 1, 2].filter((i) => e.done & (1 << i)).length;
        return `Stop the white SUVs: ${left} left`;
      }
      case 'cows':
        if (!this.game.car) return 'Get a vehicle and drive the cow stretch end to end';
        return this.cowFrom < 0 ? 'Drive to either end of the cow stretch' : 'Now through the herd to the other end!';
      case 'rice':
        if (e.holder === self) return `Drive the lorry to ${this.game.map.market?.name ?? 'the market'}`;
        if (e.holder) return `Stop ${this.nick(e.holder)} before the market`;
        return e.done & TAKEN ? 'The lorry is stopped: get in' : 'Stop the rice lorry';
    }
  }

  /** For the SeemaFonu home screen: what is on, or when the next event comes. */
  widget(now = Date.now()): { value: string; sub: string } | null {
    const e = this.ev.live;
    if (e && !e.over) return { value: `${TEXT[e.kind].icon} ${mmss(this.ev.left(now))}`, sub: TEXT[e.kind].title };
    if (this.ev.nextAt > now) return { value: mmss(this.ev.nextAt - now), sub: 'Next event' };
    return null;
  }

  /** Dev: the vehicles of the event, for tests. */
  get vehicles(): Vehicle[] {
    return this.movers.map((m) => m.v);
  }
}

