import type { Game } from '../game';
import type { Room } from '../net/room';
import type { Claim, GameMode, ModeCtx, ModeId, Phase, RoundState, Spot } from './types';
import { ROUND_MINUTES } from './types';
import { isArea, winningArea, type AreaId } from '../world/areas';

// Round flow (TASKS G.2): lobby -> countdown -> playing -> results -> lobby.
// The host's game is the referee: it starts rounds, checks claims (a catch, a
// landmark reached), keeps the score and broadcasts the whole state (event `g`).
// Everyone else shows it and moves themselves to their start spot. If the host
// leaves, the next host carries on from the last state it received.

export const COUNTDOWN_MS = 3500; // "3, 2, 1" then Go
export const RESULTS_MS = 10000;
/** F.10: a proposed game waits this long for friends to join, then starts with whoever did. */
export const PROPOSE_MS = 30000;
const KEEPALIVE_MS = 4000;
/** Changes that need not be out at once (knock-outs in a fight) are sent together, at most this often. */
const SOON_MS = 1000;
const PHASES: readonly Phase[] = ['lobby', 'countdown', 'playing', 'results'];

function freshState(): RoundState {
  return { round: 0, rev: 0, phase: 'lobby', mode: 'chor', mins: 5, ready: [], players: [], scores: {}, roles: {}, data: {}, leftMs: 0, elapsedMs: 0, votes: {}, area: '', areaRev: 0, by: '' };
}

/** The proposer's checked pick while a game is proposed (kept in `data.pick` until it starts). */
export function pickOf(s: RoundState): Record<string, unknown> | null {
  const p = s.data.pick;
  return s.phase === 'lobby' && p && typeof p === 'object' ? (p as Record<string, unknown>) : null;
}

function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 16) : [];
}

function numRecord(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (v && typeof v === 'object') for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n)) out[k] = n;
  return out;
}

function strRecord(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (v && typeof v === 'object') for (const [k, n] of Object.entries(v)) if (typeof n === 'string') out[k] = n;
  return out;
}

/** How long a mode's round is: its own length, or one of the usual ones. */
export function lengthOf(mode: GameMode, mins: number): number {
  return mode.mins ?? ((ROUND_MINUTES as readonly number[]).includes(mins) ? mins : 5);
}

/** Validates a received round state; null if it is not one. */
export function parseRound(v: unknown, modes: Record<ModeId, GameMode>): RoundState | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const num = (k: string): number => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : NaN);
  const round = num('round'), rev = num('rev'), mins = num('mins'), leftMs = num('leftMs'), elapsedMs = num('elapsedMs');
  if ([round, rev, mins, leftMs, elapsedMs].some(Number.isNaN)) return null;
  if (!PHASES.includes(o.phase as Phase) || typeof o.mode !== 'string' || !(o.mode in modes)) return null;
  return {
    round,
    rev,
    phase: o.phase as Phase,
    mode: o.mode as ModeId,
    mins: lengthOf(modes[o.mode as ModeId], mins),
    ready: strArray(o.ready),
    players: strArray(o.players),
    scores: numRecord(o.scores),
    roles: strRecord(o.roles),
    data: o.data && typeof o.data === 'object' ? (o.data as Record<string, unknown>) : {},
    leftMs: Math.max(0, Math.min(leftMs, 60 * 60 * 1000)),
    elapsedMs: Math.max(0, elapsedMs),
    votes: Object.fromEntries(Object.entries(strRecord(o.votes)).filter(([, a]) => isArea(a)).slice(0, 16)),
    area: isArea(o.area) ? o.area : '',
    areaRev: typeof o.areaRev === 'number' && Number.isFinite(o.areaRev) ? Math.max(0, Math.floor(o.areaRev)) : 0,
    by: typeof o.by === 'string' && o.by.length <= 64 ? o.by : '',
  };
}

/** What the round flow needs of a room; playing alone has a stand-in (src/modes/solo.ts). */
export type RoundRoom = Pick<Room, 'myId' | 'hostId' | 'isHost' | 'players' | 'sendGame'>;

export class RoundController {
  state: RoundState = freshState();
  /** Called whenever the state changes (UI refresh). */
  onChange: () => void = () => {};
  /** Task P.4: the room went to a start area: move there (once per areaRev). */
  onArea: (area: AreaId, areaRev: number) => void = () => {};
  private movedRev = 0;
  /** Called when a round ends, with the final state. */
  onResults: (s: RoundState) => void = () => {};
  private phaseEndAt = 0; // local performance.now() when this phase ends
  private goAt = 0; // local performance.now() of Go
  private lastSent = -Infinity;
  /** The host may be another phone now, or we missed something: their next state counts, whatever its number. */
  private trust = false;
  /** Something changed that friends should hear about soon. */
  private soon = false;
  private hiddenWall = 0;
  private hiddenPerf = 0;

  constructor(
    private readonly room: RoundRoom,
    private readonly game: Game,
    readonly ctx: ModeCtx,
    readonly modes: Record<ModeId, GameMode>,
    private readonly lobbySpot: (id: string) => Spot,
  ) {
    // Some phone browsers stop performance.now() while the phone sleeps, which would
    // leave our round timers behind. On wake, move them on by the time that went missing
    // and ask the host for the current state.
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.hiddenWall = Date.now();
        this.hiddenPerf = performance.now();
      } else if (this.hiddenWall) {
        this.resume(Date.now() - this.hiddenWall - (performance.now() - this.hiddenPerf));
        this.hiddenWall = 0;
      }
    });
  }

  /** Back from sleep: `lostMs` went by that performance.now() did not count. */
  resume(lostMs: number): void {
    if (lostMs > 250) {
      this.phaseEndAt -= lostMs;
      this.goAt -= lostMs;
    }
    if (this.isHost) this.broadcast();
    else this.room.sendGame({ k: 'sync' });
  }

  get mode(): GameMode {
    return this.modes[this.state.mode];
  }

  get isHost(): boolean {
    return this.room.isHost;
  }

  /** Am I in the current round (countdown or playing)? */
  get inRound(): boolean {
    const p = this.state.phase;
    return (p === 'countdown' || p === 'playing') && this.state.players.includes(this.room.myId);
  }

  leftMs(now = performance.now()): number {
    return Math.max(0, this.phaseEndAt - now);
  }

  elapsedMs(now = performance.now()): number {
    return this.state.phase === 'playing' ? Math.max(0, now - this.goAt) : 0;
  }

  // --- host actions ---

  setMode(mode: ModeId): void {
    if (!this.isHost || this.state.phase !== 'lobby' || !(mode in this.modes) || this.modes[mode].available === false) return;
    this.commit({ ...this.state, mode });
  }

  setMins(mins: number): void {
    if (!this.isHost || this.state.phase !== 'lobby' || !(ROUND_MINUTES as readonly number[]).includes(mins)) return;
    this.commit({ ...this.state, mins });
  }

  /** Players the picked game needs to start. */
  get needed(): number {
    return this.mode.minPlayers ?? 2;
  }

  /** Who joined the proposed game and is still here. */
  joined(): string[] {
    const here = new Set(this.room.players.map((p) => p.id));
    return this.state.ready.filter((id) => here.has(id));
  }

  /** Host: start a round: with who joined the proposed game, or with everyone if none was proposed. */
  start(): boolean {
    if (!this.isHost || this.state.phase !== 'lobby') return false;
    const players = this.state.by ? this.joined() : this.room.players.map((p) => p.id);
    if (players.length < this.needed) return false;
    const setup = this.modes[this.state.mode].setup(players, this.state.mins, this.ctx, pickOf(this.state));
    this.commit({
      ...this.state,
      ...setup,
      round: this.state.round + 1,
      rev: 0,
      phase: 'countdown',
      players,
      ready: [],
      by: '',
      leftMs: COUNTDOWN_MS,
      elapsedMs: 0,
    });
    return true;
  }

  /** Playing alone: end the round now, with its results. */
  stop(): void {
    if (this.isHost && this.state.phase === 'playing' && this.state.players.length === 1 && this.inRound) this.finishRound();
  }

  // --- F.10: anyone proposes a game from SeemaFonu; friends join on their own phone ---

  /** Propose a game. Whoever joins plays; everyone else keeps free roaming. */
  propose(mode: ModeId, mins: number, pick: Record<string, unknown> | null = null): void {
    if (this.state.phase !== 'lobby' || this.state.by) return;
    if (this.isHost) this.setProposal(this.room.myId, mode, mins, pick);
    else this.room.sendGame({ k: 'propose', mode, mins, pick });
  }

  /** The proposer calls it off. */
  cancel(): void {
    if (this.state.phase !== 'lobby' || this.state.by !== this.room.myId) return;
    if (this.isHost) this.dropProposal(this.room.myId);
    else this.room.sendGame({ k: 'cancel' });
  }

  /** The proposer starts it now, without waiting for the timer. */
  goNow(): void {
    if (this.state.phase !== 'lobby' || this.state.by !== this.room.myId) return;
    if (this.isHost) this.go(this.room.myId);
    else this.room.sendGame({ k: 'go' });
  }

  /** Host: go to the area with the most votes now, without waiting for everyone. */
  goArea(): boolean {
    if (!this.isHost || this.state.phase !== 'lobby') return false;
    const win = winningArea(this.state.votes);
    if (!win) return false;
    this.commit({ ...this.state, area: win, areaRev: this.state.areaRev + 1, votes: {} });
    return true;
  }

  // --- everyone ---

  /** Vote for where the room starts (task P.4). Once everyone has voted the room goes. */
  vote(area: AreaId): void {
    if (this.state.phase !== 'lobby') return;
    if (this.isHost) this.setVote(this.room.myId, area);
    else {
      this.room.sendGame({ k: 'vote', area });
      this.state = { ...this.state, votes: { ...this.state.votes, [this.room.myId]: area } };
      this.onChange();
    }
  }

  isReady(id: string): boolean {
    return this.state.ready.includes(id);
  }

  /** Join or leave the proposed game. */
  toggleReady(): void {
    if (this.state.phase !== 'lobby' || !this.state.by) return;
    const on = !this.isReady(this.room.myId);
    if (this.isHost) this.setReady(this.room.myId, on);
    else {
      this.room.sendGame({ k: 'ready', on });
      // Show it at once; the host's next state confirms it.
      const ready = this.state.ready.filter((x) => x !== this.room.myId);
      if (on) ready.push(this.room.myId);
      this.state = { ...this.state, ready };
      this.onChange();
    }
  }

  /** A friend's message (event `g`). */
  receive(p: Record<string, unknown>, from: string): void {
    if (p.k === 'state') {
      if (from !== this.room.hostId) return;
      const s = parseRound(p.s, this.modes);
      if (!s) return;
      const cur = this.state;
      if (!this.trust && (s.round < cur.round || (s.round === cur.round && s.rev < cur.rev))) return;
      this.trust = false;
      this.apply(s);
    } else if (p.k === 'sync' && this.isHost) {
      this.broadcast();
    } else if (p.k === 'ready' && this.isHost) {
      this.setReady(from, p.on === true);
    } else if (p.k === 'vote' && this.isHost && isArea(p.area)) {
      this.setVote(from, p.area);
    } else if (p.k === 'propose' && this.isHost && typeof p.mode === 'string' && typeof p.mins === 'number') {
      this.setProposal(from, p.mode as ModeId, p.mins, p.pick);
    } else if (p.k === 'cancel' && this.isHost) {
      this.dropProposal(from);
    } else if (p.k === 'go' && this.isHost) {
      this.go(from);
    } else if (p.k === 'claim' && this.isHost && p.c && typeof p.c === 'object') {
      this.handleClaim(from, p.c as Claim);
    }
  }

  /** Another host, or we are back online: what they say counts, and we ask for it. */
  resync(): void {
    this.trust = true;
    if (!this.isHost) this.room.sendGame({ k: 'sync' });
  }

  /** The state as of now, for the room to remember. */
  snapshot(now = performance.now()): RoundState {
    return { ...this.state, leftMs: Math.round(this.leftMs(now)), elapsedMs: Math.round(this.elapsedMs(now)) };
  }

  /** Carry on from what the room remembered `agoMs` ago. */
  restore(raw: unknown, agoMs: number): void {
    const s = parseRound(raw, this.modes);
    if (!s || s.round < this.state.round) return;
    if (s.phase === 'results') this.apply({ ...s, phase: 'lobby', ready: [], by: '', leftMs: 0, elapsedMs: 0 });
    else this.apply({ ...s, leftMs: Math.max(0, s.leftMs - agoMs), elapsedMs: s.phase === 'playing' ? s.elapsedMs + agoMs : 0 });
  }

  /** Someone joined: the host sends the state so they see the lobby or the round. */
  welcome(): void {
    if (this.isHost) this.broadcast();
  }

  update(): void {
    const now = performance.now();
    const s = this.state;
    if (this.isHost) {
      if (s.phase === 'countdown' && now >= this.phaseEndAt) {
        this.commit({ ...s, phase: 'playing', leftMs: s.mins * 60000, elapsedMs: 0 });
      } else if (s.phase === 'playing' && (now >= this.phaseEndAt || this.mode.done(s, this.ctx) || !s.players.some((id) => this.ctx.present(id)))) {
        this.finishRound();
      } else if (s.phase === 'results' && now >= this.phaseEndAt) {
        this.commit({ ...s, phase: 'lobby', ready: [], by: '', leftMs: 0, elapsedMs: 0 });
      } else if (s.phase === 'lobby' && s.by && (now >= this.phaseEndAt || !this.room.players.some((p) => p.id === s.by))) {
        // Time is up (or the proposer left): start with whoever joined, or let it go.
        if (!this.start()) this.commit({ ...s, by: '', ready: [], data: {}, leftMs: 0 });
      } else if (s.phase === 'lobby' && s.by && this.joined().length >= this.needed && this.joined().length === this.room.players.length) {
        this.start(); // everyone joined: no need to wait
      } else if (now - this.lastSent > (this.soon ? SOON_MS : KEEPALIVE_MS)) {
        // Also in the lobby (P.4): a lost state would leave a friend behind after an area vote.
        this.broadcast();
      }
    }
    const me = this.room.myId;
    const inRound = this.inRound;
    const held =
      inRound &&
      ((this.state.phase === 'countdown' && now < this.phaseEndAt) ||
        (this.state.phase === 'playing' && this.elapsedMs(now) < this.mode.holdMs(me, this.state)));
    this.game.locked = held;
    if (inRound && !held && this.state.phase === 'playing') {
      this.mode.tick({ ...this.state, elapsedMs: this.elapsedMs(now) }, this.ctx, (c) => this.claim(c));
    }
  }

  /** Chor–Police: our weapon hit a chor (task M.11): claim it as a catch. */
  stun(target: string): void {
    const s = this.state;
    if (!this.inRound || s.phase !== 'playing' || s.mode !== 'chor') return;
    if (s.roles[this.room.myId] !== 'police' || s.roles[target] !== 'chor') return;
    this.claim({ kind: 'catch', target, stun: true });
  }

  /** Tell the host something happened that the mode counts (a catch, a knock-out). */
  claim(c: Claim): void {
    if (this.isHost) this.handleClaim(this.room.myId, c);
    else this.room.sendGame({ k: 'claim', c });
  }

  private handleClaim(from: string, c: Claim): void {
    const s = this.state;
    if (s.phase !== 'playing' || !s.players.includes(from) || typeof c.kind !== 'string') return;
    const next: RoundState = { ...s, scores: { ...s.scores }, roles: { ...s.roles }, data: structuredClone(s.data), elapsedMs: this.elapsedMs() };
    const changed = this.mode.claim(next, from, c, this.ctx);
    if (!changed) return;
    if (changed === 'quiet' || changed === 'soon') {
      // Kept here and sent with the next keep-alive (every 4 s), or within a second.
      this.state = next;
      if (changed === 'soon') this.soon = true;
      this.onChange();
      return;
    }
    this.commit(next);
  }

  private setProposal(from: string, mode: ModeId, mins: number, raw: unknown = null): void {
    const s = this.state;
    if (s.phase !== 'lobby' || s.by || !(mode in this.modes) || this.modes[mode].available === false) return;
    if (!this.room.players.some((p) => p.id === from)) return;
    const m = lengthOf(this.modes[mode], mins);
    const pick = raw == null ? null : (this.modes[mode].cleanPick?.(raw, this.ctx) ?? null);
    this.commit({ ...s, mode, mins: m, by: from, ready: [from], data: pick ? { pick } : {}, leftMs: PROPOSE_MS, elapsedMs: 0 });
  }

  private dropProposal(from: string): void {
    const s = this.state;
    if (s.phase !== 'lobby' || !s.by || from !== s.by) return;
    this.commit({ ...s, by: '', ready: [], data: {}, leftMs: 0 });
  }

  private go(from: string): void {
    const s = this.state;
    if (s.phase === 'lobby' && s.by && from === s.by) this.start();
  }

  private setReady(id: string, on: boolean): void {
    if (this.state.phase !== 'lobby' || !this.state.by) return;
    const ready = this.state.ready.filter((x) => x !== id);
    if (on) ready.push(id);
    this.commit({ ...this.state, ready });
  }

  private setVote(id: string, area: AreaId): void {
    if (this.state.phase !== 'lobby') return;
    const votes = { ...this.state.votes, [id]: area };
    const here = this.room.players.map((p) => p.id);
    // Everyone in the room has voted: go to the winner.
    if (here.length > 0 && here.every((p) => p in votes)) {
      this.commit({ ...this.state, votes: {}, area: winningArea(votes) ?? area, areaRev: this.state.areaRev + 1 });
    } else this.commit({ ...this.state, votes });
  }

  private finishRound(): void {
    const s = this.state;
    const next: RoundState = { ...s, scores: { ...s.scores }, roles: { ...s.roles }, data: structuredClone(s.data), elapsedMs: this.elapsedMs() };
    this.mode.finish(next, this.ctx);
    this.commit({ ...next, phase: 'results', leftMs: RESULTS_MS });
  }

  /** Host: change the state, apply it here and send it. */
  private commit(next: RoundState): void {
    const now = performance.now();
    // Durations are measured from now.
    const sameProposal = next.phase === 'lobby' && !!next.by && next.by === this.state.by && this.state.phase === 'lobby';
    if (next.phase === this.state.phase && next.round === this.state.round && (next.phase !== 'lobby' || sameProposal)) {
      next.leftMs = this.leftMs(now);
      next.elapsedMs = this.elapsedMs(now);
    }
    next.rev = next.round === this.state.round ? this.state.rev + 1 : 0;
    this.apply(next);
    this.broadcast();
  }

  private broadcast(): void {
    const now = performance.now();
    const s = { ...this.state, leftMs: this.leftMs(now), elapsedMs: this.elapsedMs(now) };
    this.room.sendGame({ k: 'state', s });
    this.lastSent = now;
    this.soon = false;
  }

  /** Take a new state: timers, moving to start spots, back to the lobby. */
  private apply(next: RoundState): void {
    const prev = this.state;
    const now = performance.now();
    this.state = next;
    this.phaseEndAt = now + next.leftMs;
    if (next.phase === 'playing') this.goAt = now - next.elapsedMs;
    const me = this.room.myId;
    const mine = next.players.includes(me);
    const newRound = next.round !== prev.round;
    if (mine && next.phase === 'countdown' && (newRound || prev.phase !== 'countdown')) {
      const spot = this.modes[next.mode].startSpot(me, next, this.ctx);
      const mode = this.modes[next.mode], type = mode.vehicle?.(next);
      if (mode.onFoot) this.game.toFoot(spot.x, spot.z, spot.heading);
      else if (type) this.game.driveRoundCar(type, this.ctx.slotOf(me), spot.x, spot.z, spot.heading);
      else this.game.driveCar(this.ctx.slotOf(me), spot.x, spot.z, spot.heading);
      this.game.startRound(next.mode);
    }
    if (next.phase === 'results' && prev.phase !== 'results') {
      this.game.locked = false;
      this.onResults(next);
    }
    if (mine && next.phase === 'lobby' && prev.phase === 'results' && !newRound) {
      const spot = this.lobbySpot(me);
      this.game.toFoot(spot.x, spot.z, spot.heading);
      this.game.dropRoundCar();
    }
    // A new start area (or one chosen before we joined): everyone moves there once.
    if (isArea(next.area) && next.areaRev > this.movedRev && next.phase === 'lobby') {
      this.movedRev = next.areaRev;
      this.onArea(next.area, next.areaRev);
    }
    this.onChange();
  }
}
