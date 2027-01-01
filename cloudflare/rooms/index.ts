import { DurableObject } from 'cloudflare:workers';

// Live rooms on Cloudflare (level 1, messenger): one Durable Object per room code. It keeps
// who is in the room and since when, and passes every message on to the others, unread. Phones decide the rest.
//
// The first letter of a message says what it is (src/net/cloudRooms.ts is the other end):
//   phone -> room   B{...} pass on to the others   T{...} my presence   U I leave   P<n> ping
//   room -> phone   B{...} from someone else       M{...} who is here   Q<n> answer to a ping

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

interface Seat {
  id: string;
  meta: unknown;
  /** when they joined, by this room's clock: whoever is first is the host */
  at: number;
}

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

  override async fetch(request: Request): Promise<Response> {
    const id = new URL(request.url).searchParams.get('id') ?? '';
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
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, meta: was?.meta ?? null, at: was?.at ?? Date.now() } satisfies Seat);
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
      this.tellMembers();
    } else if (kind === 'U') {
      ws.serializeAttachment({ ...this.seat(ws), meta: null } satisfies Seat);
      this.tellMembers();
    }
    if (now - this.swept > SWEEP_MS) this.sweep(now);
  }

  override webSocketClose(ws: WebSocket, code: number): void {
    this.drop(ws, code >= 3000 && code < 5000 ? code : 1000, 'closed');
    this.tellMembers();
  }

  override webSocketError(ws: WebSocket): void {
    this.drop(ws, 1011, 'error');
    this.tellMembers();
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
    return `M${JSON.stringify({ m, at: this.place })}`;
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
    let gone = false;
    for (const ws of this.open()) {
      const u = this.use.get(ws);
      if (!u) this.use.set(ws, { seen: now, from: now, count: 0 }); // the room has just woken up
      else if (now - u.seen > STALE_MS) {
        this.drop(ws, 4001, 'silent');
        gone = true;
      }
    }
    if (gone) this.tellMembers();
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
