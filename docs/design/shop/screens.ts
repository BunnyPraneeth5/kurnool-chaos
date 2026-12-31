// The new shop as a sample you can tap through (A.15d): shop, cart, tracking. Not in the game.
// Things and prices are the game's own (src/economy/shop.ts); money, ammo and the rider are made up.
import { SHOP, type ShopItem, type ShopKind } from '../../../src/economy/shop';
import { WEAPONS } from '../../../src/combat/weapons';
import type { Pt } from '../../../src/map/types';
import { h } from '../../../src/ui/menu';
import { ICONS } from '../../../src/ui/icons';
import { strokeRoute } from '../../../src/ui/routeMap';
import { picture, riderPicture } from './pictures';

export type View = 'shop' | 'cart' | 'track';
export interface Way { roads: { pts: readonly Pt[]; width: number }[]; line: readonly Pt[]; me: Pt }

const TABS: { kind: ShopKind; te: string; en: string; pic: string }[] = [
  { kind: 'weapon', te: 'Saamaanu', en: 'Weapons', pic: 'pistol' },
  { kind: 'ammo', te: 'Gundlu', en: 'Ammo', pic: 'ammo-pistol' },
  { kind: 'food', te: 'Thindi', en: 'Food', pic: 'pulusu' },
  { kind: 'vehicle', te: 'Bandlu', en: 'Vehicles', pic: 'auto' },
];
const MONEY = 480, TIP = 10, OFFER = 'coconut', HAVE = ['bat', 'pistol'];
const item = (id: string): ShopItem => SHOP.find((i) => i.id === id)!;
const cost = (i: ShopItem): number => (i.id === OFFER ? i.price / 2 : i.price);

export class ShopSample {
  readonly root = h('div', 'ck');
  readonly cart = new Map<string, number>();
  tab: ShopKind = 'weapon';
  tip = false;
  /** 0 to 1: how far the rider is */
  done = 0.45;
  constructor(public view: View, private readonly way: Way | null) { this.draw(); }

  private get total(): number { let t = 0; for (const [id, n] of this.cart) t += cost(item(id)) * n; return t; }
  private get count(): number { let t = 0; for (const n of this.cart.values()) t += n; return t; }
  private add(id: string, by: number): void {
    const n = (this.cart.get(id) ?? 0) + by;
    if (n > 0) this.cart.set(id, n); else this.cart.delete(id);
    if (!this.cart.size && this.view === 'cart') this.view = 'shop';
    this.draw(true);
  }
  private go(v: View): void { this.view = v; this.draw(); }

  draw(keep = false): void {
    const at = this.root.querySelector('.ck-scroll')?.scrollTop ?? 0;
    this.root.className = `ck ck-${this.view}`;
    this.root.replaceChildren(this.head(), ...(this.view === 'shop' ? this.shop() : this.view === 'cart' ? this.basket() : this.track()));
    if (keep) this.root.querySelector('.ck-scroll')?.scrollTo(0, at);
  }

  private tapped(cls: string, label: string, run: () => void, kids: (Node | string)[] = [label]): HTMLButtonElement {
    const b = h('button', cls) as HTMLButtonElement;
    b.type = 'button';
    b.append(...kids);
    b.setAttribute('aria-label', label);
    b.addEventListener('click', run);
    return b;
  }
  /** Words with a part that only a wide phone shows. */
  private wide(cls: string, a: string, more: string, b = ''): HTMLElement { const s = h('span', cls); s.append(a, h('span', 'ck-w', more), b); return s; }
  private icon(name: keyof typeof ICONS): HTMLElement { const s = h('span', 'ic'); s.innerHTML = ICONS[name]; return s; }
  private pic(id: string, cls = 'ck-pic'): HTMLElement { const p = h('span', cls), i = document.createElement('img'); i.src = picture(id); i.alt = ''; p.append(i); return p; }

  private head(): HTMLElement {
    const bar = h('div', 'ck-head'), t = h('div', 'ck-name');
    if (this.view === 'shop') t.append(h('b', 'ck-logo', 'Chitikelo'), h('span', '', '10 seconds lo mee daggara'));
    else if (this.view === 'cart') t.append(h('b', '', 'Mee sanchi'), h('span', '', `Your bag · ${this.count} items`));
    else t.append(h('b', '', 'Vasthunnadu!'), h('span', '', 'Rider on the way'));
    bar.append(this.tapped('ck-round', 'Back', () => this.go('shop'), [this.icon('back')]), t);
    if (this.view === 'shop') bar.append(((m) => (m.append(h('span', 'ck-w', '🪙 '), String(MONEY)), m))(h('span', 'ck-money')));
    bar.append(this.tapped('ck-round', 'Put the phone away', () => {}, [this.icon('close')]));
    return bar;
  }

  private stepper(id: string): HTMLElement {
    const n = this.cart.get(id)!, s = h('span', 'ck-step');
    s.append(this.tapped('', `One less ${item(id).name}`, () => this.add(id, -1), ['−']), h('b', '', String(n)), this.tapped('', `One more ${item(id).name}`, () => this.add(id, 1), ['+']));
    return s;
  }

  private card(i: ShopItem): HTMLElement {
    const c = h('div', `ck-card k-${i.kind}`), p = this.pic(i.id), veh = i.kind === 'vehicle';
    if (i.id === OFFER) { c.classList.add('offer'); p.append(this.wide('ck-tag', 'Half', ' price', ' 2:41')); }
    c.append(p, h('span', 'ck-title', i.name));
    const need = i.kind === 'ammo' && !HAVE.includes(i.weapon!) && !this.cart.has(i.weapon!);
    if (need) c.append(h('span', 'ck-why', `${WEAPONS[i.weapon!].name} kavali`));
    const foot = h('div', 'ck-foot'), cash = h('span', 'ck-cost');
    if (i.id === OFFER) cash.append(h('s', '', String(i.price)));
    cash.append(h('b', '', String(cost(i))));
    foot.append(cash);
    const one = (i.weapon && i.count === undefined) || i.freeBack;
    if (one && HAVE.includes(i.weapon!)) foot.append(h('span', 'ck-have', 'Undi'));
    else if (this.cart.has(i.id)) foot.append(one ? this.tapped('ck-in', `Take ${i.name} out`, () => this.add(i.id, -1), ['Added']) : this.stepper(i.id));
    else {
      const b = this.tapped('ck-add', veh ? `Buy ${i.name}` : `Add ${i.name}`, () => { if (!veh) this.add(i.id, 1); }, [veh ? 'Buy' : 'Add']);
      b.disabled = cost(i) > MONEY - this.total || need;
      foot.append(b);
    }
    c.append(foot);
    return c;
  }

  private shop(): HTMLElement[] {
    const mid = h('div', 'ck-mid'), rail = h('nav', 'ck-rail'), list = h('div', 'ck-scroll');
    rail.setAttribute('aria-label', 'Kinds');
    for (const t of TABS) {
      const b = this.tapped(this.tab === t.kind ? 'on' : '', t.en, () => { this.tab = t.kind; this.draw(); }, [this.pic(t.pic, 'ck-ri'), h('b', '', t.te), h('span', '', t.en)]);
      if (this.tab === t.kind) b.setAttribute('aria-current', 'true');
      rail.append(b);
    }
    if (this.tab === 'weapon') {
      const need = h('div', 'ck-need'), words = h('div', 'ck-words');
      words.append(h('b', '', 'Gundlu thakkuva!'), h('span', '', 'Pistol: 3 left'));
      need.append(this.pic('ammo-pistol', 'ck-ni'), words, this.cart.has('ammo-pistol') ? this.stepper('ammo-pistol') : this.tapped('ck-add', 'Add pistol bullets', () => this.add('ammo-pistol', 1), ['Add 40']));
      const again = this.tapped('ck-again', 'Order the last bag again', () => { this.cart.clear(); for (const id of ['balloon', 'slipper', 'ragi']) this.cart.set(id, 1); this.go('cart'); }, [h('b', '', 'Malli ade'), h('span', 'ck-minis', ''), h('span', 'ck-ac', '55')]);
      for (const id of ['balloon', 'slipper', 'ragi']) again.children[1].append(this.pic(id, 'ck-mini'));
      list.append(need, again);
    }
    if (this.tab === 'vehicle') list.append(h('p', 'ck-note', 'No rider for these. Left on the road near you, yours until it blows up.'));
    const grid = h('div', 'ck-grid');
    const all = SHOP.filter((i) => i.kind === this.tab);
    // Today's offer first.
    all.sort((a, b) => Number(b.id === OFFER) - Number(a.id === OFFER));
    grid.append(...all.map((i) => this.card(i)));
    list.append(grid);
    mid.append(rail, list);
    const out: HTMLElement[] = [mid];
    if (this.count) out.push(this.tapped('ck-bar', 'Open your bag', () => this.go('cart'), [h('span', 'ck-dot', String(this.count)), h('b', '', 'Sanchi (Bag)'), h('span', 'ck-sum', `${this.total} Kasulu`)]));
    return out;
  }

  private basket(): HTMLElement[] {
    const list = h('div', 'ck-scroll'), box = h('div', 'ck-lines');
    for (const id of this.cart.keys()) {
      const i = item(id), l = h('div', 'ck-line'), w = h('div', 'ck-words');
      w.append(h('b', '', i.name), h('span', '', `${cost(i)} Kasulu`));
      l.append(this.pic(id, 'ck-li'), w, i.freeBack || (i.weapon && i.count === undefined) ? this.tapped('ck-in', `Take ${i.name} out`, () => this.add(id, -1), ['Take out']) : this.stepper(id));
      box.append(l);
    }
    const tip = this.tapped(`ck-tip${this.tip ? ' on' : ''}`, 'Tip the rider', () => { this.tip = !this.tip; this.draw(true); }, [h('i', 'ck-sw')]), tw = h('div', 'ck-words');
    tip.setAttribute('aria-pressed', String(this.tip));
    tw.append(h('b', '', 'Speed ga raa'), h('span', '', `Tip ${TIP}: rider comes twice as fast`));
    tip.prepend(tw);
    const risk = h('p', 'ck-risk');
    risk.append(h('b', '', 'Jagratha! '), 'Someone knocks the rider off, the whole bag is theirs.');
    list.append(box, tip, risk);
    const sum = this.total + (this.tip ? TIP : 0);
    return [list, this.tapped('ck-bar go', 'Order now', () => this.go('track'), [((b) => (b.append(h('span', 'ck-w', 'Pampinchu ('), 'Order', h('span', 'ck-w', ')')), b))(h('b')), h('span', 'ck-sum', `${sum} Kasulu`)])];
  }

  private track(): HTMLElement[] {
    const map = h('div', 'ck-map'), left = h('div', 'ck-left'), secs = Math.max(1, Math.round((1 - this.done) * 14));
    if (this.way) map.append(drawWay(this.way, this.done));
    left.append(h('b', '', String(secs)), h('span', '', 'seconds'));
    map.append(left);
    const list = h('div', 'ck-scroll'), who = h('div', 'ck-who'), face = h('span', 'ck-face'), im = document.createElement('img'), w = h('div', 'ck-words');
    im.src = riderPicture();
    im.alt = 'Rider on a green scooter';
    face.append(im);
    w.append(h('b', '', 'Rider Raju'), h('span', '', 'Chai kosam aagaadu. Now flying!'));
    who.append(face, w);
    const steps = h('ol', 'ck-steps');
    for (const [t, on] of [['Packed', 'ok'], ['On the way', 'now'], ['Vachaadu', '']]) steps.append(h('li', on, t));
    const bag = h('div', 'ck-bag');
    for (const [id, n] of this.cart) { const p = this.pic(id, 'ck-bi'); p.append(h('span', '', `×${n}`)); bag.append(p); }
    list.append(steps, who, bag);
    return [map, list];
  }
}

/** The streets around you, the way left in red, the scooter and you. */
function drawWay(way: Way, done: number): HTMLCanvasElement {
  const c = document.createElement('canvas'), W = (c.width = 720), H = (c.height = 560), g = c.getContext('2d')!;
  const xs = way.line.map((p) => p[0]), zs = way.line.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((W - 220) / Math.max(40, x1 - x0), (H - 230) / Math.max(40, z1 - z0));
  const to = (x: number, z: number): [number, number] => [(x - (x0 + x1) / 2) * k + W / 2, (z - (z0 + z1) / 2) * k + H / 2 + 20];
  g.fillStyle = '#efe3c9';
  g.fillRect(0, 0, W, H);
  g.lineCap = g.lineJoin = 'round';
  for (const [colour, more] of [['#d8c7a4', 5], ['#fffaf0', 0]] as const) for (const r of way.roads) {
    g.strokeStyle = colour;
    g.lineWidth = r.width * k * 0.8 + more;
    g.beginPath();
    r.pts.forEach(([x, z], i) => (i ? g.lineTo(...to(x, z)) : g.moveTo(...to(x, z))));
    g.stroke();
  }
  const len: number[] = [0];
  for (let i = 1; i < way.line.length; i++) len.push(len[i - 1] + Math.hypot(way.line[i][0] - way.line[i - 1][0], way.line[i][1] - way.line[i - 1][1]));
  const s = len[len.length - 1] * done, i = Math.max(1, len.findIndex((l) => l >= s)), f = (s - len[i - 1]) / (len[i] - len[i - 1] || 1), a = way.line[i - 1], b = way.line[i], here: Pt = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  g.setLineDash([4, 18]);
  g.strokeStyle = '#a8916a';
  g.lineWidth = 8;
  g.beginPath();
  [...way.line.slice(0, i), here].forEach(([x, z], n) => (n ? g.lineTo(...to(x, z)) : g.moveTo(...to(x, z))));
  g.stroke();
  g.setLineDash([]);
  strokeRoute(g, [here, ...way.line.slice(i)], to, 13, '#e8452c');
  const dot = (p: Pt, r: number, fill: string): [number, number] => { const [x, y] = to(...p); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 6; g.strokeStyle = '#101010'; g.stroke(); return [x, y]; };
  const [mx, my] = dot(way.me, 17, '#ffd21f');
  g.font = "800 34px 'Baloo 2', system-ui, sans-serif";
  g.textAlign = 'center';
  g.lineWidth = 9;
  g.strokeStyle = '#fffaf0';
  g.fillStyle = '#101010';
  g.strokeText('Nuvvu', mx, my + 54);
  g.fillText('Nuvvu', mx, my + 54);
  const [rx, ry] = dot(here, 36, '#1e8f4e');
  g.font = '40px system-ui, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('🛵', rx, ry + 3);
  return c;
}
