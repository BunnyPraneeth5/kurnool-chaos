import type { Game } from '../game';
import type { CityBoardMeshes } from '../map/cityBoardsMesh';
import { cityBoards } from '../map/cityBoards';
import { BOSS_NAME } from '../combat/gang';
import { scoreBoard, type BestSoFar } from '../modes/scoreBoard';
import { loadNick } from '../net/ids';
import { cssColour } from '../net/roomTypes';
import { boardFont, paintPoster, paintScores } from './boardPictures';
import { stats } from './stats';

// Keeps the Old City's boards up to date (task A.7d): Sultan Bhai's posters turn into yours when
// you beat him, and the score boards show the race, the room's best, or your own best.

/** Score boards are repainted only when somebody can read them. */
const READ_M = 260;
const EVERY_S = 1;

export class CityBoardPictures {
  private t = 0;
  private ready = false;
  private poster = '';
  private scores = '';
  private readonly best: BestSoFar = { topSpeed: 0, chase: 0, crash: 0, copsEscaped: 0 };
  private readonly readable: readonly { x: number; z: number }[];

  constructor(private readonly game: Game, private readonly meshes: CityBoardMeshes, private readonly nick: () => string = loadNick) {
    this.readable = cityBoards(game.map).filter((b) => b.shows === 'scores');
    boardFont().catch((e: unknown) => console.error('Old City boards:', e)).finally(() => {
      this.ready = true;
      this.t = 0;
    });
  }

  update(dt: number): void {
    if ((this.t -= dt) > 0 || !this.ready) return;
    this.t = EVERY_S;
    const g = this.game, { best } = this, mine = g.freeRound.me;
    best.topSpeed = stats.topSpeed;
    best.copsEscaped = stats.copsEscaped;
    best.chase = Math.max(best.chase, mine.chase);
    best.crash = Math.max(best.crash, mine.crash);

    const boss = !g.combat.oldCityWon;
    const who = { name: boss ? BOSS_NAME : this.nick() || 'Nuvve!', boss, shirt: cssColour(g.shirt) };
    const sig = JSON.stringify(who);
    if (sig !== this.poster) {
      this.poster = sig;
      paintPoster(this.meshes.boss, who);
    }

    const at = g.car ?? g.player;
    if (this.scores && !this.readable.some((b) => Math.hypot(b.x - at.x, b.z - at.z) < READ_M)) return;
    const room = g.roomRace();
    const board = scoreBoard(room.length ? room : g.missions.places(this.nick() || 'You'), g.freeRound.everyone(), best);
    const now = JSON.stringify(board);
    if (now === this.scores) return;
    this.scores = now;
    paintScores(this.meshes.scores, board);
  }
}
