import { loadMap } from '../src/map/loadMap';
import { Terrain, setTerrain } from '../src/map/terrain';
import type { MapData } from '../src/map/types';

// The real built map (public/map/kurnool.json) for tests that check the city itself.
// node:fs is imported by name at run time (the project has no Node types).
let cached: Promise<MapData> | null = null;

type Fs = { readFileSync(p: string, enc?: string): string & { buffer: ArrayBuffer; byteOffset: number; byteLength: number } };

async function fs(): Promise<Fs> {
  const fsName = 'node:fs';
  return (await import(/* @vite-ignore */ fsName)) as Fs;
}

async function readText(path: string): Promise<string> {
  return (await fs()).readFileSync(path, 'utf8');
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

/** The real map with its real ground heights set (for the collision world). */
export async function loadRealMapWithTerrain(): Promise<MapData> {
  const map = await loadRealMap();
  const b = (await fs()).readFileSync(`public/map/${map.terrain.file}`);
  const copy = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
  setTerrain(new Terrain(map.terrain, new Int16Array(copy)));
  return map;
}
