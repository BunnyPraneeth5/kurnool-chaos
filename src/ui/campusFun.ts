import type { Object3D } from 'three';
import { sound } from '../audio/sound';
import { AREA_NAME, onCampus } from '../civic/campusLand';
import { civicOf } from '../civic/plans';
import { BENCH, Bones, HOME_M, HOME_PAY, skeletonModel, TAKE_M } from '../civic/skeleton';
import type { Game } from '../game';
import { groundY } from '../map/terrain';
import { policeFine } from '../police/fleet';
import { fromPlot, onPlot } from '../police/sites';
import { isOpen, seatPoint } from '../vehicles/models';
import { VEHICLES } from '../vehicles/params';
import type { Vehicle } from '../vehicles/vehicle';
import type { BodyId } from '../vehicles/models';
import { dock } from './dock';
import { h } from './menu';

// The fun at Hospital Side (step 8): the skeleton you can take along, auto drivers who shout when
// you take their auto, and the name of the area. Only on this phone: friends do not see him.

/** Outside this long (s) before the name shows again. */
const AGAIN_S = 20;
const SHOUT_S = 3.5;
/** A driver this close (m) to his auto sees you take it. */
const DRIVER_M = 14;
/** On his bench he is drawn only this near (m). */
const SEEN_M = 80;
const SHOUTS = ['Orey! Naa auto adi!', 'Aagu ra! Meter inka tirugutundi!', 'Naa auto! Police ni pilustha!', 'Anna, brake sariga padadu, jagratha!'];

export class CampusFun {
  readonly bones = new Bones();
  private readonly card = h('div', 'standcard');
  private readonly bubble = h('div', 'shout');
  private readonly model: Object3D | null;
  private readonly bench: { x: number; z: number; a: number } | null;
  private readonly home;
  private readonly drivers: { x: number; z: number }[];
  private shown = '';
  private outside = AGAIN_S;
  private shout = 0;
  /** who talks: a spot in the city, or the skeleton himself */
  private from: { x: number; y: number; z: number } | null = null;
  private said = 0;

  constructor(private readonly game: Game) {
    const sites = game.map.civic ?? [], wall = sites.find((s) => s.id === 'collegeWall');
    this.home = sites.find((s) => s.id === 'anatomy') ?? null;
    this.bench = wall ? (([x, z]) => ({ x, z, a: wall.a }))(fromPlot(wall, BENCH.x, BENCH.z)) : null;
    this.model = this.bench && skeletonModel(policeFine());
    this.drivers = civicOf(game.map).flatMap(({ site, people }) => people.filter((p) => p.look.who === 'driver').map((p) => { const [x, z] = fromPlot(site, p.x, p.z); return { x, z }; }));
    this.card.id = 'bonescard';
    this.card.hidden = this.bubble.hidden = true;
    dock().append(this.card);
    document.body.append(this.bubble);
  }

  /** Per frame. */
  update(dt: number): void {
    const g = this.game, me = g.car ?? g.player;
    if (this.bones.where === 'with' && g.combat.health.isDown) {
      this.bones.sitDown();
      g.toast('Skeleton paripoyadu! He is back at Doctor Chai');
    }
    const words = this.bones.update(dt, !!g.car, !!g.car?.bumped);
    if (words) this.say(words, null);
    this.place();
    this.showCard();
    // The name of the area when you come in.
    if (!onCampus(me.x, me.z)) this.outside += dt;
    else {
      if (this.outside >= AGAIN_S) g.showPlace(AREA_NAME);
      this.outside = 0;
    }
    // The words stay over whoever says them.
    this.shout -= dt;
    const p = this.shout > 0 ? this.from ?? (g.car && { x: g.car.x, y: g.car.y + g.car.t.roof, z: g.car.z }) : null, at = p && g.onScreen(p);
    this.bubble.hidden = !at;
    if (at) this.bubble.style.transform = `translate(${at.x.toFixed(0)}px, ${at.y.toFixed(0)}px) translate(${this.from ? '-50%, -100%' : 'calc(-100% - 70px), -50%'})`; // his own words: beside the vehicle, clear of the crosshair
  }

  /** You got into this vehicle. */
  took(c: Vehicle): void {
    if (c.type !== 'auto' || !c.home || Math.hypot(c.x - c.home.x, c.z - c.home.z) > 3) return;
    let best: { x: number; z: number } | null = null, bd = DRIVER_M;
    for (const q of this.drivers) { const d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd) { bd = d; best = q; } }
    if (best) this.say(SHOUTS[this.said++ % SHOUTS.length], { x: best.x, y: groundY(best.x, best.z) + 2.1, z: best.z });
  }

  private say(words: string, from: { x: number; y: number; z: number } | null): void {
    this.bubble.textContent = words;
    this.from = from;
    this.shout = SHOUT_S;
  }

  /** Put him where he is now: on his bench, on your back, behind you on a seat, or on the roof. */
  private place(): void {
    const m = this.model, g = this.game, { where } = this.bones;
    if (!m) return;
    const near = where === 'with' || Math.hypot(g.player.x - this.bench!.x, g.player.z - this.bench!.z) < SEEN_M;
    m.visible = where !== 'home' && near && !(where === 'with' && g.ride);
    const to = where !== 'with' ? g.scene : g.car ? g.car.mesh : g.player.figure;
    if (m.parent === to) return;
    to.add(m);
    if (where !== 'with') {
      m.position.set(this.bench!.x, groundY(this.bench!.x, this.bench!.z), this.bench!.z);
      m.rotation.set(0, this.bench!.a, 0);
      return;
    }
    m.rotation.set(0, 0, 0);
    if (!g.car) return void m.position.set(0, 0.4, -0.3);
    const body = g.car.mesh.userData.model as BodyId | undefined;
    if (isOpen(g.car.type, body) && VEHICLES[g.car.type].seats > 1) {
      const [x, y, z] = seatPoint(g.car.type, 1, body);
      m.position.set(x, y - 0.5, z);
    } else m.position.set(0, g.car.t.roof - 0.5, -0.3);
  }

  private showCard(): void {
    const g = this.game, p = g.player, on = !g.car && !g.ride && !g.combat.health.isDown, { where } = this.bones;
    const atBench = on && !!this.bench && Math.hypot(p.x - this.bench.x, p.z - this.bench.z) < TAKE_M;
    const key = !on ? '' : where === 'bench' && atBench ? 'take' : where === 'with' && this.home && onPlot(this.home, p.x, p.z, HOME_M) ? 'home' : where === 'with' && atBench ? 'down' : '';
    if (key === this.shown) return;
    this.shown = key;
    this.card.hidden = !key;
    if (!key) return;
    const [name, button, run] = ({
      take: ['Best Student 1987', 'Take him for a ride', () => {
        this.bones.take();
        g.toast('Anatomy block ki theesukelthe money! It is inside gate D');
      }],
      down: ['Best Student 1987', 'Sit him down', () => this.bones.sitDown()],
      home: ['Anatomy block', 'Give him back', () => {
        if (!this.bones.bringHome()) return;
        g.pay(HOME_PAY, 'Skeleton home');
        g.toast('Thanks! Students malli teesukelipotharu, choodu');
      }],
    } as const)[key];
    const b = h('button', 'stallbuy');
    b.type = 'button';
    b.append(h('b', '', button));
    b.addEventListener('click', () => { sound.cue('star'); run(); });
    this.card.replaceChildren(h('div', 'stallname', name), b);
  }
}
