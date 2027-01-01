import { DurableObject } from 'cloudflare:workers';

// Live rooms on Cloudflare: one Durable Object per room code. It keeps who is in the room and
// since when, says who is the host (an awake phone), passes every message on to the others unread,
// and remembers for a while what the phones ask it to. Phones decide the rest.
//
// The first letter of a message says what it is (src/net/cloudRooms.ts is the other end):
//   phone -> room   B{...} pass on to the others   T{...} my presence   U I leave   P<n> ping
//                   H1 my page is hidden, H0 it shows again
//                   K{...} remember this for me    R{...} remember this for the room (host only)
//   room -> phone   B{...} from someone else       M{...} who is here   Q<n> answer to a ping
//                   W{...} what I remember (once, before the first M)

const CODE = /^[A-Z0-9]{6}$/;
const ID = /^[\w-]{1,32}$/;
/** Our own pages and a developer's laptop. Keeps other websites out; it is not a login. */
const ORIGIN = /^(https:\/\/kurnool-chaos(-[a-z0-9-]+)?\.vercel\.app|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
/** The game stops at 6 players; a little more lets a newcomer see that the room is full. */
const MAX_SOCKETS = 10;
const MAX_CHARS = 64 * 1024;
/** Messages a second from one phone (the game sends about 10). */
const MAX_RATE = 40;
/** A phone that lost its signal says nothing: gone after this long. */
const STALE_MS = 70_000;
const SWEEP_MS = 5000;
/** A player who drops or reloads keeps their place this long; an empty room is remembered as long. */
const KEEP_MS = 120_000;
/** The host's page has been hidden, or their phone silent (they ping every 2 s), this long: the next one is host. */
const HIDDEN_MS = 3000;
const SILENT_MS = 6000;
const HOST_CHECK_MS = 500;
/** What one phone may have remembered, and how often it goes to the disk. */
const MAX_SAVE = 12_000;
const MAX_ROOM_SAVE = 32_000;
const STORE_MS = 10_000;

interface Seat {
  id: string;
  meta: unknown;
  /** when they joined, by this room's clock: whoever is first is the host */
  at: number;
  /** their page has been hidden since then */
  hid?: number;
}

/** JSON text as the phone sent it, and when. */
interface Save {
  t: number;
  v: string;
}

interface Memory {
  host: string;
  /** players who dropped, by id: their place is kept */
  held: Record<string, { at: number; left: number; meta: unknown }>;
  saves: Record<string, Save>;
  room: Save | null;
  /** when this was last written to the disk */
  stored: number;
}

const blank = (): Memory => ({ host: '', held: {}, saves: {}, room: null, stored: 0 });

interface Use {
  seen: number;
  from: number;
  count: number;
}

export class GameRoom extends DurableObject<Env> {
  private readonly use = new Map<WebSocket, Use>();
  private swept = Date.now();
  /** Cloudflare's code for the city this room runs in, such as SIN. */
  private place = '';
  private mem = blank();
  private changed = false;
  private hostAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      this.mem = (await ctx.storage.get<Memory>('mem')) ?? blank();
    });
  }

  override async fetch(request: Request): Promise<Response> {
    const id = new URL(request.url).searchParams.get('id') ?? '';
    const now = Date.now();
    if (!this.open().length && now - this.mem.stored > KEEP_MS + STORE_MS) this.mem = blank();
    this.expire(now);
    // The same player again (a dropped phone coming back): the old line goes.
    // Nobody saw them go, so they keep their place in the order.
    let was: Seat | null = null;
    for (const ws of this.open()) {
      if (this.seat(ws).id !== id) continue;
      was = this.seat(ws);
      this.drop(ws, 4000, 'replaced');
    }
    if (this.open().length >= MAX_SOCKETS) return new Response('Room full', { status: 429 });
    if (!this.place) this.place = await findPlace();
    const held = this.mem.held[id];
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, meta: was?.meta ?? null, at: was?.at ?? held?.at ?? now } satisfies Seat);
    delete this.mem.held[id];
    this.changed = true;
    server.send(this.memory(id, now));
    server.send(this.members());
    return new Response(null, { status: 101, webSocket: client });
  }

  override webSocketMessage(ws: WebSocket, msg: string | ArrayBuffer): void {
    if (typeof msg !== 'string' || msg.length > MAX_CHARS) return this.drop(ws, 1009, 'bad message');
    const now = Date.now();
    if (!this.allow(ws, now)) return;
    const kind = msg[0];
    if (kind === 'B') {
      for (const o of this.open()) if (o !== ws) o.send(msg);
    } else if (kind === 'P') {
      ws.send(`Q${msg.slice(1, 20)}`);
    } else if (kind === 'T') {
      let meta: unknown;
      try {
        meta = JSON.parse(msg.slice(1));
      } catch {
        return this.drop(ws, 1007, 'bad presence');
      }
      if (msg.length > 1000) return this.drop(ws, 1009, 'presence too long');
      ws.serializeAttachment({ ...this.seat(ws), meta } satisfies Seat);
      this.pickHost(now);
      this.tellMembers();
    } else if (kind === 'U') {
      const seat = this.seat(ws);
      delete this.mem.saves[seat.id];
      this.changed = true;
      ws.serializeAttachment({ ...seat, meta: null } satisfies Seat);
      this.pickHost(now);
      this.tellMembers();
    } else if (kind === 'H') {
      const seat = this.seat(ws);
      if (msg[1] === '1') seat.hid ??= now;
      else delete seat.hid;
      ws.serializeAttachment(seat);
      if (this.pickHost(now)) this.tellMembers();
    } else if (kind === 'K' || kind === 'R') {
      const id = this.seat(ws).id, v = msg.slice(1);
      if (kind === 'R' && id !== this.mem.host) return; // a phone that does not know yet it is no longer the host
      if (v.length > (kind === 'K' ? MAX_SAVE : MAX_ROOM_SAVE) || !isJson(v)) return this.drop(ws, 1009, 'bad save');
      if (kind === 'K') this.mem.saves[id] = { t: now, v };
      else this.mem.room = { t: now, v };
      this.changed = true;
    }
    if (now - this.hostAt > HOST_CHECK_MS) {
      this.hostAt = now;
      const gone = this.expire(now);
      if (this.pickHost(now) || gone) this.tellMembers();
    }
    if (now - this.swept > SWEEP_MS) this.sweep(now);
    if (this.changed && now - this.mem.stored > STORE_MS) this.store(now);
  }

  override webSocketClose(ws: WebSocket, code: number): void {
    this.drop(ws, code >= 3000 && code < 5000 ? code : 1000, 'closed');
    this.left(ws);
  }

  override webSocketError(ws: WebSocket): void {
    this.drop(ws, 1011, 'error');
    this.left(ws);
  }

  /** Nobody came back: forget the room. */
  override async alarm(): Promise<void> {
    if (this.open().length || Date.now() - this.mem.stored < KEEP_MS) return;
    this.mem = blank();
    await this.ctx.storage.deleteAll();
  }

  /** A line is gone. Unless they left on purpose or are back on another one, their place is kept. */
  private left(ws: WebSocket): void {
    const seat = this.seat(ws), now = Date.now();
    const others = this.open().filter((o) => o !== ws);
    if (seat.meta && !others.some((o) => this.seat(o).id === seat.id)) {
      this.mem.held[seat.id] ??= { at: seat.at, left: now, meta: seat.meta };
    }
    ws.serializeAttachment({ ...seat, meta: null } satisfies Seat); // counted once
    this.pickHost(now);
    this.tellMembers();
    if (others.length) {
      this.changed = true;
      return;
    }
    if (!Object.keys(this.mem.held).length) this.mem = blank(); // the last one left on purpose
    this.store(now);
    void this.ctx.storage.setAlarm(now + KEEP_MS + 1000);
  }

  private store(now: number): void {
    this.changed = false;
    this.mem.stored = now;
    // Messages need not wait for the disk.
    void this.ctx.storage.put('mem', this.mem, { allowUnconfirmed: true });
  }

  /** Forget who has been away too long. True if the list others see changed. */
  private expire(now: number): boolean {
    let gone = false;
    for (const [id, h] of Object.entries(this.mem.held)) {
      if (now - h.left <= KEEP_MS) continue;
      delete this.mem.held[id];
      delete this.mem.saves[id];
      gone = this.changed = true;
    }
    return gone;
  }

  /** The host stays host while their phone is awake; else the first awake one. True if it changed. */
  private pickHost(now: number): boolean {
    const all = this.open().filter((ws) => this.seat(ws).meta).sort((a, b) => this.seat(a).at - this.seat(b).at);
    const awake = (ws: WebSocket): boolean => {
      const hid = this.seat(ws).hid, seen = this.use.get(ws)?.seen ?? now;
      return (hid === undefined || now - hid < HIDDEN_MS) && now - seen < SILENT_MS;
    };
    const cur = all.find((ws) => this.seat(ws).id === this.mem.host);
    if (cur && awake(cur)) return false;
    const next = all.find(awake) ?? cur ?? all[0];
    const id = next ? this.seat(next).id : '';
    if (id === this.mem.host) return false;
    this.mem.host = id;
    return (this.changed = true);
  }

  /** For someone who just came: their own save, the room's, and those of players who dropped. */
  private memory(id: string, now: number): string {
    const one = (s: Save | null | undefined): string => (s ? `{"ago":${Math.max(0, now - s.t)},"v":${s.v}}` : 'null');
    const gone = Object.keys(this.mem.held).filter((p) => this.mem.saves[p]).map((p) => `${JSON.stringify(p)}:${one(this.mem.saves[p])}`);
    return `W{"me":${one(this.mem.saves[id])},"room":${one(this.mem.room)},"gone":{${gone.join()}}}`;
  }

  private open(): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);
  }

  private seat(ws: WebSocket): Seat {
    return ws.deserializeAttachment() as Seat;
  }

  private members(): string {
    const m: Record<string, unknown> = {};
    for (const ws of this.open()) {
      const s = this.seat(ws);
      if (s.meta) m[s.id] = { ...(s.meta as object), joinedAt: s.at };
    }
    const held: Record<string, unknown> = {};
    for (const [id, h] of Object.entries(this.mem.held)) held[id] = h.meta;
    return `M${JSON.stringify({ m, at: this.place, h: this.mem.host, z: held })}`;
  }

  private tellMembers(): void {
    const text = this.members();
    for (const ws of this.open()) ws.send(text);
  }

  private drop(ws: WebSocket, code: number, why: string): void {
    this.use.delete(ws);
    try {
      ws.close(code, why);
    } catch {
      // already closed
    }
  }

  /** Counts messages; false when this phone sends far too many. */
  private allow(ws: WebSocket, now: number): boolean {
    let u = this.use.get(ws);
    if (!u) this.use.set(ws, (u = { seen: now, from: now, count: 0 }));
    u.seen = now;
    if (now - u.from >= 1000) {
      u.from = now;
      u.count = 0;
    }
    return ++u.count <= MAX_RATE;
  }

  private sweep(now: number): void {
    this.swept = now;
    for (const ws of this.open()) {
      const u = this.use.get(ws);
      if (!u) this.use.set(ws, { seen: now, from: now, count: 0 }); // the room has just woken up
      else if (now - u.seen > STALE_MS) {
        this.drop(ws, 4001, 'silent');
        this.left(ws);
      }
    }
  }
}

function isJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

/** Only shown in the delay display; the room works without it. */
async function findPlace(): Promise<string> {
  try {
    const r = await fetch('https://www.cloudflare.com/cdn-cgi/trace', { signal: AbortSignal.timeout(1500) });
    return /^colo=(\w+)$/m.exec(await r.text())?.[1] ?? '?';
  } catch {
    return '?';
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const code = url.pathname.match(/^\/room\/([^/]+)$/)?.[1];
    if (!code) return new Response('Kurnool Chaos rooms', { status: url.pathname === '/' ? 200 : 404 });
    const origin = request.headers.get('Origin');
    if (origin && !ORIGIN.test(origin)) return new Response('Not from here', { status: 403 });
    if (!CODE.test(code) || !ID.test(url.searchParams.get('id') ?? '')) return new Response('Bad room or player', { status: 400 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Needs a WebSocket', { status: 426 });
    // Players are in India: ask for Asia, whoever opens the room.
    return env.ROOMS.getByName(code, { locationHint: 'apac' }).fetch(request);
  },
} satisfies ExportedHandler<Env>;
