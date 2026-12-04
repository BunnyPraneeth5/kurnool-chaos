// The throw crosshair (task P.1): a ring where a throw will go, gold when a friend, person or
// vehicle is locked on, with what you are throwing under it. Phones: the middle of the screen
// (turn the camera to aim); laptops: it follows the mouse.

export class Crosshair {
  private readonly el: HTMLDivElement;
  private readonly label: HTMLSpanElement;
  private shown = false;
  private last = '';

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

  /** Show at (x, y), -1..1 across and up the screen. */
  show(x: number, y: number, locked: boolean, text: string): void {
    if (!this.shown) {
      this.shown = true;
      this.el.hidden = false;
    }
    this.el.style.transform = `translate(${((x + 1) / 2) * window.innerWidth}px, ${((1 - y) / 2) * window.innerHeight}px)`;
    this.el.classList.toggle('locked', locked);
    if (text !== this.last) {
      this.last = text;
      this.label.textContent = text;
    }
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.el.hidden = true;
  }
}
