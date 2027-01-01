import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { CloudChannel, type RoomMemory } from './cloudRooms';
import type { NetConfig } from './config';
import { cleanChat, cleanNick, dropPlayerId, keepPlayerId, markKicked } from './ids';
import { MAX_SHARED, parseState, setCloudRooms, type NetState } from './interp';
import { CHAT_MAX, EMOTES, ROOM_CAP, RoomError, type ChatMsg, type PlayerInfo, type RoomStatus } from './roomTypes';

export { ROOM_CAP, RoomError, type PlayerInfo, type RoomStatus };

// One live channel per room, on Supabase Realtime or (test) on Cloudflare, cloudRooms.ts (ARCHITECTURE: Multiplayer):
// presence says who is in the room, broadcast events carry player state (`s`),
// chat and emotes (`c`) and host kicks (`k`). The host is whoever joined first; on Cloudflare
// the room says who (somebody whose phone is awake) and keeps the place of players who drop.

const JOIN_TIMEOUT_MS = 12000;
const FIRST_SYNC_WAIT_MS = 2500;
/** Coming back after the page was hidden this long forces a fresh connection. */
const HIDDEN_RECONNECT_MS = 4000;
const CHAT_GAP_MS = 800;

function parseChat(p: unknown): ChatMsg | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  if (typeof o.id !== 'string') return null;
  const id = o.id.slice(0, 32);
  if (typeof o.e === 'string') return (EMOTES as readonly string[]).includes(o.e) ? { id, text: o.e, emote: true } : null;
  const text = cleanChat(o.text, CHAT_MAX);
  return text ? { id, text, emote: false } : null;
}

function parsePlayer(key: string, p: unknown): PlayerInfo | null {
  if (!p || typeof p !== 'object') return null;
  const o = p as Record<string, unknown>;
  const slot = typeof o.slot === 'number' && Number.isInteger(o.slot) ? o.slot : -1;
  const joinedAt = typeof o.joinedAt === 'number' && Number.isFinite(o.joinedAt) ? o.joinedAt : 0;
  return { id: key.slice(0, 32), nick: cleanNick(o.nick) || 'Player', slot: slot >= 0 && slot < ROOM_CAP ? slot : 0, joinedAt };
}

export class Room {
  /** Everyone in the room including me, in join order. */
  players: PlayerInfo[] = [];
  status: RoomStatus = 'online';
  onPlayers: (players: PlayerInfo[]) => void = () => {};
  onState: (s: NetState, recvMs: number) => void = () => {};
  onStatus: (status: RoomStatus) => void = () => {};
  /** Someone new arrived (or we reconnected): send our state right away. */
  onNeedState: () => void = () => {};
  onChat: (m: ChatMsg) => void = () => {};
  /** The host removed someone else. */
  onKick: (target: PlayerInfo) => void = () => {};
  /** The host removed us; the room is already closed. */
  onKicked: () => void = () => {};
  /** Game-round message (event `g`): round state from the host, or a claim/ready from anyone. */
  onGame: (payload: Record<string, unknown>, fromId: string) => void = () => {};
  /** Broken pieces from a friend (Phase R.1): [id, ms until fixed]. */
  onBreaks: (list: [number, number][]) => void = () => {};
  /** A shared parked vehicle was wrecked or blew up on a friend's screen (task M.12). */
  onWreck: (index: number, blown: boolean) => void = () => {};

  /** The same player was opened in another tab: this one is out. */
  onReplaced: () => void = () => {};
  /** The page is about to be hidden or closed: the last moment to send something. */
  onAway: () => void = () => {};
  /** What the room remembered when we joined (Cloudflare only). */
  memory: RoomMemory | null = null;
  /** Players who dropped and whose place the room keeps for now, with their names. */
  held = new Map<string, string>();
  /** Our page was hidden: until the room has told us what we missed, we do not act as host. */
  private asleep = false;

  /** How far in the past a friend is drawn, ms (set by the room session, for the delay display). */
  drawDelay: (id: string) => number = () => 0;

  /** Bytes of state messages sent so far (sync.ts counts, the delay display shows it). */
  sentBytes = 0;

  private readonly client: SupabaseClient;
  /** Players the host removed: hidden and ignored even if their client stays. */
  private readonly banned = new Set<string>();
  private lastChat = -Infinity;
  private channel: RealtimeChannel | CloudChannel | null = null;
  private me!: PlayerInfo;
  private hiddenAt = 0;
  private retryTimer = 0;
  private retryDelay = 1000;
  private generation = 0;
  private closed = false;
  private rejoining = false;
  private rejoinAgain = false;

  private constructor(
    private readonly cfg: NetConfig,
    readonly code: string,
    readonly myId: string,
  ) {
    setCloudRooms(!!cfg.rooms);
    this.client = createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }

  /** The Cloudflare connection, for the delay display; null with rooms on Supabase. */
  get cloud(): CloudChannel | null {
    return this.channel instanceof CloudChannel ? this.channel : null;
  }

  get self(): PlayerInfo {
    return this.me;
  }

  /**
   * Connects, waits for the current member list, checks the soft cap, picks a free
   * slot and announces us. Rejects with RoomError on failure or a full room.
   */
  static async join(cfg: NetConfig, code: string, nick: string, myId: string): Promise<Room> {
    const room = new Room(cfg, code, myId);
    try {
      await room.connect();
      const others = room.readPresence().filter((p) => p.id !== myId);
      room.memory = room.cloud?.memory ?? null;
      // Soft cap (ARCHITECTURE): whoever is already in keeps their place; a newcomer who
      // finds ROOM_CAP (6) others leaves. Presence can briefly disagree, so 7 can slip in at once.
      if (others.length >= ROOM_CAP) {
        throw new RoomError(`Room ${code} already has ${others.length} players (max ${ROOM_CAP}).`, 'full');
      }
      const used = new Set(others.map((p) => p.slot));
      const slot = room.freeSlot(used);
      room.me = { id: myId, nick, slot, joinedAt: Date.now() };
      await room.track();
      room.syncPlayers();
      room.watchPage();
      return room;
    } catch (err) {
      room.close();
      throw err instanceof RoomError ? err : new RoomError(String(err instanceof Error ? err.message : err), 'connect');
    }
  }

  /** Our old place if we had one, else one nobody has (nor waits for), else the first free one. */
  private freeSlot(used: ReadonlySet<number>): number {
    const all = Array.from({ length: ROOM_CAP }, (_, i) => i).filter((i) => !used.has(i));
    const old = (this.memory?.me?.v as { slot?: unknown } | undefined)?.slot;
    if (typeof old === 'number' && all.includes(old)) return old;
    const waiting = new Set(Object.entries(this.cloud?.held ?? {}).map(([id, m]) => (id === this.myId ? -1 : (parsePlayer(id, m)?.slot ?? -1))));
    return all.find((i) => !waiting.has(i)) ?? all[0] ?? ROOM_CAP - 1;
  }

  /** Send our state (with the shared world's keys, Phase S). Only over a joined websocket, never the REST fallback. */
  send(s: NetState | Record<string, unknown>): boolean {
    const ch = this.channel;
    if (this.status !== 'online' || !ch || ch.state !== 'joined') return false;
    void ch.send({ type: 'broadcast', event: 's', payload: s });
    return true;
  }

  /** Whoever joined first; passes on automatically when they leave. On Cloudflare the room says who. */
  get hostId(): string {
    return this.cloud?.host || (this.players[0]?.id ?? this.myId);
  }

  get isHost(): boolean {
    if (this.cfg.rooms && (this.asleep || this.status !== 'online')) return false; // somebody else may be by now
    return this.hostId === this.myId;
  }

  /** Chat line or emote. False if sent too fast or offline. */
  chat(text: string, emote = false): boolean {
    const now = performance.now();
    const t = emote ? text : cleanChat(text, CHAT_MAX);
    if (!t || now - this.lastChat < CHAT_GAP_MS) return false;
    if (!this.sendEvent('c', emote ? { id: this.myId, e: t } : { id: this.myId, text: t })) return false;
    this.lastChat = now;
    return true;
  }

  /** Host only: remove a player from the room. */
  kick(targetId: string): boolean {
    if (!this.isHost || targetId === this.myId) return false;
    const target = this.players.find((p) => p.id === targetId);
    if (!target || !this.sendEvent('k', { by: this.myId, target: targetId })) return false;
    this.banned.add(targetId);
    this.onKick(target); // before the list update, so it is not reported as "left"
    this.syncPlayers();
    return true;
  }

  async saveRace(route: string, vehicle: string, ms: number): Promise<void> {
    const { error } = await this.client.from('race_results').insert({
      room: this.code, race_id: route, nick: this.me.nick, vehicle, time_ms: ms,
    });
    if (error) throw error;
  }

  /** New nickname for everyone (presence update). */
  async rename(nick: string): Promise<boolean> {
    const n = cleanNick(nick);
    if (!n || this.status !== 'online') return false;
    const old = this.me.nick;
    this.me = { ...this.me, nick: n };
    try {
      await this.track();
    } catch {
      this.me = { ...this.me, nick: old };
      return false;
    }
    this.syncPlayers();
    return true;
  }

  /** Leave on purpose: tell the others right away, then disconnect. */
  async leave(): Promise<void> {
    dropPlayerId();
    const ch = this.channel;
    if (ch && ch.state === 'joined') {
      await Promise.race([ch.untrack().catch(() => {}), new Promise((r) => setTimeout(r, 1000))]);
    }
    this.close();
  }

  /** Game-round message to everyone (see src/modes/round.ts). */
  sendGame(payload: Record<string, unknown>): boolean {
    return this.sendEvent('g', { ...payload, from: this.myId });
  }

  /** Pieces broken (event `b`): [id, ms until fixed] each. */
  sendBreaks(list: [number, number][]): boolean {
    if (!list.length) return true;
    return this.sendEvent('b', { from: this.myId, l: list.slice(0, 400) });
  }

  /** Tell friends a shared parked vehicle was wrecked (or blew up). Rare: one message. */
  sendWreck(index: number, blown: boolean): boolean {
    return this.sendEvent('w', { from: this.myId, i: index, x: blown ? 1 : 0 });
  }

  private sendEvent(event: string, payload: Record<string, unknown>): boolean {
    const ch = this.channel;
    if (this.status !== 'online' || !ch || ch.state !== 'joined') return false;
    void ch.send({ type: 'broadcast', event, payload });
    return true;
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.retryTimer);
    if (this.channel) void this.removeChannel(this.channel);
    this.channel = null;
    void this.client.realtime.disconnect();
  }

  // --- connection ---

  private newChannel(): RealtimeChannel {
    // CloudChannel has the calls used here and nothing else, so it stands in for the real thing.
    if (this.cfg.rooms) return new CloudChannel(this.cfg.rooms, this.code, this.myId) as unknown as RealtimeChannel;
    return this.client.channel(`room:${this.code}`, {
      config: { broadcast: { self: false }, presence: { key: this.myId } },
    });
  }

  private async removeChannel(ch: RealtimeChannel | CloudChannel): Promise<void> {
    if (ch instanceof CloudChannel) ch.close();
    else await this.client.removeChannel(ch);
  }

  /** Subscribe a fresh channel; resolves once joined and the member list has arrived. */
  private connect(): Promise<void> {
    const gen = ++this.generation;
    const ch = this.newChannel();
    this.channel = ch;
    let synced = false;
    let resolveSync: () => void = () => {};
    const firstSync = new Promise<void>((r) => (resolveSync = r));
    ch.on('presence', { event: 'sync' }, () => {
      if (gen !== this.generation) return;
      synced = true;
      resolveSync();
      if (this.me) this.syncPlayers();
    });
    ch.on('broadcast', { event: 's' }, (msg) => {
      if (gen !== this.generation) return;
      const s = parseState(msg.payload);
      if (s && s.id !== this.myId && !this.banned.has(s.id)) this.onState(s, performance.now());
    });
    ch.on('broadcast', { event: 'c' }, (msg) => {
      if (gen !== this.generation) return;
      const m = parseChat(msg.payload);
      if (m && m.id !== this.myId && !this.banned.has(m.id)) this.onChat(m);
    });
    ch.on('broadcast', { event: 'g' }, (msg) => {
      if (gen !== this.generation) return;
      const p = msg.payload as Record<string, unknown> | null;
      if (!p || typeof p !== 'object' || typeof p.from !== 'string' || p.from === this.myId || this.banned.has(p.from)) return;
      this.onGame(p, p.from);
    });
    ch.on('broadcast', { event: 'b' }, (msg) => {
      if (gen !== this.generation) return;
      const p = msg.payload as { from?: unknown; l?: unknown } | null;
      if (!p || typeof p.from !== 'string' || p.from === this.myId || this.banned.has(p.from) || !Array.isArray(p.l)) return;
      const list: [number, number][] = [];
      for (const e of p.l.slice(0, 400)) {
        if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && typeof e[1] === 'number' && Number.isFinite(e[1])) list.push([e[0], e[1]]);
      }
      if (list.length) this.onBreaks(list);
    });
    ch.on('broadcast', { event: 'w' }, (msg) => {
      if (gen !== this.generation) return;
      const p = msg.payload as { from?: unknown; i?: unknown; x?: unknown } | null;
      if (!p || typeof p.from !== 'string' || p.from === this.myId || this.banned.has(p.from)) return;
      if (typeof p.i === 'number' && Number.isInteger(p.i) && p.i >= 0 && p.i < MAX_SHARED) this.onWreck(p.i, p.x === 1);
    });
    ch.on('broadcast', { event: 'k' }, (msg) => {
      if (gen !== this.generation) return;
      this.receiveKick(msg.payload);
    });

    return new Promise<void>((resolve, reject) => {
      let joined = false;
      const timer = setTimeout(() => {
        if (!joined) reject(new RoomError('The room server did not answer in time. Check your internet and try again.', 'connect'));
      }, JOIN_TIMEOUT_MS);
      ch.subscribe((status, err) => {
        if (gen !== this.generation) return;
        if (status === 'SUBSCRIBED') {
          if (joined) return;
          joined = true;
          clearTimeout(timer);
          // The server sends the member list right after the join; an empty room may
          // not trigger a sync, so wait briefly and then read whatever we have.
          const wait = synced ? Promise.resolve() : Promise.race([firstSync, new Promise((r) => setTimeout(r, FIRST_SYNC_WAIT_MS))]);
          void wait.then(() => resolve());
          return;
        }
        const why = err?.message ? `${status}: ${err.message}` : status;
        if (!joined) {
          clearTimeout(timer);
          reject(new RoomError(`Could not reach the room server. Check your internet and try again. (${why})`, 'connect'));
        } else {
          this.lostConnection(why);
        }
      });
    });
  }

  private async track(): Promise<void> {
    const ch = this.channel;
    if (!ch) throw new RoomError('No channel', 'connect');
    const res = await ch.track({ id: this.me.id, nick: this.me.nick, slot: this.me.slot, joinedAt: this.me.joinedAt });
    if (res !== 'ok') throw new RoomError(`Could not announce you in the room (${res}).`, 'connect');
  }

  private lostConnection(why: string): void {
    if (this.closed || this.status === 'reconnecting') return;
    if (this.cfg.rooms && why.includes('closed 4000')) {
      this.close();
      this.onReplaced();
      return;
    }
    console.warn(`[room] connection lost: ${why}`);
    this.setStatus('reconnecting');
    this.scheduleReconnect(0);
  }

  private scheduleReconnect(delay: number): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = window.setTimeout(() => void this.reconnect(), delay);
  }

  /** Tear down and rejoin with the same id, nickname and slot. Retries with backoff until it works. */
  private async reconnect(): Promise<void> {
    if (this.closed) return;
    if (this.rejoining) {
      this.rejoinAgain = true; // one more round once the current attempt ends
      return;
    }
    this.rejoining = true;
    try {
      await this.rejoinOnce();
    } finally {
      this.rejoining = false;
    }
    if (this.rejoinAgain && !this.closed) {
      this.rejoinAgain = false;
      this.scheduleReconnect(0);
    }
  }

  private async rejoinOnce(): Promise<void> {
    const old = this.channel;
    this.channel = null;
    this.generation++; // ignore late events from the old channel
    if (old) await this.removeChannel(old).catch(() => {});
    // The socket may be dead without knowing it (phone was locked). Close it fully
    // first: a connect() while it is still closing does nothing.
    await this.client.realtime.disconnect().catch(() => {});
    try {
      await this.connect();
      await this.track();
      if (document.hidden) this.cloud?.hidden(true);
      else this.asleep = false; // the new line began with who is host now
      this.retryDelay = 1000;
      this.syncPlayers();
      this.setStatus('online');
      this.onNeedState();
    } catch (err) {
      if (this.closed) return;
      console.warn('[room] reconnect failed, retrying', err);
      this.retryDelay = Math.min(this.retryDelay * 2, 10000);
      this.scheduleReconnect(this.retryDelay);
    }
  }

  private setStatus(s: RoomStatus): void {
    if (this.status === s) return;
    this.status = s;
    this.onStatus(s);
  }

  /** Phone lock or app switch: the socket may be dead without knowing it, so rejoin. */
  private watchPage(): void {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.onAway();
        this.hiddenAt = performance.now();
        this.asleep = true;
        this.cloud?.hidden(true);
        return;
      }
      const away = performance.now() - this.hiddenAt;
      const ch = this.channel;
      if (away > HIDDEN_RECONNECT_MS || !ch || ch.state !== 'joined') {
        this.setStatus('reconnecting');
        this.scheduleReconnect(0);
      } else {
        const cloud = this.cloud;
        if (cloud) {
          cloud.hidden(false);
          void cloud.upToDate().then(() => {
            if (document.hidden || cloud !== this.cloud) return;
            this.asleep = false;
            this.onNeedState();
          });
        } else this.asleep = false;
        this.onNeedState();
      }
    });
    window.addEventListener('pagehide', () => {
      this.onAway();
      if (this.cfg.rooms && !this.closed) keepPlayerId(this.code, this.myId, false);
      this.close();
    });
    if (this.cfg.rooms) window.setInterval(() => void (this.closed || keepPlayerId(this.code, this.myId)), 2000);
  }

  // --- presence ---

  private readPresence(): PlayerInfo[] {
    const state = this.channel?.presenceState() ?? {};
    const list: PlayerInfo[] = [];
    for (const [key, metas] of Object.entries(state)) {
      const p = parsePlayer(key, metas[0]);
      if (p) list.push(p);
    }
    return list;
  }

  private receiveKick(p: unknown): void {
    if (!p || typeof p !== 'object') return;
    const { by, target } = p as Record<string, unknown>;
    // Only the host (by our own presence list) can kick, and not themselves.
    if (typeof by !== 'string' || typeof target !== 'string' || by !== this.hostId || by === target) return;
    if (target === this.myId) {
      markKicked(this.code);
      dropPlayerId();
      this.close();
      this.onKicked();
      return;
    }
    if (this.banned.has(target)) return;
    const who = this.players.find((q) => q.id === target);
    this.banned.add(target);
    if (who) this.onKick(who);
    this.syncPlayers();
  }

  private syncPlayers(): void {
    const all = this.readPresence();
    this.held = new Map(Object.entries(this.cloud?.held ?? {}).filter(([id]) => id !== this.myId && !this.banned.has(id)).map(([id, m]) => [id, parsePlayer(id, m)?.nick ?? 'Player']));
    // A removed player whose client ignored the kick is still in presence: the host
    // repeats the kick so newcomers hide them too.
    if (this.isHost) for (const p of all) if (this.banned.has(p.id)) this.sendEvent('k', { by: this.myId, target: p.id });
    const list = all.filter((p) => !this.banned.has(p.id));
    const mine = list.find((p) => p.id === this.myId);
    if (this.cfg.rooms) {
      // On Cloudflare the room's own clock says who came first (a phone's may be wrong). Until
      // it has answered we are the newest.
      if (mine) this.me = { ...this.me, joinedAt: mine.joinedAt };
      else list.push({ ...this.me, joinedAt: Number.MAX_SAFE_INTEGER });
    } else if (!mine) list.push(this.me); // our own track may not be echoed yet
    list.sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    const before = new Set(this.players.map((p) => p.id));
    this.players = list;
    this.onPlayers(list);
    if (list.some((p) => !before.has(p.id))) this.onNeedState();
  }
}
