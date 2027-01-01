// The live connection of a room on Cloudflare (cloudflare/rooms/index.ts is the other end).
// It has the same few calls room.ts uses of Supabase Realtime, so Room works with either.

const PING_MS = 2000;
/** No answer for this long while the page is showing: the line is dead. */
const DEAD_MS = 10000;

type Status = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'CLOSED';
/** What the room remembered, with how old it is (ms). Unchecked: memory.ts reads it. */
export interface Remembered {
  ago: number;
  v: unknown;
}
export interface RoomMemory {
  me: Remembered | null;
  room: Remembered | null;
  /** saves of players who dropped and may come back */
  gone: Record<string, Remembered>;
}

type Heard = (msg: { payload: unknown }) => void;

export class CloudChannel {
  state: 'closed' | 'joining' | 'joined' = 'closed';
  /** There and back to the room, ms (smoothed); null before the first answer. */
  pingMs: number | null = null;
  /** Cloudflare's code for the city the room runs in. */
  place = '';

  /** Who is host, as the room says ('' = nobody yet). */
  host = '';
  /** Players who dropped and whose place is kept: what they last said about themselves. */
  held: Record<string, unknown> = {};
  memory: RoomMemory = { me: null, room: null, gone: {} };

  private ws: WebSocket | null = null;
  private asks = 0;
  private readonly asked = new Map<string, () => void>();
  private members: Record<string, unknown[]> = {};
  private readonly heard = new Map<string, Heard>();
  private onSync: () => void = () => {};
  private tell: (status: Status, err?: Error) => void = () => {};
  private timer: ReturnType<typeof setInterval> | undefined;
  private pingAt = 0;
  private waiting = false;
  private readonly link: string;

  constructor(base: string, code: string, id: string) {
    this.link = `${base.replace(/^http/, 'ws')}/room/${code}?id=${encodeURIComponent(id)}`;
  }

  on(type: 'presence' | 'broadcast', filter: { event: string }, fn: Heard): this {
    if (type === 'presence') this.onSync = () => fn({ payload: null });
    else this.heard.set(filter.event, fn);
    return this;
  }

  subscribe(tell: (status: Status, err?: Error) => void): this {
    this.tell = tell;
    this.state = 'joining';
    const ws = new WebSocket(this.link);
    this.ws = ws;
    ws.onmessage = (e) => this.receive(String(e.data));
    ws.onclose = (e) => this.lost(`closed ${e.code}${e.reason ? ` ${e.reason}` : ''}`);
    return this;
  }

  send(msg: { type: 'broadcast'; event: string; payload: unknown }): Promise<'ok' | 'error'> {
    return this.write(`B${JSON.stringify({ e: msg.event, p: msg.payload })}`);
  }

  track(meta: Record<string, unknown>): Promise<'ok' | 'error'> {
    return this.write(`T${JSON.stringify(meta)}`);
  }

  untrack(): Promise<'ok' | 'error'> {
    return this.write('U');
  }

  /** Our page is hidden (the phone is locked or shows another app), or back. */
  hidden(on: boolean): void {
    void this.write(on ? 'H1' : 'H0');
  }

  /** Have the room remember something for us, or (the host) for the whole room. */
  remember(what: 'me' | 'room', value: unknown): void {
    void this.write(`${what === 'me' ? 'K' : 'R'}${JSON.stringify(value)}`);
  }

  /** Resolves once everything the room has sent us until now has arrived. */
  upToDate(): Promise<void> {
    const key = `s${++this.asks}`;
    return new Promise((done) => {
      this.asked.set(key, done);
      void this.write(`P${key}`);
    });
  }

  presenceState(): Record<string, unknown[]> {
    return this.members;
  }

  close(): void {
    clearInterval(this.timer);
    this.state = 'closed';
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    ws.onmessage = ws.onclose = null;
    ws.close(1000);
  }

  private write(text: string): Promise<'ok' | 'error'> {
    if (this.state !== 'joined' || this.ws?.readyState !== 1) return Promise.resolve('error');
    this.ws.send(text);
    return Promise.resolve('ok');
  }

  private receive(text: string): void {
    const kind = text[0];
    if (kind === 'Q') {
      const ask = this.asked.get(text.slice(1));
      if (ask) {
        this.asked.delete(text.slice(1));
        ask();
        return;
      }
      if (Number(text.slice(1)) !== this.pingAt) return;
      const ms = performance.now() - this.pingAt;
      this.pingMs = this.pingMs === null ? ms : this.pingMs * 0.7 + ms * 0.3;
      this.waiting = false;
      return;
    }
    let body: { e?: unknown; p?: unknown; m?: unknown; at?: unknown; h?: unknown; z?: unknown } & Partial<RoomMemory>;
    try {
      body = JSON.parse(text.slice(1)) as typeof body;
    } catch {
      console.warn('[room] unreadable message');
      return;
    }
    if (kind === 'B') {
      if (typeof body.e === 'string') this.heard.get(body.e)?.({ payload: body.p });
    } else if (kind === 'W') {
      this.memory = { me: body.me ?? null, room: body.room ?? null, gone: body.gone ?? {} };
    } else if (kind === 'M') {
      this.host = typeof body.h === 'string' ? body.h : '';
      this.held = (body.z ?? {}) as Record<string, unknown>;
      this.members = {};
      for (const [id, meta] of Object.entries((body.m ?? {}) as Record<string, unknown>)) this.members[id] = [meta];
      if (typeof body.at === 'string') this.place = body.at;
      const first = this.state === 'joining';
      if (first) this.state = 'joined';
      this.onSync();
      if (!first) return;
      this.timer = setInterval(() => this.ping(), PING_MS);
      this.ping();
      this.tell('SUBSCRIBED');
    }
  }

  private ping(): void {
    const now = performance.now();
    if (this.waiting) {
      const hidden = typeof document !== 'undefined' && document.hidden;
      if (!hidden && now - this.pingAt > DEAD_MS) this.lost('no answer');
      return;
    }
    this.waiting = true;
    this.pingAt = Math.round(now * 10) / 10;
    void this.write(`P${this.pingAt}`);
  }

  private lost(why: string): void {
    const joined = this.state === 'joined';
    this.close();
    this.tell(joined ? 'CLOSED' : 'CHANNEL_ERROR', new Error(why));
  }
}
