// Automatic slow-down handling (task M.13). When the game runs under 25 fps for 10 seconds
// it steps down one level, with a message: no sun shadows, no motion blur, resolution 1x, no lamp glow, then 0.75x, then half the traffic
// and pedestrians. Only when graphics quality is Auto or Low (a player who picked High keeps
// it). Seconds hidden, in the menu or loading do not count. Pure logic, tested.

export const SLOW_FPS = 25;
export const SLOW_S = 10;

export type Step = 'noShadow' | 'noBlur' | 'ratio1' | 'noGlow' | 'ratio075' | 'fewer';

export interface QualityNow {
  pixelRatio: number;
  /** real shadows from the sun and moon (high graphics, sunShadow.ts) */
  shadow?: boolean;
  /** motion blur is being drawn (speedBlur.ts) */
  blur?: boolean;
  /** lamps glow (high graphics, glow.ts) */
  glow: boolean;
  /** traffic already halved */
  fewer: boolean;
}

/** The next step down from where we are, or null when there is nothing left to lower. */
export function nextStep(q: QualityNow): Step | null {
  if (q.shadow) return 'noShadow';
  if (q.blur) return 'noBlur';
  if (q.pixelRatio > 1) return 'ratio1';
  if (q.glow) return 'noGlow';
  if (q.pixelRatio > 0.75) return 'ratio075';
  if (!q.fewer) return 'fewer';
  return null;
}

/** Counts slow seconds; says when to step down. */
export class SlowWatch {
  private slow = 0;
  private frames = 0;
  private t = 0;

  /**
   * One frame of `dt` seconds. `counts`: the game is on screen and playing. Returns true when
   * the last 10 s of play averaged under 25 fps (then it starts counting again).
   */
  frame(dt: number, counts: boolean): boolean {
    if (!counts || dt <= 0 || dt > 1) return false;
    this.frames++;
    this.t += dt;
    if (this.t < 1) return false;
    // One second sampled.
    const fps = this.frames / this.t;
    this.frames = 0;
    this.t = 0;
    this.slow = fps < SLOW_FPS ? this.slow + 1 : 0;
    if (this.slow < SLOW_S) return false;
    this.slow = 0;
    return true;
  }
}

// Automatic sharpness (Bunny, 2027-01-02): a little fewer pixels while it is slow, back up when it
// is smooth again. Shadows, glow and details stay. Works before the slow-down above has to.

/** Under this many frames a second the picture gets less sharp; over that many it may get sharper again. */
const DROP_FPS = 48, RAISE_FPS = 56;
/** One step; never under this; and this many smooth seconds before a step up. */
const STEP = 0.87, LEAST = 0.7, CALM_S = 5;
/** A step up that turns out too much makes the next try wait twice as long, at most this (s). */
const MOST_WAIT_S = 80;
/** Fewer pixels must bring this much, or something else is slow and the picture goes back to sharp for a while (s). */
const WORTH = 1.08, LEAVE_S = 60;

export class Sharpness {
  ratio: number;
  private frames = 0;
  private t = 0;
  private calm = 0;
  private wait = CALM_S;
  private raised = false;
  /** frames a second before the first step down */
  private before = 0;
  private leave = 0;

  constructor(private most: number) {
    this.ratio = most;
  }

  /** The sharpest it may be: the quality setting, or less on a device that turned out slow. */
  get limit(): number {
    return this.most;
  }

  setLimit(most: number): void {
    this.most = most;
    this.ratio = Math.min(this.ratio, most);
    this.before = 0;
  }

  /** One frame of `dt` seconds; `counts`: the game is on screen and playing. True when `ratio` changed. */
  frame(dt: number, counts: boolean): boolean {
    if (!counts || dt <= 0 || dt > 1) {
      this.frames = this.t = 0;
      return false;
    }
    this.frames++;
    this.t += dt;
    if (this.t < 1) return false;
    const fps = this.frames / this.t, was = this.ratio, least = Math.min(LEAST, this.most);
    this.frames = this.t = 0;
    if (this.leave > 0) {
      this.leave--;
      return false;
    }
    if (fps < DROP_FPS) {
      this.calm = 0;
      if (this.raised) this.wait = Math.min(MOST_WAIT_S, this.wait * 2);
      this.raised = false;
      if (this.ratio > least) {
        if (this.ratio === this.most) this.before = fps;
        this.ratio = Math.max(least, this.ratio * STEP);
      } else if (this.before && fps < this.before * WORTH) {
        this.ratio = this.most; // it is not the pixels
        this.leave = LEAVE_S;
      }
    } else if (fps > RAISE_FPS && this.ratio < this.most) {
      if (++this.calm >= this.wait) {
        this.calm = 0;
        this.raised = true;
        this.ratio = Math.min(this.most, this.ratio / STEP);
      }
    } else {
      this.calm = 0;
      if (fps > RAISE_FPS) this.raised = false; // sharp and smooth
    }
    return this.ratio !== was;
  }
}
