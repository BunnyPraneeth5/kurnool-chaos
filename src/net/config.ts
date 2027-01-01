// Supabase settings, baked in at build time by vite.config.ts from SUPABASE_URL and
// SUPABASE_PUBLISHABLE_KEY (.env.local locally, Vercel project settings for deploys).
// Both are public by design. CLOUD_ROOMS_URL: set, the live rooms of this build run on
// Cloudflare (cloudflare/rooms); not set, on Supabase. vite.config.ts sets it on Vercel.

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_PUBLISHABLE_KEY__: string;
declare const __CLOUD_ROOMS_URL__: string;
declare const __MAIN_GAME__: boolean;

/** The real game, not a test link or a local build. */
export const MAIN_GAME = __MAIN_GAME__;

export class NetConfigError extends Error {}

export interface NetConfig {
  url: string;
  key: string;
  /** Address of the Cloudflare rooms, or '' for rooms on Supabase. */
  rooms: string;
}

/** Throws NetConfigError naming the missing variables. No silent fallback. */
export function readNetConfig(): NetConfig {
  const url = __SUPABASE_URL__.trim();
  const key = __SUPABASE_PUBLISHABLE_KEY__.trim();
  const missing = [!url && 'SUPABASE_URL', !key && 'SUPABASE_PUBLISHABLE_KEY'].filter(Boolean);
  if (missing.length) {
    throw new NetConfigError(
      `This build has no ${missing.join(' or ')}. Add it to .env.local (local) or to the Vercel project settings, then rebuild.`,
    );
  }
  if (!/^https:\/\/[^/]+$/.test(url.replace(/\/$/, ''))) {
    throw new NetConfigError(`SUPABASE_URL should look like https://xxxx.supabase.co, but it is "${url}".`);
  }
  const rooms = __CLOUD_ROOMS_URL__.trim().replace(/\/$/, '');
  if (rooms && !/^(https:\/\/[^/]+|http:\/\/(localhost|127\.0\.0\.1):\d+)$/.test(rooms)) {
    throw new NetConfigError(`CLOUD_ROOMS_URL should look like https://xxxx.workers.dev, but it is "${rooms}".`);
  }
  return { url: url.replace(/\/$/, ''), key, rooms };
}

export function hasNetConfig(): boolean {
  try {
    readNetConfig();
    return true;
  } catch {
    return false;
  }
}
