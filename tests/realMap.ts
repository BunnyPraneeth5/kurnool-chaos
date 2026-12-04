import { loadMap } from '../src/map/loadMap';
import type { MapData } from '../src/map/types';

// The real built map (public/map/kurnool.json) for tests that check the city itself.
// node:fs is imported by name at run time (the project has no Node types).
let cached: Promise<MapData> | null = null;

async function readText(path: string): Promise<string> {
  const fsName = 'node:fs';
  const fs = (await import(/* @vite-ignore */ fsName)) as { readFileSync(p: string, enc: string): string };
  return fs.readFileSync(path, 'utf8');
}

export function loadRealMap(): Promise<MapData> {
  if (!cached) {
    cached = readText('public/map/kurnool.json').then(async (text) => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = (async () => new Response(text, { headers: { 'content-type': 'application/json' } })) as typeof fetch;
      try {
        return await loadMap('kurnool.json');
      } finally {
        globalThis.fetch = realFetch;
      }
    });
  }
  return cached;
}
