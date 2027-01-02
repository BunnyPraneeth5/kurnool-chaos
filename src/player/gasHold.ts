// Pedal layouts (plan 12): one thumb goes from Gas to Shoot. If Gas was down just before Shoot
// was pressed, the gas stays on while Shoot is held. The brake still wins (src/game.ts).

/** Gas let go at most this long (s) before Shoot still counts. */
export const GAS_HOLD_S = 0.3;

export class GasHold {
  private since = Infinity;
  private shooting = false;
  private kept = false;

  /** One frame: are the Gas and Shoot buttons down? True while the gas stays on by itself. */
  update(dt: number, gas: boolean, shoot: boolean): boolean {
    this.since = gas ? 0 : this.since + dt;
    if (shoot && !this.shooting) this.kept = this.since <= GAS_HOLD_S;
    if (!shoot) this.kept = false;
    this.shooting = shoot;
    return this.kept;
  }
}
