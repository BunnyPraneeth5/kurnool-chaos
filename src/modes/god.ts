import type { Game } from '../game';
import type { VehicleType } from '../vehicles/params';
import { MAX_HP } from '../combat/health';
import { WEAPONS, WEAPON_IDS, type Inventory } from '../combat/weapons';
import { PLAYER_RADIUS } from '../player/onFoot';
import { codeHash } from './codeHash';

// The owner's own cheat (Bunny, 2026-12-31): never knocked out, every weapon with endless ammo,
// money that does not run out, police gone, any vehicle called, and a tap on the city map goes there.
// All of it is about our own character on our own phone: friends' phones are sent nothing new and
// check our messages as always. It rests during Brawl and Team Deathmatch, and a race with it is not
// saved online. Nothing in the game mentions it. Tested in tests/god.test.ts.

const SECRET = '9b44d7bc501f527b12c0b22cc45117cb';
/** A car this far from a road is put on the road when the tapped spot is taken by a building. */
const ROAD_M = 200;

export class God {
  /** switched on (it may be resting: see `active`) */
  on = false;
  /** On at some time since this was last cleared (a race clears it at its start). */
  used = false;
  private kept: Inventory | null = null;

  constructor(private readonly game: Game, private readonly secret = SECRET) {}

  /** On, and not in a fight, where everyone is equal. */
  get active(): boolean {
    return this.on && !this.game.combat.fight;
  }

  /** Is this the code? */
  knows(text: string): boolean {
    return codeHash(text) === this.secret;
  }

  /** Switch it on, or off again: weapons and money are then as they were before. */
  toggle(): void {
    const g = this.game, c = g.combat;
    this.on = !this.on;
    if (this.on) {
      this.used = true;
      this.kept = structuredClone(c.inv);
      g.econ.wallet.lend();
    } else {
      Object.assign(c.inv, this.kept);
      this.kept = null;
      g.player.setWeapon(c.inv.current);
      g.econ.wallet.giveBack();
    }
    g.minimap.full.onTap = this.on ? (x, z) => this.goTo(x, z) : null;
    this.update();
  }

  /** Per frame. */
  update(): void {
    const g = this.game, c = g.combat, on = this.active;
    c.health.never = on;
    if (!on) return;
    this.used = true;
    if (!c.down) c.health.hp = MAX_HP;
    c.inv.have = [...WEAPON_IDS];
    for (const id of WEAPON_IDS) {
      const w = WEAPONS[id];
      if (w.ammo !== undefined) c.inv.ammo[id] = w.maxAmmo ?? w.ammo;
    }
    if (g.car && g.car.wreck <= 0 && !g.car.blown) g.car.hp = MAX_HP;
  }

  /** Stars and officers gone. */
  noPolice(): void {
    if (!this.active) return;
    this.game.life.forget();
    this.game.combat.officers.clear();
  }

  /** A vehicle on the road next to us; false if there is no road near. */
  call(type: VehicleType): boolean {
    return this.active && !!this.game.spawnBought(type);
  }

  /** A tap on the city map: go there, with our vehicle. False while it rests: the tap sets a pin. */
  private goTo(x: number, z: number): boolean {
    const g = this.game;
    if (!this.active || g.locked || g.combat.down) return false;
    const me = g.car ?? g.player;
    const taken = g.world.collide(x, z, PLAYER_RADIUS, g.world.heightAt(x, z) + 0.3).hit;
    const road = g.car || taken ? g.roads.nearest(x, z, me.a, taken ? ROAD_M : 25) : null;
    if (road) g.teleport(road.x, road.z, road.heading);
    else g.teleport(x, z, me.a);
    return true;
  }
}
