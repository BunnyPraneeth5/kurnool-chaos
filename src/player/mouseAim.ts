// Aiming with the mouse on laptops (plan 11, January 2027): a click hands the mouse to the game,
// then it turns the view (look.ts), the left button attacks and the right one aims closer or
// cancels a throw. Esc gives it back; menus, wheels and vehicles get it back by themselves.

export class MouseAim {
  /** the left button is down */
  held = false;
  /** the right button is down */
  aiming = false;
  private click = false;
  private right = false;
  private armed = false;
  /** the player gave us the mouse and did not take it back: hold it again after a menu */
  private wanted = false;
  /** we let go of it ourselves */
  private ours = false;
  private asking = false;

  constructor(
    private readonly el: HTMLElement,
    private readonly on: boolean,
    private readonly failed: () => void,
  ) {
    if (!on) return;
    // mousedown, not pointerdown: that one only comes for the first of two buttons.
    el.addEventListener('mousedown', (e) => {
      if (!this.armed) return;
      if (!this.locked) {
        if (e.button === 0) this.ask(true);
        return;
      }
      if (e.button === 0) this.held = this.click = true;
      if (e.button === 2) this.aiming = this.right = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.held = false;
      if (e.button === 2) this.aiming = false;
    });
    document.addEventListener('pointerlockchange', () => {
      if (this.locked) {
        this.wanted = true;
        return;
      }
      this.clear();
      if (!this.ours) this.wanted = false; // Esc
      this.ours = false;
    });
  }

  get locked(): boolean {
    return this.on && document.pointerLockElement === this.el;
  }

  /** Every step: `armed`: something to aim with in hand; `free`: no menu or wheel needs the mouse. */
  update(armed: boolean, free: boolean): void {
    this.armed = armed && free;
    if (!this.on) return;
    if (!this.armed && this.locked && !this.ours) {
      this.ours = true;
      document.exitPointerLock();
    } else if (this.armed && this.wanted && !this.locked && !this.asking) this.ask(false);
  }

  /** True once for each click. */
  pressed(): boolean {
    const c = this.click;
    this.click = false;
    return c;
  }

  /** True once for each click of the right button. */
  takeRight(): boolean {
    const r = this.right;
    this.right = false;
    return r;
  }

  private clear(): void {
    this.held = this.aiming = this.click = this.right = false;
  }

  private ask(clicked: boolean): void {
    this.asking = true;
    const no = (): void => {
      this.wanted = false; // the hint line says to click
      if (clicked) this.failed();
    };
    const done = (): void => {
      this.asking = false;
    };
    // Older browsers return nothing here.
    const p = this.el.requestPointerLock() as Promise<void> | undefined;
    if (p) p.catch(no).finally(done);
    else done();
  }
}
