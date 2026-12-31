import { finishTime, isRace, raceClock } from './streetRace';
import * as THREE from 'three';
import { pickOf, type RoundController, type RoundRoom } from './round';
import type { RoundState, RouteLine } from './types';
import { dock } from '../ui/dock';
import { TEAM_COLOURS, TEAMS, fighterName, isFight, ranking, teamKos, winningTeam } from './fight';

// Game-round screens (TASKS G.2): the invite card (F.10: Join, Start now),
// the 3-2-1-GO countdown, the round bar (timer, role, goal, arrow to the target)
// and the results card. All player text goes through textContent.

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function setText(e: HTMLElement, t: string): void {
  if (e.textContent !== t) e.textContent = t;
}

export class GameUi {
  private readonly card = el('div');
  private readonly countdown = el('div');
  private readonly bar = el('div');
  private readonly timer = el('div', 'timer');
  private readonly role = el('div', 'role');
  private readonly goal = el('div', 'goal');
  private readonly arrowBox = el('div', 'arrowbox');
  private readonly arrow = el('div', 'arrow');
  private readonly dist = el('span', 'dist');
  private readonly results = el('div');
  /** The card starts folded: open, it covers the road. */
  private collapsed = true;
  /** "No thanks" on this invite. */
  private dismissed = false;
  private readonly inviteClock = el('span', 'count');
  private readonly fwd = new THREE.Vector3();

  constructor(
    private readonly ctrl: RoundController,
    private readonly room: RoundRoom,
    private readonly camera: THREE.Camera,
  ) {
    this.card.id = 'gamecard';
    this.countdown.id = 'countdown';
    this.countdown.hidden = true;
    this.bar.id = 'gamebar';
    this.bar.hidden = true;
    this.arrowBox.append(this.arrow, this.dist);
    this.bar.append(this.timer, this.role, this.goal, this.arrowBox);
    this.results.id = 'results';
    this.results.hidden = true;
    dock().append(this.card, this.countdown, this.bar);
    document.body.append(this.results);
    this.renderCard();
  }

  /** Rebuild the lobby card and results (on state changes). */
  refresh(): void {
    this.renderCard();
    this.renderResults();
  }

  /** Per frame: countdown number, timer, goal and arrow. */
  update(): void {
    this.tickInvite();
    const c = this.ctrl;
    const s = c.state;
    const now = performance.now();
    const left = c.leftMs(now);
    const inRound = s.players.includes(this.room.myId);

    // Countdown: 3, 2, 1, GO!
    const showCount = inRound && (s.phase === 'countdown' || (s.phase === 'playing' && c.elapsedMs(now) < 900));
    this.countdown.hidden = !showCount;
    if (showCount) setText(this.countdown, s.phase === 'countdown' && left > 500 ? String(Math.ceil((left - 500) / 1000)) : 'GO!');

    // Round bar.
    const playing = s.phase === 'playing';
    this.bar.hidden = !playing;
    if (!playing) return;
    setText(this.timer, clock(left));
    const hud = c.mode.hud({ ...s, elapsedMs: c.elapsedMs(now) }, this.room.myId, c.ctx, c.elapsedMs(now));
    setText(this.role, inRound ? (hud.role ?? c.mode.name) : `${c.mode.name}: you'll join the next round`);
    setText(this.goal, hud.goal);
    const me = c.ctx.posOf(this.room.myId);
    const t = inRound ? hud.target : undefined;
    this.arrowBox.hidden = !t || !me;
    if (t && me) {
      const vx = t.x - me.x;
      const vz = t.z - me.z;
      this.camera.getWorldDirection(this.fwd);
      // Headings: forward = (sin a, cos a); a bigger angle is further left.
      let diff = Math.atan2(vx, vz) - Math.atan2(this.fwd.x, this.fwd.z);
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.arrow.style.transform = `rotate(${(-diff * 180) / Math.PI}deg)`;
      const d = Math.hypot(vx, vz);
      setText(this.dist, d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`);
    }
  }

  /** The target to ring on the minimap (any mode), or null. */
  mapTarget(): { x: number; z: number } | null {
    const c = this.ctrl;
    const s = c.state;
    if (s.phase !== 'playing' || !s.players.includes(this.room.myId)) return null;
    const hud = c.mode.hud(s, this.room.myId, c.ctx, c.elapsedMs());
    return hud.target ?? hud.place ?? null;
  }

  /** The way to drive, for both maps, or null. */
  route(): RouteLine | null {
    const c = this.ctrl;
    const s = c.state;
    if ((s.phase !== 'playing' && s.phase !== 'countdown') || !s.players.includes(this.room.myId)) return null;
    return c.mode.hud(s, this.room.myId, c.ctx, c.elapsedMs()).route ?? null;
  }

  /** A second marker in the world (a challenge's bonus gate), or null. */
  marker(): { x: number; z: number } | null {
    const c = this.ctrl;
    const s = c.state;
    if (s.phase !== 'playing' || !s.players.includes(this.room.myId)) return null;
    return c.mode.hud(s, this.room.myId, c.ctx, c.elapsedMs()).marker ?? null;
  }

  /** What the world should show this frame (beacon target). */
  beaconTarget(): { x: number; z: number } | null {
    const c = this.ctrl;
    const s = c.state;
    if (s.phase !== 'playing' || !s.players.includes(this.room.myId)) return null;
    const hud = c.mode.hud(s, this.room.myId, c.ctx, c.elapsedMs());
    return hud.beacon && hud.target ? hud.target : null;
  }

  /**
   * F.10: the invite. Shown while a game is proposed: who wants to play what, who joined,
   * time left, and Join / No thanks (the proposer: Start now / Cancel). Games are proposed
   * from the Aatalu app on SeemaFonu; whoever does not join keeps free roaming.
   */
  private renderCard(): void {
    const c = this.ctrl;
    const s = c.state;
    if (!s.by) this.dismissed = false;
    this.card.hidden = s.phase !== 'lobby' || !s.by || this.dismissed;
    if (this.card.hidden) return;
    const me = this.room.myId;
    const mine = s.by === me;
    const joined = c.joined();
    const meIn = joined.includes(me);
    const nick = (id: string): string => (id === me ? 'You' : (this.room.players.find((p) => p.id === id)?.nick ?? 'Someone'));
    const pick = pickOf(s);
    const where = pick ? c.mode.pickText?.(pick, c.ctx.map) : '';
    const title = `${mine ? `You proposed ${c.mode.name}` : `${nick(s.by)} wants to play ${c.mode.name}`}${where ? ` · ${where}` : ''} · ${s.mins} min`;
    const head = el('button', 'cardhead', `${this.collapsed ? '▸' : '▾'} ${title}`);
    head.type = 'button';
    head.addEventListener('click', () => {
      this.collapsed = !this.collapsed;
      this.renderCard();
    });
    const parts: HTMLElement[] = [head];
    const row = el('div', 'actions readyrow');
    row.append(this.inviteClock);
    if (mine) {
      const go = el('button', 'start', joined.length < c.needed ? 'Waiting for friends' : 'Start now');
      go.type = 'button';
      go.disabled = joined.length < c.needed;
      go.addEventListener('click', () => c.goNow());
      const no = el('button', '', 'Cancel');
      no.type = 'button';
      no.addEventListener('click', () => c.cancel());
      row.append(go, no);
    } else {
      const join = el('button', meIn ? 'on' : 'start', meIn ? 'Joined ✓' : 'Join');
      join.type = 'button';
      join.addEventListener('click', () => c.toggleReady());
      row.append(join);
      if (!meIn) {
        const no = el('button', '', 'No thanks');
        no.type = 'button';
        no.addEventListener('click', () => {
          this.dismissed = true;
          this.renderCard();
        });
        row.append(no);
      }
    }
    if (!this.collapsed) {
      parts.push(el('p', 'blurb', c.mode.blurb));
      parts.push(el('p', 'count', `${joined.length} joined: ${joined.map(nick).join(', ')}`));
    }
    parts.push(row);
    if (!this.collapsed) parts.push(el('p', 'wait', 'It starts with whoever joined. Everyone else keeps free roaming.'));
    this.card.replaceChildren(...parts);
    this.tickInvite();
  }

  /** The invite's time left. */
  private tickInvite(): void {
    const c = this.ctrl;
    if (this.card.hidden || !c.state.by) return;
    setText(this.inviteClock, `⏱ ${clock(c.leftMs())}`);
  }

  private renderResults(): void {
    const s = this.ctrl.state;
    this.results.hidden = s.phase !== 'results';
    if (this.results.hidden) return;
    this.results.classList.toggle('fight', isFight(s.mode));
    this.results.replaceChildren(...(isFight(s.mode) ? this.fightRows(s) : this.resultsRows(s)));
  }

  /** A fight's table: everyone in it, bots too; in Team Deathmatch the winning team on top. */
  private fightRows(s: RoundState): HTMLElement[] {
    const c = this.ctrl, me = this.room.myId, team = s.mode === 'tdm';
    const order = ranking(s), first = order[0], win = winningTeam(s);
    const title = team
      ? win ? `${win} wins ${teamKos(s, win)} to ${teamKos(s, TEAMS.find((t) => t !== win)!)}` : `A draw: ${teamKos(s, TEAMS[0])} each`
      : (s.scores[first] ?? 0) > 0 ? (first === me ? 'Nuvve top! You win' : `${fighterName(s, first, c.ctx.nickOf)} wins`) : 'Nobody was knocked out';
    const ul = el('ul');
    order.forEach((id, i) => {
      const li = el('li', id === me ? 'me' : '');
      li.append(el('span', 'name', `${i + 1}. ${fighterName(s, id, c.ctx.nickOf)}${id === me ? ' (you)' : ''}`), el('b', '', `${s.scores[id] ?? 0} KO`));
      if (team) li.style.borderLeft = `4px solid ${TEAM_COLOURS[s.roles[id]] ?? 'transparent'}`;
      ul.append(li);
    });
    return [el('h3', '', title), ul, el('p', 'wait', this.room.players.length > 1 ? 'Back to the lobby in a few seconds' : 'Back to where you were in a few seconds')];
  }

  private resultsRows(s: RoundState): HTMLElement[] {
    const c = this.ctrl;
    const rows: HTMLElement[] = [el('h3', '', `Round over: ${c.mode.name}`)];
    const race = isRace(s.mode);
    const ranked = [...s.players].sort((a, b) => {
      if (race) {
        const timeA = finishTime(s, a) ?? Infinity, timeB = finishTime(s, b) ?? Infinity;
        if (timeA !== timeB) return timeA - timeB;
      }
      return (s.scores[b] ?? 0) - (s.scores[a] ?? 0);
    });
    const ol = el('ul');
    ranked.forEach((id, i) => {
      const li = el('li');
      const name = el('span', 'name', `${i + 1}. ${c.ctx.nickOf(id)}${id === this.room.myId ? ' (you)' : ''}`);
      const role = s.roles[id] ? el('span', 'tag', s.roles[id]) : null;
      li.append(name);
      if (role) li.append(role);
      const time = finishTime(s, id);
      const value = race ? (time === undefined ? 'DNF' : raceClock(time)) : String(s.scores[id] ?? 0);
      li.append(el('b', '', value));
      ol.append(li);
    });
    rows.push(ol, el('p', 'wait', 'Back to the lobby in a few seconds'));
    return rows;
  }
}
