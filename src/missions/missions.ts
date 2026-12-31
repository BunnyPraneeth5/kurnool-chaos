import type { Game } from '../game';
import type { Agent } from '../ai/agent';
import { standSpot } from '../ai/standSpot';
import { STAGE_R } from '../combat/streetGang';
import { autoSpots } from '../map/props';
import type { Pt } from '../map/types';
import type { OnFootPlayer } from '../player/onFoot';
import { AUTO_DRIVER } from '../people/cast';
import { VEHICLES, vehicleColour } from '../vehicles/params';
import type { Bumper } from '../vehicles/hull';
import type { Stall } from '../economy/stalls';
import { price } from '../economy/wallet';
import { sound } from '../audio/sound';
import { Beacon } from '../modes/visuals';
import { MissionCard, type Offer } from '../ui/missionCard';
import { DeliveryQuest, DRIVER_NAME, RaceQuest, RescueQuest, RIVAL_NAME, standing, ThiefQuest, waving, type Left, type Quest, type Spot } from './quests';
import { Rival } from './rival';
import { HELD_MISSIONS, leftOn, MISSION_PAY, OLD_CITY_M, type MissionId } from './rules';

// The Old City's optional missions (task A.7c): who offers them, one at a time, and what they pay.
// Always a question, never a must: "Not now" costs nothing, and none of it touches the boss.
// They are for playing alone; rooms have their own rounds and events.

/** Seconds: until the racer first looks for you, and before each one asks again (after "Not now", after playing it). */
const RACER_FIRST_S = 40, NOT_NOW_S = 240, AGAIN_S = 180;
/** The racer: comes from this far back, asks for this long, and gives up when he cannot reach you. */
const BEHIND_M = 55, ASKS_S = 14, TRIES_S = 25, BESIDE_M = 6;
/** You drive at least this fast when he turns up (m/s). */
const CRUISING = 5;
/** The auto stand: the scene is set up and taken down out of sight, at these distances. */
const SCENE_IN = 200, SCENE_OUT = 280, HELP_M = 20;

export class Missions {
  readonly card = new MissionCard();
  private quest: Quest | null = null;
  private readonly beacon: Beacon;
  private readonly fort: Spot | null;
  private readonly wait: Record<MissionId, number> = { race: RACER_FIRST_S, delivery: 0, rescue: 5, thief: 0 };
  /** the racer: coming, asking, racing, or on his way out */
  private racer: { r: Rival; mood: 'comes' | 'asks' | 'races' | 'leaves'; t: number } | null = null;
  /** where we drove, so he can come up behind on the same ground */
  private readonly trail: Pt[] = [];
  /** the auto driver at the stand, before, in and after the fight */
  private driver: { fig: OnFootPlayer; mood: 'waits' | 'on' | 'over' } | null = null;
  private readonly stand: Spot | null;
  private asked: MissionId | null = null;
  private left: Left[] = [];

  constructor(private readonly game: Game) {
    this.beacon = new Beacon(game.scene, 0x38b6ff);
    this.fort = game.map.landmarks.find((l) => l.id === 'fort') ?? null;
    if (!this.fort) console.error('Old City missions: no fort in the map; the missions are off');
    this.stand = this.fort && nearestTo(autoSpots(game.map).map(([x, z]) => ({ x, z })), this.fort);
    this.card.onYes = () => this.answer(true);
    this.card.onNo = () => this.answer(false);
    this.card.onStop = () => this.finish('Aapesav', 'Mission stopped');
  }

  // --- for the rest of the game ----------------------------------------------------------------

  /** One is being played. */
  get active(): boolean {
    return !!this.quest;
  }

  /** For the music. */
  get racing(): boolean {
    return this.quest?.id === 'race';
  }

  /** Live places in the race against Seenu, for the score boards (empty: no race). */
  places(you: string): readonly (readonly [string, string])[] {
    const d = this.quest instanceof RaceQuest ? this.quest.togo : null;
    if (!d) return [];
    const line = (n: string, m: number): readonly [string, string] => [n, m === Infinity ? 'Out' : `${Math.round(m)} m left`];
    const rows = [line(you, d.mine), line(RIVAL_NAME, d.his)];
    return d.mine <= d.his ? rows : rows.reverse();
  }

  /** Their vehicles in the world. */
  get cars(): readonly Agent[] {
    const list = this.quest?.id === 'thief' ? [...this.quest.cars] : [];
    if (this.racer) list.push(this.racer.r.car);
    for (const l of this.left) if ('car' in l) list.push(l.car);
    return list;
  }

  /** Our vehicle threw one of theirs aside. */
  rammed(what: Bumper, v: number): void {
    if (this.quest instanceof ThiefQuest && what === this.quest.cars[0]) this.quest.rammed(v);
  }

  /** Taken to a police station. */
  busted(): void {
    if (this.quest) this.finish('Dorikipoyav!', 'Mission over: the police got you');
  }

  /** The stall owner has meals to deliver: what the button says, or null. */
  meals(s: Stall): string | null {
    const f = this.fort;
    if (!f || s.kind !== 'meals' || !this.free() || this.wait.delivery > 0 || Math.hypot(s.x - f.x, s.z - f.z) > OLD_CITY_M) return null;
    return `Up to ${price(3 * (MISSION_PAY.meal + MISSION_PAY.tip))}`;
  }

  /** `held`: a developer may start the ones that are not offered yet. */
  start(id: MissionId, held = false): void {
    if (this.quest || (HELD_MISSIONS.includes(id) && !held)) return;
    const g = this.game;
    this.ask(null);
    const q = id === 'race' ? this.racer && RaceQuest.start(g, this.racer.r, this.card) : id === 'delivery' ? DeliveryQuest.start(g) : id === 'rescue' ? this.driver && new RescueQuest(g, this.driver.fig) : ThiefQuest.start(g);
    if (!q) {
      this.wait[id] = NOT_NOW_S / 4;
      if (id === 'race' && this.racer) this.racer.mood = 'leaves';
      g.toast('Not from here. Try again a bit further on', 'bad');
      return;
    }
    this.quest = q;
    if (id === 'race') this.racer!.mood = 'races';
    if (id === 'rescue') this.driver!.mood = 'on';
    if (id !== 'race') this.card.say(`${q.icon} ${q.title}`, SMALL[id]);
    sound.cue('star');
  }

  // --- one frame -------------------------------------------------------------------------------

  update(dt: number): void {
    const g = this.game;
    if (!g.home.alone || !this.fort) return;
    for (const id of Object.keys(this.wait) as MissionId[]) this.wait[id] = Math.max(0, this.wait[id] - dt);
    this.follow();
    this.updateRacer(dt);
    this.updateDriver(dt);
    this.tidy(dt);
    if (this.quest) this.play(dt);
  }

  private play(dt: number): void {
    const g = this.game, q = this.quest!;
    if (g.combat.down) return this.finish('Padipoyav!', 'Mission over: you were knocked out');
    const s = q.update(dt);
    if (s.k === 'done') {
      g.chaos.add(Math.round(s.pay / 2), q.title, s.pay);
      sound.cue('star');
      return this.finish(s.big, `${s.small} · +${price(s.pay)}`);
    }
    if (s.k === 'lost') return this.finish(s.big, s.small);
    this.card.line({ icon: q.icon, title: q.title, goal: s.goal, right: s.right });
    this.beacon.set(s.beacon ? s.to : null, performance.now());
    g.minimap.target = s.to;
    const at = g.car ?? g.player, on = s.way && leftOn(s.way, at.x, at.z);
    g.minimap.route = s.way && on ? { line: s.way, from: { x: on.x, z: on.z, i: on.i } } : null;
  }

  private finish(big: string, small: string): void {
    const q = this.quest, g = this.game;
    if (!q) return;
    this.quest = null;
    this.left.push(...q.end());
    this.wait[q.id] = AGAIN_S;
    if (q.id === 'race' && this.racer) this.racer.mood = 'leaves';
    if (q.id === 'rescue' && this.driver) {
      this.driver.mood = 'over';
      this.driver.fig.startEmote('namaste');
    }
    this.card.line(null);
    this.card.say(`${q.icon} ${big}`, small);
    this.beacon.set(null, 0);
    g.minimap.target = null;
    g.minimap.route = null;
  }

  /** Who is left from a mission goes when you are away and not looking. */
  private tidy(dt: number): void {
    const g = this.game, at = g.car ?? g.player;
    this.left = this.left.filter((l) => {
      const p = 'car' in l ? l.car : l.fig;
      if ('fig' in l) waving(l.fig, dt, g, null);
      else l.car.place(dt, g.world);
      if (Math.hypot(p.x - at.x, p.z - at.z) < 40 || (g.life.traffic.visible?.(p.x, p.z) ?? true)) return true;
      g.scene.remove('car' in l ? l.car.mesh : l.fig.figure);
      return false;
    });
  }

  // --- asking ----------------------------------------------------------------------------------

  /** Nothing else is going on: no fight, no police, no race, no event to be first in. */
  private free(fight = false): boolean {
    const g = this.game, c = g.combat;
    return g.home.alone && !this.quest && !c.down && !g.ride && !g.locked && !g.life.calm && g.life.cops.heat === 0 && !g.inVillas && !c.gangMoment && !c.bossBar() && !g.racing.event && (fight || !c.street.fighting);
  }

  private ask(id: MissionId | null): void {
    if (id === this.asked) return;
    this.asked = id;
    this.card.offer(id && OFFER[id] ? OFFER[id]! : null);
  }

  private answer(yes: boolean): void {
    const id = this.asked;
    if (!id) return;
    if (yes) return this.start(id);
    this.ask(null);
    this.wait[id] = NOT_NOW_S;
    if (id === 'race' && this.racer) this.racer.mood = 'leaves';
  }

  // --- the racer -------------------------------------------------------------------------------

  /** Remember the last stretch we drove. */
  private follow(): void {
    const c = this.game.car, t = this.trail, last = t[t.length - 1];
    if (!c || (last && Math.hypot(last[0] - c.x, last[1] - c.z) > 25)) t.length = 0; // out, or somewhere else at once
    if (!c || (t.length && last && Math.hypot(last[0] - c.x, last[1] - c.z) < 2)) return;
    t.push([c.x, c.z]);
    if (t.length > 45) t.shift();
    const m = this.racer?.mood;
    if (m === 'comes' || m === 'asks') this.racer!.r.add([c.x, c.z]);
  }

  private updateRacer(dt: number): void {
    const g = this.game, me = g.car, f = this.fort!;
    const seen = (p: Spot): boolean => g.life.traffic.visible?.(p.x, p.z) ?? true;
    const at = g.car ?? g.player;
    if (!this.racer) {
      if (this.wait.race > 0 || !me || me.t.noEngine || me.wreck > 0 || me.speed < CRUISING || !this.free() || this.asked) return;
      if (Math.hypot(at.x - f.x, at.z - f.z) > OLD_CITY_M || !g.life.graph.roadAt(me.x, me.z)) return;
      // On the ground we came over, out of sight.
      const [p, q] = this.trail;
      if (!q || Math.hypot(p[0] - me.x, p[1] - me.z) < BEHIND_M || seen({ x: p[0], z: p[1] })) return;
      const type = me.type === 'bike' ? 'bike' : VEHICLES[me.type].top > 30 ? 'sports' : 'car', ci = type === 'bike' ? 2 : 1;
      const r = new Rival(g.world, type, vehicleColour(type, ci), ci, g.life.newId(), p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1]));
      r.car.speed = me.speed;
      r.tail(this.trail.slice(1));
      g.scene.add(r.car.mesh);
      this.racer = { r, mood: 'comes', t: 0 };
      return;
    }
    const s = this.racer, c = s.r.car, gap = Math.hypot(c.x - at.x, c.z - at.z);
    s.t += dt;
    if (s.mood === 'races') return; // the race drives him
    if (s.mood === 'leaves') {
      if (!c.path.length) {
        const to = g.life.graph.map.graph.nodes[Math.floor(Math.random() * g.life.graph.map.graph.nodes.length)];
        s.r.leave(g.life.graph, to[0], to[1]);
      }
      s.r.drive(dt, 14, g.inTheWay(c));
      if (gap > 160 || (gap > 50 && !seen(c))) {
        g.scene.remove(c.mesh);
        this.racer = null;
      }
      return;
    }
    // Beside us at our speed, a bit faster while he is still behind.
    const behind = c.left();
    if (me) s.r.pickSide(me);
    s.r.drive(dt, me ? Math.max(0, Math.abs(me.speed) + Math.min(9, (behind - 1.5) * 0.9)) : 0, g.inTheWay(c));
    if (!me || !this.free() || c.wreck > 0 || (s.mood === 'comes' ? s.t > TRIES_S : s.t > ASKS_S || gap > 60)) {
      if (s.mood === 'asks') this.ask(null);
      this.wait.race = s.mood === 'asks' ? NOT_NOW_S : NOT_NOW_S / 4;
      s.mood = 'leaves';
      c.path = [];
      return;
    }
    if (s.mood === 'comes' && gap < BESIDE_M) {
      s.mood = 'asks';
      s.t = 0;
      sound.honkAt(c);
      this.ask('race');
    }
  }

  // --- the auto driver -------------------------------------------------------------------------

  /** By the autos, not among them: clear of every parked vehicle. */
  private besideAutos(st: Spot): Spot | null {
    const g = this.game, room = STAGE_R + 0.6;
    const clear = (x: number, z: number): boolean => g.vehicles.every((v) => Math.hypot(v.x - x, v.z - z) > room + v.t.len / 2);
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * Math.PI * 2, d = 4 + i;
      const p = standSpot(g.life.graph, g.world, st.x + Math.sin(a) * d, st.z + Math.cos(a) * d, room, Math.random, clear);
      if (p && Math.hypot(p.x - st.x, p.z - st.z) < 25) return p;
    }
    return null;
  }

  private updateDriver(dt: number): void {
    const g = this.game, st = this.stand, street = g.combat.street;
    if (!st) return;
    const at = g.car ?? g.player, d = Math.hypot(at.x - st.x, at.z - st.z), seen = g.life.traffic.visible?.(st.x, st.z) ?? true;
    if (!this.driver) {
      if (this.wait.rescue > 0 || d > SCENE_IN || d < 25 || seen || !this.free()) return;
      const p = this.besideAutos(st);
      if (!p || !street.stage(p.x, p.z, at, (x, z) => g.life.traffic.visible?.(x, z) ?? true)) {
        this.wait.rescue = 5;
        return;
      }
      this.driver = { fig: standing(g, p.x, p.z, 0, AUTO_DRIVER), mood: 'waits' };
      return;
    }
    const { fig, mood } = this.driver;
    waving(fig, dt, g, mood === 'over' ? null : 'wave');
    if (mood === 'on') return;
    // Nobody looks: he and they are gone.
    if ((mood === 'waits' && d > SCENE_OUT) || (mood === 'over' && (d > SCENE_OUT || (d > 40 && !seen)))) {
      if (mood === 'waits') street.clear();
      g.scene.remove(fig.figure);
      this.driver = null;
      if (this.asked === 'rescue') this.ask(null);
      return;
    }
    if (mood === 'over') return;
    // Hitting one of them is an answer too.
    if (street.fighting && this.free(true)) return this.start('rescue');
    const near = Math.hypot(at.x - fig.x, at.z - fig.z) < HELP_M && (!g.car || Math.abs(g.car.speed) < 6);
    if (near && !this.asked && this.wait.rescue <= 0 && this.free()) this.ask('rescue');
    else if (this.asked === 'rescue' && (!near || !this.free())) this.ask(null);
  }
}

const OFFER: Partial<Record<MissionId, Offer>> = {
  race: { from: RIVAL_NAME, text: `Race aa? First to the flag gets ${MISSION_PAY.race} Kasulu`, yes: 'Race!' },
  rescue: { from: DRIVER_NAME, text: "Kapadandi! Sultan Bhai's men want my money", yes: 'Help him' },
};

const SMALL: Record<MissionId, string> = {
  race: '',
  delivery: 'Follow the blue line on the map. The faster you are, the bigger the tip',
  rescue: 'Put them all down before they take his money',
  thief: 'Ram his bike until he falls, then take the bag back',
};

function nearestTo(list: readonly Spot[], to: Spot): Spot | null {
  let best: Spot | null = null;
  for (const p of list) if (!best || Math.hypot(p.x - to.x, p.z - to.z) < Math.hypot(best.x - to.x, best.z - to.z)) best = p;
  return best;
}
