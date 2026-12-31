// When you get a police star (Bunny, 2026-12-31): never straight away. A crime needs someone
// who saw it. A person on the street rings the police, which takes about 10 seconds; stop them
// and the call is cut, get far away and the police only search the place. Police who see it
// themselves need no call, just a moment. One star at a time, and the last two are earned.
// Pure rules, no scene: src/ai/life.ts finds the witnesses and runs the police.

/**
 * hit: hurt or ran over a person; steal: took a vehicle from traffic; shoot: shot at a vehicle;
 * wreck: wrecked one; officer: hit an officer or a police vehicle; shootPolice: shot at them;
 * wreckPolice: wrecked a police vehicle.
 */
export type Crime = 'hit' | 'steal' | 'shoot' | 'wreck' | 'officer' | 'shootPolice' | 'wreckPolice';

/** A call to the police takes this long. */
export const CALL_S = 10;
/** Police who saw it shout first; the star comes this much later. */
export const REACT_S = 2;
/** Between two stars from the police seeing you. */
export const STAR_GAP_S = 5;
/** This far from the crime when the call ends: they do not know where you went. */
export const FAR_M = 70;
/** Chased (seen) this long at 3 stars brings the fourth. */
export const HOLD_OUT_S = 30;

/** How bad a crime is against another one at the same moment. */
const WEIGHT: Record<Crime, number> = { hit: 0, steal: 0, shoot: 0, wreck: 0, officer: 1, shootPolice: 2, wreckPolice: 3 };

/** Crimes against the police: they always know, nobody has to ring. */
export const againstPolice = (c: Crime): boolean => WEIGHT[c] > 0;

/** The stars after this crime, from `heat` stars: at most one more. */
export function starsAfter(c: Crime, heat: number): number {
  if (heat >= 5) return 5;
  if (!againstPolice(c)) return heat < 2 ? heat + 1 : heat;
  if (heat === 4) return 5; // still fighting the 4-star police
  if (c === 'wreckPolice') return heat + 1;
  return heat < (c === 'shootPolice' ? 3 : 2) ? heat + 1 : heat;
}

export interface Call {
  /** who rings (their network id) */
  id: number;
  crime: Crime;
  /** where it happened */
  x: number;
  z: number;
  /** seconds since it happened */
  t: number;
}

export type CaseEvent =
  /** a star more (or the same number: the police are on to you again) */
  | { k: 'star'; to: number }
  /** the call ended but you were gone: they look round (x, z) */
  | { k: 'search'; x: number; z: number }
  /** the caller was stopped */
  | { k: 'cut' };

export class PoliceCase {
  /** Someone is ringing the police now. */
  call: Call | null = null;
  private notice: { crime: Crime; t: number } | null = null;
  private gap = 0;
  private held = 0;

  /** Would another witness change anything? Not while someone rings, nor with the police after you. */
  wantsCaller(heat: number): boolean {
    return !this.call && !this.notice && starsAfter('hit', heat) > heat;
  }

  /** A person saw it and rings the police. */
  ring(id: number, crime: Crime, x: number, z: number): void {
    this.call = { id, crime, x, z, t: 0 };
  }

  /** The police saw it. True when this is new (they shout), false when they were already reacting. */
  spotted(crime: Crime, heat: number): boolean {
    if (this.notice) {
      if (WEIGHT[crime] > WEIGHT[this.notice.crime]) this.notice.crime = crime;
      return false;
    }
    if (starsAfter(crime, heat) === heat) return false;
    this.notice = { crime, t: Math.max(REACT_S, this.gap) };
    return true;
  }

  /** The caller was knocked down: no call. */
  cut(): CaseEvent | null {
    if (!this.call) return null;
    this.call = null;
    return { k: 'cut' };
  }

  clear(): void {
    this.call = this.notice = null;
    this.gap = this.held = 0;
  }

  /** One frame. `chased`: a cop can see you; `me`: where you are. */
  update(dt: number, heat: number, chased: boolean, me: { x: number; z: number }): CaseEvent | null {
    this.gap = Math.max(0, this.gap - dt);
    if (heat !== 3) this.held = 0;
    else if (chased) this.held += dt;
    const n = this.notice;
    if (n && (n.t -= dt) <= 0) {
      this.notice = null;
      this.call = null; // the police are here: nothing left to report
      return this.star(starsAfter(n.crime, heat));
    }
    const c = this.call;
    if (c && (c.t += dt) >= CALL_S) {
      this.call = null;
      if (Math.hypot(me.x - c.x, me.z - c.z) <= FAR_M) return this.star(starsAfter(c.crime, heat));
      if (heat === 0) return { k: 'search', x: c.x, z: c.z };
      return null; // already chased, and gone from there
    }
    if (this.held >= HOLD_OUT_S) return this.star(4);
    return null;
  }

  private star(to: number): CaseEvent {
    this.gap = STAR_GAP_S;
    this.held = 0;
    return { k: 'star', to };
  }
}
