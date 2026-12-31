import type { VehicleType } from '../vehicles/params';
import type { MapData, Pt } from '../map/types';
import type { RoadIndex } from '../map/roadIndex';

// Game rounds (TASKS Phase G): shapes shared by the round flow and the modes.

// Bunny, 2026-12-11: only these three; the proposer picks the places (race ends, hunt order, chor area).
// The two fights since 2026-12-31 (src/modes/fight.ts).
export type ModeId = 'race' | 'hunt' | 'chor' | 'brawl' | 'tdm';
export type Phase = 'lobby' | 'countdown' | 'playing' | 'results';
export const ROUND_MINUTES = [3, 5, 10, 15] as const;

/**
 * Round state, owned by the host and broadcast whole (event `g`, kind `state`).
 * Times are durations left at send time, never clock readings: phone clocks differ.
 */
export interface RoundState {
  /** Counts rounds started in this room; a new round always wins. */
  round: number;
  /** Bumped on every change within a round. */
  rev: number;
  phase: Phase;
  mode: ModeId;
  mins: number;
  /** Ready ticks in the lobby. */
  ready: string[];
  /** Who plays the current (or last) round. */
  players: string[];
  scores: Record<string, number>;
  /** Mode roles, e.g. police / chor. */
  roles: Record<string, string>;
  /** Mode data, e.g. hunt targets. */
  data: Record<string, unknown>;
  /** Milliseconds left in this phase when sent (countdown, playing, results). */
  leftMs: number;
  /** Milliseconds since Go when sent (playing). */
  elapsedMs: number;
  /** Start-area votes in the lobby (task P.4): player id -> area id. */
  votes: Record<string, string>;
  /** The area the room went to ('' = still on Jagannatha Gattu). */
  area: string;
  /** Bumped each time the room goes to an area, so everyone moves once. */
  areaRev: number;
  /** F.10: who proposed the next game ('' = no game proposed). `ready` lists who joined it. */
  by: string;
}

export interface Spot {
  x: number;
  z: number;
  heading: number;
}

export interface Target {
  x: number;
  z: number;
  label: string;
}

/** What modes can ask about the room and the world. */
export interface ModeCtx {
  map: MapData;
  roads: RoadIndex;
  myId: string;
  /** Where a player is right now on this screen (us: exact, friends: as drawn). */
  posOf(id: string): { x: number; z: number } | null;
  present(id: string): boolean;
  slotOf(id: string): number;
  nickOf(id: string): string;
  /** Riding in someone's vehicle: the driver's id (task H.4). */
  rideOf?(id: string): string | null;
  /** My chaos points this round (task H.10). */
  chaos?(): number;
}

export interface Claim {
  kind: string;
  [k: string]: unknown;
}

/** The way to drive, drawn on both maps: the line, and the last checkpoint passed (`i` is the next point after it). */
export interface RouteLine {
  line: readonly Pt[];
  from: { x: number; z: number; i: number } | null;
}

export interface ModeHud {
  /** Big role line, e.g. "You are POLICE". */
  role?: string;
  /** What to do now. */
  goal: string;
  /** Arrow and distance on screen, beacon in the world (hunt). */
  target?: Target;
  beacon?: boolean;
  /** Ringed on the map only, while there is no `target`: where the fight is. */
  place?: { x: number; z: number };
  /** A second marker in the world, e.g. a challenge's bonus gate. */
  marker?: { x: number; z: number };
  route?: RouteLine;
}

export interface GameMode {
  id: ModeId;
  name: string;
  blurb: string;
  /** false: shown greyed out with the blurb saying why, cannot be picked */
  available?: boolean;
  /** Players needed to start (2 if not set). */
  minPlayers?: number;
  /** Always this long, whatever was asked. */
  mins?: number;
  /** Everyone starts on foot, not in their slot's car. */
  onFoot?: boolean;
  /** Host: the proposer's picked places, checked; null = not usable (the mode picks for them). */
  cleanPick?(raw: unknown, ctx: ModeCtx): Record<string, unknown> | null;
  /** The pick in words, for invites ("Raj Vihar to Konda Reddy Fort · 3.1 km"). */
  pickText?(pick: Record<string, unknown>, map: MapData): string;
  /** Host: roles, data and starting scores for a new round, from the proposer's pick if any. */
  setup(players: string[], mins: number, ctx: ModeCtx, pick?: Record<string, unknown> | null): Pick<RoundState, 'roles' | 'data' | 'scores'>;
  /** Everyone: where this player starts (in their slot's car, unless `onFoot`). */
  startSpot(id: string, s: RoundState, ctx: ModeCtx): Spot;
  /** Everyone: the vehicle all players get for this round (none: their slot's car). */
  vehicle?(s: RoundState): VehicleType | undefined;
  /** Everyone: extra time this player is held after Go (police head start). */
  holdMs(id: string, s: RoundState): number;
  /** Everyone, each frame while playing: watch for things to claim (a catch, a landmark reached). */
  tick(s: RoundState, ctx: ModeCtx, claim: (c: Claim) => void): void;
  /** Host: check and apply a claim. True if the state changed; 'quiet' = changed, but send it with the next regular update; 'soon' = send it within a second, together with other changes. */
  claim(s: RoundState, from: string, c: Claim, ctx: ModeCtx): boolean | 'quiet' | 'soon';
  /** Host: round over before the timer? */
  done(s: RoundState, ctx: ModeCtx): boolean;
  /** Host: final points when the round ends. */
  finish(s: RoundState, ctx: ModeCtx): void;
  /** Everyone: what this player sees on the HUD. */
  hud(s: RoundState, me: string, ctx: ModeCtx, nowElapsedMs: number): ModeHud;
  /** Everyone: police look for this player's car and name tag. */
  isPolice(s: RoundState, id: string): boolean;
}
