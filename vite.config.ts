import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';

// Supabase settings without the VITE_ prefix: Vercel will not save a key-like
// variable with a public framework prefix. Only these names are baked into the
// game at build time (from .env.local or the Vercel project settings); every other
// variable stays out of the browser bundle. All values are public by design.
// Live rooms: everything built on Vercel uses the rooms on Cloudflare (Bunny, 2027-01-02). To go
// back to rooms on Supabase, set ROOMS_ON_CLOUDFLARE to false and publish again. A local build
// uses Supabase unless CLOUD_ROOMS_URL is set.
const PUBLIC_VARS = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'CLOUD_ROOMS_URL'] as const;
const ROOMS_ON_CLOUDFLARE = true;
const ROOMS = 'https://kurnool-rooms.kurnoolchaos.workers.dev';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const define: Record<string, string> = {};
  for (const k of PUBLIC_VARS) define[`__${k}__`] = JSON.stringify((process.env[k] ?? env[k] ?? '').trim());
  if (ROOMS_ON_CLOUDFLARE && process.env.VERCEL_ENV) define.__CLOUD_ROOMS_URL__ = JSON.stringify(ROOMS);
  // The real game, not a test link or a local build: only here are race times saved.
  define.__MAIN_GAME__ = JSON.stringify(process.env.VERCEL_ENV === 'production');
  // The game's version for the About page (not an env var).
  define.__APP_VERSION__ = JSON.stringify((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version);
  // Two pages: the game, and the map marking page.
  const input = { main: resolve(import.meta.dirname, 'index.html'), mark: resolve(import.meta.dirname, 'mark.html') };
  return { define, input };
});
