// Chitikelo, the phone's shop (tasks F.5 and A.15d): tabs with pictures, a bag for many things, one
// rider who brings it all, and a live map while you wait. The rules are in economy/shop.ts, the
// rider in economy/delivery.ts. Vehicles skip the bag: they are left on a road near you.
// Wide phones show a little more (class ck-w); a mobile held sideways gives about 200 px.

import type { Game } from '../game';
import { SHOP, TIP, bagMost, bagTotal, cannotBuy, cannotHave, cannotOrder, offerAt, priceFor, runningLow, shopItem, type Bag, type ShopItem, type ShopKind } from '../economy/shop';
import type { RideEnd, Rider } from '../economy/delivery';
import { WEAPONS } from '../combat/weapons';
import { ICONS } from './icons';
import { h, type MenuPage } from './menu';
import { drawRide } from './shopMap';
import { shopPicture } from './shopPictures';

type View = 'shop' | 'cart' | 'track';

const TABS: { kind: ShopKind; te: string; en: string; pic: string }[] = [
  { kind: 'weapon', te: 'Saamaanu', en: 'Weapons', pic: 'pistol' },
  { kind: 'ammo', te: 'Gundlu', en: 'Ammo', pic: 'ammo-pistol' },
  { kind: 'food', te: 'Thindi', en: 'Food', pic: 'pulusu' },
  { kind: 'vehicle', te: 'Bandlu', en: 'Vehicles', pic: 'auto' },
];
const RIDERS = ['Raju', 'Seenu', 'Suri', 'Chinna', 'Basha', 'Ramana'];
const LINES = [
  'Chai kosam aagaadu. Now flying!',
  'Shortcut telusu antunnadu. We hope so.',
  'Horn full, brakes nil.',
  'Signal? What signal?',
  'Phone lo maatladuthunnadu. Eyes on the road, ra!',
];
/** How a ride ended: heading, small line under it, what to do. */
const ENDS: Record<RideEnd, [string, string, string]> = {
  given: ['Vachesadu!', 'Delivered', 'Your bag is with you. Enjoy!'],
  road: ['Ayyo!', 'Rider knocked off', 'Your bag is on the road. Run, before someone takes it!'],
  friend: ['Ayyo!', 'Bag robbed', 'The whole bag is gone. Go and get them!'],
  lost: ['Dhaari ledu!', 'No way to you', 'The rider left your bag on the road, as near as possible.'],
};
const TICK_MS = 500;

const left = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const cash = (n: number): string => (n ? `${n} Kasulu` : 'Free');
const once = (i: ShopItem): boolean => !!i.food || !!i.freeBack || i.count === undefined;

function tapped(cls: string, label: string, run: () => void, kids: (Node | string)[]): HTMLButtonElement {
  const b = h('button', cls);
  b.type = 'button';
  b.append(...kids);
  b.setAttribute('aria-label', label);
  b.addEventListener('click', run);
  return b;
}
function icon(name: 'back' | 'close'): HTMLElement {
  const s = h('span', 'ic');
  s.innerHTML = ICONS[name];
  return s;
}
function pic(id: string, cls = 'ck-pic'): HTMLElement {
  const p = h('span', cls);
  p.append(shopPicture(id));
  return p;
}
function words(title: string, small: string): HTMLElement {
  const w = h('div', 'ck-words');
  w.append(h('b', '', title), h('span', '', small));
  return w;
}

class Chitikelo {
  readonly root = h('div', 'ck');
  private readonly bag: Bag = new Map();
  private view: View = 'shop';
  private tab: ShopKind = 'weapon';
  private tip = false;
  private note: { text: string; bad: boolean } | null = null;
  /** The ride on the tracking screen, and what is in its bag. */
  private ride: { rider: Rider; name: string; line: string; things: [string, number][] } | null = null;
  private timer = 0;
  private seen = '';

  constructor(
    private readonly game: Game,
    private readonly nav: { back(): void; close(): void },
  ) {}

  /** The app was opened: start in the shop, and keep the clock and the map moving while it shows. */
  open(): HTMLElement {
    this.view = 'shop';
    this.note = null;
    this.draw();
    clearInterval(this.timer);
    this.timer = window.setInterval(() => this.tick(), TICK_MS);
    return this.root;
  }

  private get inv(): Game['combat']['inv'] {
    return this.game.combat.inv;
  }
  private get money(): number {
    return this.game.econ.wallet.money;
  }
  private get offer(): string {
    return offerAt(Date.now()).id;
  }
  private get count(): number {
    let n = 0;
    for (const v of this.bag.values()) n += v;
    return n;
  }
  private get me(): { x: number; z: number } {
    return this.game.car ?? this.game.player;
  }
  private get low(): ReturnType<typeof runningLow> {
    return runningLow(this.inv, this.game.combat.health.hp, this.inv.current);
  }

  // --- what changes by itself ------------------------------------------------------------------

  /** Everything the shop and the bag show that can change without a tap. */
  private state(): string {
    const low = this.low;
    return [this.offer, this.money, low?.item.id, low?.left, this.game.econ.deliveries.riders.filter((r) => r.state === 'ride').length, this.inv.have.length, this.ride?.rider.end].join();
  }

  private tick(): void {
    if (!this.root.isConnected || this.root.offsetParent === null) {
      clearInterval(this.timer);
      this.timer = 0;
      return;
    }
    if (this.state() !== this.seen) return this.draw(true);
    if (this.view === 'track') return this.drawMap();
    const t = this.root.querySelector('.ck-time');
    if (t) t.textContent = left(offerAt(Date.now()).left);
    const s = this.root.querySelector('.ck-secs');
    const r = this.onWay();
    if (s && r) s.textContent = String(this.seconds(r));
  }

  private onWay(): Rider | null {
    if (this.ride?.rider.state === 'ride' && this.game.econ.deliveries.riders.includes(this.ride.rider)) return this.ride.rider;
    return null;
  }
  private seconds(r: Rider): number {
    return this.game.econ.deliveries.secondsLeft(r, this.me.x, this.me.z);
  }

  // --- taps ------------------------------------------------------------------------------------

  private go(v: View): void {
    this.view = v;
    this.note = null;
    this.draw();
  }

  private put(id: string, by: number): void {
    const n = (this.bag.get(id) ?? 0) + by;
    if (n > 0) this.bag.set(id, n);
    else this.bag.delete(id);
    // Bullets go with their gun.
    for (const other of [...this.bag.keys()]) if (cannotHave(shopItem(other)!, this.inv, this.bag)) this.bag.delete(other);
    this.note = null;
    if (!this.bag.size && this.view === 'cart') return this.go('shop');
    this.draw(true);
  }

  private buyVehicle(i: ShopItem): void {
    const r = this.game.econ.buy(i);
    this.note = { text: r.msg, bad: !r.ok };
    this.draw();
  }

  /** The last bag again: whatever of it can still be had. */
  private again(): void {
    this.bag.clear();
    for (const [id] of this.game.econ.lastBag) this.bag.set(id, 1); // guns first count for their bullets
    for (const [id, n] of this.game.econ.lastBag) {
      const most = bagMost(shopItem(id)!, this.inv, this.bag);
      if (most) this.bag.set(id, Math.min(n, most));
      else this.bag.delete(id);
    }
    if (this.bag.size) return this.go('cart');
    this.note = { text: 'You have all of that already', bad: true };
    this.draw();
  }

  private send(): void {
    const things: [string, number][] = [...this.bag];
    const r = this.game.econ.order(this.bag, this.tip);
    if (typeof r === 'string') {
      this.note = { text: r, bad: true };
      return this.draw(true);
    }
    const any = (list: readonly string[]): string => list[Math.floor(Math.random() * list.length)];
    this.ride = { rider: r, name: any(RIDERS), line: any(LINES), things };
    this.bag.clear();
    this.tip = false;
    this.go('track');
  }

  // --- drawing ---------------------------------------------------------------------------------

  private draw(keep = false): void {
    if (this.view === 'track' && !this.ride) this.view = 'shop';
    const at = keep ? (this.root.querySelector('.ck-scroll')?.scrollTop ?? 0) : 0;
    this.seen = this.state();
    this.root.className = `ck ck-${this.view}`;
    this.root.replaceChildren(this.head(), ...(this.view === 'shop' ? this.shop() : this.view === 'cart' ? this.basket() : this.track()));
    if (at) this.root.querySelector('.ck-scroll')?.scrollTo(0, at);
    if (this.view === 'track') this.drawMap();
  }

  private head(): HTMLElement {
    const bar = h('div', 'ck-head');
    const t = h('div', 'ck-name');
    const end = this.ride?.rider.end;
    if (this.view === 'shop') t.append(h('b', '', 'Chitikelo'), h('span', '', '10 seconds lo mee daggara'));
    else if (this.view === 'cart') t.append(h('b', '', 'Mee sanchi'), h('span', '', `Your bag · ${this.count} item${this.count === 1 ? '' : 's'}`));
    else t.append(h('b', '', end ? ENDS[end][0] : 'Vasthunnadu!'), h('span', '', end ? ENDS[end][1] : 'Rider on the way'));
    bar.append(tapped('ck-round', 'Back', () => (this.view === 'shop' ? this.nav.back() : this.go('shop')), [icon('back')]), t);
    if (this.view !== 'track') {
      const m = h('span', 'ck-money');
      m.append(h('span', 'ck-w', '🪙 '), String(this.money));
      bar.append(m);
    }
    bar.append(tapped('ck-round', 'Put the phone away', () => this.nav.close(), [icon('close')]));
    return bar;
  }

  private notes(): HTMLElement[] {
    return this.note ? [h('p', this.note.bad ? 'ck-msg bad' : 'ck-msg', this.note.text)] : [];
  }

  private stepper(i: ShopItem): HTMLElement {
    const n = this.bag.get(i.id)!;
    const s = h('span', 'ck-step');
    const more = tapped('', `One more ${i.name}`, () => this.put(i.id, 1), ['+']);
    more.disabled = n >= bagMost(i, this.inv, this.bag);
    s.append(tapped('', `One less ${i.name}`, () => this.put(i.id, -1), ['−']), h('b', '', String(n)), more);
    return s;
  }

  /** The button of a thing: Add, Added, how many, or why not. */
  private action(i: ShopItem, add = 'Add', out = 'Added'): HTMLElement {
    if (this.bag.has(i.id)) return once(i) ? tapped('ck-in', `Take ${i.name} out`, () => this.put(i.id, -1), [out]) : this.stepper(i);
    const why = i.kind === 'vehicle' ? cannotBuy(i, this.money, this.inv) : cannotHave(i, this.inv, this.bag);
    if (why === 'You have one') return h('span', 'ck-have', 'Undi');
    const b = i.kind === 'vehicle' ? tapped('ck-add', `Buy ${i.name}`, () => this.buyVehicle(i), ['Buy']) : tapped('ck-add', `Add ${i.name}`, () => this.put(i.id, 1), [add]);
    b.disabled = !!why || priceFor(i, this.inv, this.offer) > this.money - bagTotal(this.bag, this.inv, this.offer);
    if (why) b.title = why;
    return b;
  }

  private card(i: ShopItem): HTMLElement {
    const c = h('div', `ck-card k-${i.kind}`);
    const p = pic(i.id);
    const offer = i.id === this.offer;
    const cost = priceFor(i, this.inv, this.offer);
    p.title = i.about;
    if (offer) {
      const tag = h('span', 'ck-tag', 'Half');
      tag.append(h('span', 'ck-w', ' price'), ' ', h('span', 'ck-time', left(offerAt(Date.now()).left)));
      c.classList.add('offer');
      p.append(tag);
    }
    c.append(p, h('span', 'ck-title', i.name));
    if (i.kind === 'food') c.append(h('span', 'ck-about', i.about));
    if (i.kind === 'ammo' && !this.inv.have.includes(i.weapon!) && cannotHave(i, this.inv, this.bag)) c.append(h('span', 'ck-why', `${WEAPONS[i.weapon!].name} kavali`));
    const foot = h('div', 'ck-foot');
    const money = h('span', 'ck-cost');
    if (offer) money.append(h('s', '', String(i.price)));
    money.append(h('b', '', cost ? String(cost) : 'Free'));
    foot.append(money, this.action(i));
    c.append(foot);
    return c;
  }

  private shop(): HTMLElement[] {
    const mid = h('div', 'ck-mid');
    const rail = h('nav', 'ck-rail');
    const list = h('div', 'ck-scroll');
    rail.setAttribute('aria-label', 'Kinds');
    for (const t of TABS) {
      const b = tapped(this.tab === t.kind ? 'on' : '', t.en, () => {
        this.tab = t.kind;
        this.go('shop');
      }, [pic(t.pic, 'ck-ri'), h('b', '', t.te), h('span', '', t.en)]);
      if (this.tab === t.kind) b.setAttribute('aria-current', 'true');
      rail.append(b);
    }
    list.append(...this.notes());
    const rider = this.onWay();
    if (rider) {
      const row = h('div', 'ck-need ck-ride');
      const w = words('Vasthunnadu!', '');
      w.lastElementChild!.append(h('span', 'ck-secs', String(this.seconds(rider))), ' seconds');
      row.append(pic('rider', 'ck-ni'), w, tapped('ck-add', 'See where the rider is', () => this.go('track'), ['Map']));
      list.append(row);
    }
    const low = this.low;
    if (this.tab === 'weapon' && low) {
      const food = low.item.kind === 'food';
      const row = h('div', 'ck-need');
      row.append(pic(low.item.id, 'ck-ni'), words(food ? 'Debbalu ekkuva!' : 'Gundlu thakkuva!', food ? `Health: ${low.left}` : `${WEAPONS[low.item.weapon!].name}: ${low.left} left`), this.action(low.item, `Add ${priceFor(low.item, this.inv, this.offer)}`));
      list.append(row);
    }
    const last = this.game.econ.lastBag;
    if (this.tab === 'weapon' && last.length && !this.bag.size) {
      const minis = h('span', 'ck-minis');
      for (const [id] of last.slice(0, 3)) minis.append(pic(id, 'ck-mini'));
      list.append(tapped('ck-again', 'Order the last bag again', () => this.again(), [h('b', '', 'Malli ade'), minis, h('span', 'ck-ac', String(bagTotal(new Map(last), this.inv, this.offer)))]));
    }
    if (this.tab === 'vehicle') list.append(h('p', 'ck-note', 'No rider for these. Left on the road near you, yours until it blows up.'));
    const grid = h('div', 'ck-grid');
    // The offer first.
    const all = SHOP.filter((i) => i.kind === this.tab).sort((a, b) => Number(b.id === this.offer) - Number(a.id === this.offer));
    grid.append(...all.map((i) => this.card(i)));
    list.append(grid);
    mid.append(rail, list);
    if (!this.bag.size) return [mid];
    return [mid, tapped('ck-bar', 'Open your bag', () => this.go('cart'), [h('span', 'ck-dot', String(this.count)), h('b', '', 'Sanchi (Bag)'), h('span', 'ck-sum', cash(bagTotal(this.bag, this.inv, this.offer)))])];
  }

  private basket(): HTMLElement[] {
    const list = h('div', 'ck-scroll');
    const box = h('div', 'ck-lines');
    for (const id of this.bag.keys()) {
      const i = shopItem(id)!;
      const l = h('div', 'ck-line');
      l.append(pic(id, 'ck-li'), words(i.name, cash(priceFor(i, this.inv, this.offer))), this.action(i, 'Add', 'Take out'));
      box.append(l);
    }
    const tip = tapped(`ck-tip${this.tip ? ' on' : ''}`, 'Tip the rider', () => {
      this.tip = !this.tip;
      this.note = null;
      this.draw(true);
    }, [words('Speed ga raa', `Tip ${TIP}: rider comes twice as fast`), h('i', 'ck-sw')]);
    tip.setAttribute('aria-pressed', String(this.tip));
    const risk = h('p', 'ck-risk');
    risk.append(h('b', '', 'Jagratha! '), 'Someone knocks the rider off, the whole bag is theirs.');
    const why = cannotOrder(this.bag, this.money, this.inv, this.offer, this.tip);
    if (why && !this.note) list.append(h('p', 'ck-msg bad', why));
    list.append(...this.notes(), box, tip, risk);
    const name = h('b');
    name.append(h('span', 'ck-w', 'Pampinchu ('), 'Order', h('span', 'ck-w', ')'));
    const go = tapped('ck-bar go', 'Order now', () => this.send(), [name, h('span', 'ck-sum', cash(bagTotal(this.bag, this.inv, this.offer, this.tip)))]);
    go.disabled = !!why;
    return [list, go];
  }

  private track(): HTMLElement[] {
    const { rider, name, line, things } = this.ride!;
    const end = rider.end;
    const map = h('div', 'ck-map');
    map.append(h('canvas'));
    if (!end) {
      const l = h('div', 'ck-left');
      l.append(h('b', 'ck-secs', ''), h('span', '', 'seconds'));
      map.append(l);
    }
    const list = h('div', 'ck-scroll');
    const who = h('div', 'ck-who');
    who.append(pic('rider', 'ck-face'), words(`Rider ${name}`, end ? ENDS[end][2] : line));
    const steps = h('ol', 'ck-steps');
    const done = end === 'given';
    for (const [t, on] of [['Packed', 'ok'], ['On the way', done ? 'ok' : 'now'], ['Vachaadu', done ? 'ok' : '']]) steps.append(h('li', on, t));
    const bag = h('div', 'ck-bag');
    for (const [id, n] of things) {
      const p = pic(id, 'ck-bi');
      p.append(h('span', 'ck-n', `×${n}`));
      bag.append(p);
    }
    list.append(steps, who, bag);
    return end ? [map, list, tapped('ck-bar', 'Back to the shop', () => this.go('shop'), [h('b', '', 'Inka kavala? (Shop)')])] : [map, list];
  }

  private drawMap(): void {
    const c = this.root.querySelector('canvas');
    const r = this.ride?.rider;
    if (!c || !r) return;
    const s = this.root.querySelector('.ck-secs');
    if (s) s.textContent = String(this.seconds(r));
    const g = this.game.life.graph;
    drawRide(c, g.map, r.trail, this.game.econ.deliveries.wayLeft(r, this.me.x, this.me.z));
  }
}

export function shopPage(game: Game, nav: { back(): void; close(): void }): MenuPage {
  const app = new Chitikelo(game, nav);
  return { id: 'shop', title: 'Chitikelo', full: true, render: () => app.open() };
}
