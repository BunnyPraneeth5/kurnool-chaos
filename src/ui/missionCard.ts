import { h } from './menu';
import { dock } from './dock';

// What a mission shows (task A.7c): the card that offers it, the line at the bottom while it runs (with a
// button to stop it), and the big words when it starts and ends.

const BANNER_MS = 4500;

export interface Offer {
  from: string;
  text: string;
  yes: string;
}

export class MissionCard {
  private readonly card = h('div', 'standcard');
  private readonly bar = h('div');
  private readonly text = h('span', 'missiontext');
  private readonly banner = h('div');
  private bannerT = 0;
  private shown: Offer | null = null;
  private barKey = '';
  onYes: () => void = () => {};
  onNo: () => void = () => {};
  onStop: () => void = () => {};

  constructor() {
    this.card.id = 'missioncard';
    this.bar.id = 'missionbar';
    this.banner.id = 'missionbanner';
    this.card.hidden = this.bar.hidden = this.banner.hidden = true;
    this.banner.setAttribute('role', 'status');
    const stop = h('button', 'missionstop', '✕');
    stop.type = 'button';
    stop.title = 'Stop this mission';
    stop.setAttribute('aria-label', 'Stop this mission');
    stop.addEventListener('click', () => this.onStop());
    this.bar.append(this.text, stop);
    dock().append(this.card, this.bar, this.banner);
    // On a laptop: Y and N, so you need not let go of the wheel.
    window.addEventListener('keydown', (e) => {
      if (!this.shown || e.repeat || document.activeElement instanceof HTMLInputElement) return;
      if (e.code === 'KeyY') this.onYes();
      else if (e.code === 'KeyN') this.onNo();
    });
  }

  offer(o: Offer | null): void {
    if (o === this.shown) return;
    this.shown = o;
    this.card.hidden = !o;
    if (!o) return;
    const button = (label: string, key: string, className: string, run: () => void): HTMLButtonElement => {
      const b = h('button', className);
      b.type = 'button';
      b.append(h('b', '', label), h('kbd', '', key));
      b.addEventListener('click', run);
      return b;
    };
    const words = h('div', 'cardnote');
    words.append(h('div', 'stallname', o.from), h('div', '', o.text));
    this.card.replaceChildren(words, button(o.yes, 'Y', 'stallbuy', () => this.onYes()), button('Not now', 'N', 'stallbuy no', () => this.onNo()));
  }

  /** The line at the bottom, or nothing. */
  line(l: { icon: string; title: string; goal: string; right: string } | null): void {
    this.bar.hidden = !l;
    if (!l) return;
    const key = `${l.title}|${l.goal}|${l.right}`;
    if (key === this.barKey) return;
    this.barKey = key;
    this.text.replaceChildren(h('span', 'ei', l.icon), h('b', '', l.title), h('span', 'eg', l.goal), h('em', '', l.right));
  }

  say(big: string, small: string): void {
    this.banner.replaceChildren(h('b', '', big), h('span', '', small));
    this.banner.hidden = false;
    clearTimeout(this.bannerT);
    this.bannerT = window.setTimeout(() => (this.banner.hidden = true), BANNER_MS);
  }
}
