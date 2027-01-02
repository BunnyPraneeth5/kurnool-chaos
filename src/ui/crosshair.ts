// The crosshair (throws: task P.1; guns: plan 11 and 12): where a shot or a throw goes. In the
// middle of the screen, except for a driver, whose shot goes straight ahead of the vehicle. A cross for guns, a ring for throws. Gold when it will hit somebody, a red mark
// when a wall is in the way of your gun.

export class Crosshair {
  private readonly el: HTMLDivElement;
  private readonly label: HTMLSpanElement;
  private shown = false;
  private last = '';
  private spot = '';

  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'crosshair';
    this.el.hidden = true;
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = '<i></i>';
    this.label = document.createElement('span');
    this.el.appendChild(this.label);
    document.body.appendChild(this.el);
  }

  show(gun: boolean, locked: boolean, blocked: boolean, text: string, at: { x: number; y: number } | null = null): void {
    const spot = at ? `${at.x.toFixed(0)}px ${at.y.toFixed(0)}px` : '';
    if (spot !== this.spot) {
      this.spot = spot;
      this.el.style.left = at ? `${at.x.toFixed(0)}px` : '';
      this.el.style.top = at ? `${at.y.toFixed(0)}px` : '';
    }
    if (!this.shown) {
      this.shown = true;
      this.el.hidden = false;
    }
    this.el.classList.toggle('gun', gun);
    this.el.classList.toggle('locked', locked && !blocked);
    this.el.classList.toggle('blocked', blocked);
    if (text !== this.last) {
      this.last = text;
      this.label.textContent = text;
      this.label.hidden = !text;
    }
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.el.hidden = true;
  }
}
