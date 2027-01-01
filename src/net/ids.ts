// Room codes, player ids and nicknames (ARCHITECTURE: Multiplayer).

/** Uppercase letters and digits without 0/O/1/I, so codes are easy to read out. */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const NICK_MAX = 16;
const NICK_STORE = 'kc.nick';

function randomChars(n: number, chars: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  let s = '';
  for (const b of bytes) s += chars[b % chars.length];
  return s;
}

export function newRoomCode(): string {
  return randomChars(6, CODE_CHARS);
}

/** Normalises user input ("k7mp q2" -> "K7MPQ2"); returns null if it is not a valid code. */
export function parseRoomCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const c = raw.replace(/[\s-]/g, '').toUpperCase();
  return CODE_RE.test(c) ? c : null;
}

/** One id per page load, so two tabs on one laptop are two players. */
export function newPlayerId(): string {
  return randomChars(10, 'abcdefghijklmnopqrstuvwxyz0123456789');
}

// Rooms on Cloudflare: whoever reloads, or opens the room again soon after the browser closed it,
// is the same player. The id belongs to this tab (sessionStorage); for a tab that was closed, this
// phone remembers it for 2 minutes more. Two tabs open at once stay two players.
const ID_STORE = 'kc.player';
const ID_KEEP_MS = 2 * 60 * 1000;
/** A tab that is open says so at least this often (background tabs are slow). */
const ID_OPEN_MS = 5000;

interface KeptId {
  code: string;
  id: string;
  /** last sign of life; `open`: the page was still there then */
  at: number;
  open: boolean;
}

function readKept(store: Storage): KeptId | null {
  const v = JSON.parse(store.getItem(ID_STORE) ?? 'null') as KeptId | null;
  return v && typeof v.code === 'string' && /^[a-z0-9]{10}$/.test(v.id) && typeof v.at === 'number' ? v : null;
}

/** Our id for this room: the one we had there a moment ago, or a new one. */
export function playerIdFor(code: string, now = Date.now()): string {
  let id = '';
  try {
    const mine = readKept(sessionStorage), last = readKept(localStorage);
    if (mine?.code === code && now - mine.at < ID_KEEP_MS) id = mine.id;
    else if (last?.code === code && now - last.at < ID_KEEP_MS && (!last.open || now - last.at > ID_OPEN_MS)) id = last.id;
  } catch {
    // private mode: a reload is a new player
  }
  id ||= newPlayerId();
  keepPlayerId(code, id, true, now);
  return id;
}

/** We are still here (every few seconds), or our page goes away now (`open` false). */
export function keepPlayerId(code: string, id: string, open = true, now = Date.now()): void {
  try {
    const text = JSON.stringify({ code, id, at: now, open } satisfies KeptId);
    sessionStorage.setItem(ID_STORE, text);
    localStorage.setItem(ID_STORE, text);
  } catch {
    // private mode: a reload is a new player
  }
}

/** We left on purpose, or were removed: next time we are somebody new. */
export function dropPlayerId(): void {
  try {
    sessionStorage.removeItem(ID_STORE);
    localStorage.removeItem(ID_STORE);
  } catch {
    // private mode: nothing was kept
  }
}

/** Trims, drops control characters and caps the length. Shown with textContent only. */
export function cleanNick(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').replace(/\s+/g, ' ').trim().slice(0, NICK_MAX);
}

export function loadNick(): string {
  try {
    return cleanNick(localStorage.getItem(NICK_STORE));
  } catch {
    return '';
  }
}

export function saveNick(nick: string): void {
  try {
    localStorage.setItem(NICK_STORE, nick);
  } catch {
    // private mode: the nickname just is not remembered
  }
}

/** Chat text: no control characters, single spaces, capped. Shown with textContent only. */
export function cleanChat(raw: unknown, max: number): string {
  if (typeof raw !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const KICK_STORE = 'kc.kicked';
const KICK_BLOCK_MS = 10 * 60 * 1000;

/** Remember that the host removed us, so the same link does not drop us straight back in. */
export function markKicked(code: string): void {
  try {
    localStorage.setItem(KICK_STORE, JSON.stringify({ code, until: Date.now() + KICK_BLOCK_MS }));
  } catch {
    // private mode: nothing remembered
  }
}

/** Minutes until we may rejoin `code` after a kick, or 0. */
export function kickedMinutesLeft(code: string): number {
  try {
    const v = JSON.parse(localStorage.getItem(KICK_STORE) ?? 'null') as { code?: string; until?: number } | null;
    if (!v || v.code !== code || typeof v.until !== 'number') return 0;
    const ms = v.until - Date.now();
    return ms > 0 ? Math.ceil(ms / 60000) : 0;
  } catch {
    return 0;
  }
}

export function roomLink(code: string): string {
  const u = new URL(location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('room', code);
  return u.toString();
}
