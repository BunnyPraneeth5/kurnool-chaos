import type { Game } from '../game';
import { FOODS } from '../combat/food';
import { MAX_HP } from '../combat/health';
import { STALL_MENU, cannotEat, stallAt, type Stall, type StallItem } from '../economy/stalls';
import { price } from '../economy/wallet';
import { campusStalls } from '../civic/campusFood';
import { sound } from '../audio/sound';
import { h } from './menu';
import { dock } from './dock';

// The card at a roadside food stall: walk up on foot and it shows what the stall sells.
// Tap (or click) to buy and eat on the spot. Rules in src/economy/stalls.ts.

export class StallCard {
  private readonly el = h('div', 'standcard');
  private stall: Stall | null = null;
  /** The owner's question (A.7c): meals to deliver. */
  private ask: HTMLButtonElement | null = null;
  private readonly buttons: { item: StallItem; b: HTMLButtonElement }[] = [];

  private readonly stalls: readonly Stall[];

  constructor(private readonly game: Game) {
    this.stalls = [...(game.map.foodStalls ?? []), ...campusStalls(game.map)];
    this.el.id = 'stallcard';
    this.el.hidden = true;
    dock().append(this.el);
  }

  /** Per frame. */
  update(): void {
    const g = this.game;
    const onFoot = !g.car && !g.ride;
    const here = onFoot ? stallAt(this.stalls, g.player.x, g.player.z) : null;
    if (here !== this.stall) {
      this.stall = here;
      this.build();
    }
    if (here) this.refresh();
  }

  private build(): void {
    const s = this.stall;
    this.el.hidden = !s;
    this.buttons.length = 0;
    this.ask = null;
    if (!s) {
      this.el.replaceChildren();
      return;
    }
    // One money word for the whole card (it is picked at random, like everywhere else).
    const word = Math.random();
    const items = STALL_MENU[s.kind].map((item) => {
      const b = h('button', 'stallbuy');
      b.type = 'button';
      b.append(h('b', '', FOODS[item.food].name), h('span', '', price(item.price, () => word)));
      b.addEventListener('click', () => this.buy(item));
      this.buttons.push({ item, b });
      return b;
    });
    this.el.replaceChildren(h('div', 'stallname', s.name), ...items);
    const work = this.game.missions.meals(s);
    if (!work) return;
    this.ask = h('button', 'stallbuy work');
    this.ask.type = 'button';
    this.ask.append(h('b', '', 'Deliver 3 meals'), h('span', '', work));
    this.ask.addEventListener('click', () => this.game.missions.start('delivery'));
    this.el.append(this.ask);
  }

  /** Grey out what you cannot have right now, and say why. */
  private refresh(): void {
    const c = this.game.combat;
    const money = this.game.econ.wallet.money;
    if (this.ask) this.ask.hidden = !this.game.missions.meals(this.stall!);
    for (const { item, b } of this.buttons) {
      const why = cannotEat(item, money, c.health.hp, MAX_HP, c.health.isDown);
      b.disabled = !!why;
      b.title = why ?? FOODS[item.food].about;
    }
  }

  private buy(item: StallItem): void {
    const g = this.game;
    const c = g.combat;
    const why = cannotEat(item, g.econ.wallet.money, c.health.hp, MAX_HP, c.health.isDown);
    if (why) {
      g.toast(why, 'bad');
      return;
    }
    if (!g.econ.wallet.spend(item.price)) return;
    c.eat(item.food);
    sound.cue('star');
    g.toast(`${FOODS[item.food].name}: ${item.food === 'pulusu' ? 'spicy! You feel strong' : 'health coming back'}`);
    this.refresh();
  }
}
