import type { Game } from '../game';
import { WEAPONS, type WeaponId } from '../combat/weapons';
import type { HomeSpot } from '../economy/home';
import { GARAGE_SPOTS } from '../economy/homeSave';
import { sound } from '../audio/sound';
import { h } from './menu';
import { dock } from './dock';

// The cards of your home (task A.7b): stand at the bed, the weapon cupboard or the garage and it
// shows what you can do there. What happens is in src/economy/home.ts.

/** Where in the day you wake up (world/daytime.ts). */
const MORNING = 0.06, NIGHT = 0.74;
/** How long the screen goes dark, half of it each way (ms). */
const DARK_MS = 1400;

export class HomeCard {
  private readonly el = h('div', 'standcard');
  private readonly dark = h('div');
  private spot: HomeSpot | null = null;
  /** what the card shows now; built again when it changes */
  private shown = '';
  private asleep = false;

  constructor(private readonly game: Game) {
    this.el.id = 'homecard';
    this.el.hidden = true;
    this.dark.id = 'sleepdark';
    dock().append(this.el);
    document.body.append(this.dark);
  }

  /** Per frame. */
  update(): void {
    this.spot = this.asleep ? null : this.game.home.spot();
    const now = this.key();
    if (now === this.shown) return;
    this.shown = now;
    this.el.hidden = !this.spot;
    this.el.className = `standcard ${this.spot ?? ''}`;
    this.el.replaceChildren(...(this.spot === 'bed' ? this.bed() : this.spot === 'cupboard' ? this.cupboard() : this.spot === 'garage' ? this.garage() : this.spot === 'guest' ? [h('div', 'stallname', 'Not your villa'), h('div', 'cardnote', `Yours is ${this.game.home.name}`)] : []));
  }

  /** Everything the card depends on. */
  private key(): string {
    const g = this.game, home = g.home;
    if (!this.spot) return '';
    if (this.spot === 'guest') return 'guest';
    if (this.spot === 'bed') return `bed|${home.cannotSleep()}`;
    if (this.spot === 'garage') return `garage|${home.garage().map((c) => `${c.name}${c.here}`)}`;
    const list = (x: { have: readonly WeaponId[]; ammo: Partial<Record<WeaponId, number>> }): string => x.have.map((id) => `${id}${x.ammo[id] ?? ''}`).join();
    return `cupboard|${list(g.combat.own)}|${list(home.cupboard)}`;
  }

  private button(name: string, about: string, run: () => void, why: string | null = null): HTMLButtonElement {
    const b = h('button', 'stallbuy');
    b.type = 'button';
    b.append(h('b', '', name));
    if (about) b.append(h('span', '', about));
    b.disabled = !!why;
    b.title = why ?? '';
    b.addEventListener('click', run);
    return b;
  }

  private bed(): HTMLElement[] {
    const { home } = this.game, why = home.cannotSleep();
    const title = h('div', 'stallname', 'Bed');
    if (!home.alone) return [title, this.button('Rest', 'Full health', () => this.sleep(null), why), h('div', 'cardnote', why ?? 'In a room the time is the same for everyone')];
    const out: HTMLElement[] = [title, this.button('Till morning', 'Full health', () => this.sleep(MORNING), why), this.button('Till night', 'Full health', () => this.sleep(NIGHT), why)];
    if (why) out.push(h('div', 'cardnote', why));
    return out;
  }

  private sleep(phase: number | null): void {
    const { game } = this;
    if (this.asleep || game.home.cannotSleep()) return;
    this.asleep = true;
    this.dark.classList.add('on');
    setTimeout(() => {
      game.home.sleep(phase);
      this.dark.classList.remove('on');
      this.asleep = false;
      sound.cue('star');
      game.toast(phase === null ? 'Rest teesukunnav! Health is full' : phase === MORNING ? 'Tellarindi! Good morning, health is full' : 'Raatri ayyindi! It is night, health is full');
    }, DARK_MS / 2);
  }

  private cupboard(): HTMLElement[] {
    const { home, combat } = this.game, cup = home.cupboard;
    const title = h('div', 'stallname', 'Weapon cupboard');
    const row = (name: string, from: { have: readonly WeaponId[]; ammo: Partial<Record<WeaponId, number>> }, none: string, run: (id: WeaponId) => void): HTMLElement => {
      const r = h('div', 'cardrow'), ids = from.have.filter((id) => id !== 'fists');
      r.append(h('span', 'cardnote', ids.length ? name : none));
      for (const id of ids) r.append(this.button(WEAPONS[id].name, from.ammo[id] === undefined ? '' : `${from.ammo[id]}`, () => {
        run(id);
        sound.cue('getIn');
      }));
      return r;
    };
    return [
      title,
      row('Put in:', combat.own, 'You carry no weapons', (id) => home.put(id)),
      row('Take out:', cup, home.alone ? 'Empty. What you put in stays here, even when you close the game' : 'Empty. What you put in stays here until you leave the room', (id) => home.take(id)),
    ];
  }

  private garage(): HTMLElement[] {
    const { home } = this.game, cars = home.garage();
    const title = h('div', 'stallname', home.alone ? `Garage ${cars.length}/${GARAGE_SPOTS}` : 'Garage');
    if (!home.alone) return [title, h('div', 'cardnote', 'Drive in and stop: your vehicle is repaired')];
    const out: HTMLElement[] = [title];
    if (cars.length) out.push(h('div', 'cardnote', cars.map((c) => (c.here ? c.name : `${c.name} (out)`)).join(' · ')));
    out.push(h('div', 'cardnote', 'Park inside and get out: repaired, and still here next time you play'));
    return out;
  }
}
