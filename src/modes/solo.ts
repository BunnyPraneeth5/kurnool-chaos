import type * as THREE from 'three';
import type { Game } from '../game';
import type { MapData } from '../map/types';
import { loadNick } from '../net/ids';
import { mayHit } from '../combat/rules';
import { gamesPage } from '../ui/gamesPage';
import type { Menu } from '../ui/menu';
import { chorPoliceMode } from './chorPolice';
import { fightMode } from './fight';
import { fightCity } from './fightPlaces';
import { FightPlay } from './fightPlay';
import { huntMode } from './hunt';
import { RoundController, type RoundRoom } from './round';
import { raceMode } from './streetRace';
import type { ModeCtx, Spot } from './types';
import { GameUi } from './ui';

// Games while playing alone (Bunny, 2026-12-31): Brawl and Team Deathmatch against bots, with the
// same round flow, screens and rules as in a room. This "room" has one player and sends nothing.

const ME = 'me';

export function startSolo(game: Game, map: MapData, scene: THREE.Scene, camera: THREE.Camera, menu: Menu, event: () => { value: string; sub: string } | null): { before(dt: number): void } {
  const nick = loadNick() || 'You';
  const room: RoundRoom = { myId: ME, hostId: ME, isHost: true, players: [{ id: ME, nick, slot: 0, joinedAt: 0 }], sendGame: () => true };
  const ctx: ModeCtx = {
    map,
    roads: game.roads,
    myId: ME,
    posOf: () => game.netState(),
    present: () => true,
    slotOf: () => 0,
    nickOf: () => nick,
  };
  const city = fightCity(game.life.graph, game.world);
  const race = raceMode(map, game.life.graph);
  /** Where we were when the game started: we go back there. */
  let back: Spot = { x: game.player.x, z: game.player.z, heading: game.player.a };
  const rounds = new RoundController(room, game, ctx, { brawl: fightMode('brawl', city), tdm: fightMode('tdm', city), race, hunt: huntMode, chor: chorPoliceMode }, () => back);
  const ui = new GameUi(rounds, room, camera);
  const fight = new FightPlay(game, scene, camera, rounds, city, {
    myId: ME,
    isHost: () => true,
    hostId: () => ME,
    nickOf: ctx.nickOf,
    friends: () => [],
    posOf: () => null,
    senderTime: () => null,
    delayMs: () => 0,
  });
  game.combat.friends = () => fight.bodies();
  game.combat.canHitFriend = (id) => mayHit(rounds.state, ME, id);
  game.freeRound.quiet = () => rounds.inRound;
  menu.add(gamesPage(rounds, room, event, () => menu.refresh('games'), race.courseFor, game.minimap.city, true, () => (game.missions.active ? 'Finish your mission first' : null)), 'shop');
  rounds.onChange = () => {
    ui.refresh();
    menu.refresh('games');
    menu.redrawHome();
  };
  if (import.meta.env.DEV) Object.assign(window, { __rounds: rounds, __gameUi: ui, __fight: fight });
  return {
    before(dt) {
      if (rounds.state.phase === 'lobby') {
        const me = game.car ?? game.player;
        back = { x: me.x, z: me.z, heading: me.a };
      }
      rounds.update();
      game.life.calm = rounds.inRound;
      game.minimap.target = ui.mapTarget() ?? (rounds.inRound ? null : game.minimap.target);
      fight.update(dt);
      game.minimap.friends = fight.dots();
      ui.update();
      document.body.classList.toggle('inround', rounds.inRound);
    },
  };
}
