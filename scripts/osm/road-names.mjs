// Road names for the marking page (mark.html): node scripts/osm/road-names.mjs
// Reads the saved OSM export and the built map, writes public/map/road-names.json { id: name }.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DIR, MAP_OUT_PATH, loadRaw } from './common.mjs';

const raw = await loadRaw();
const map = JSON.parse(await readFile(MAP_OUT_PATH, 'utf8'));
const ids = new Set(map.roads.map((r) => r.id));
const names = {};
for (const el of raw.main) {
  if (el.type !== 'way' || !ids.has(el.id) || !el.tags?.highway) continue;
  const name = el.tags['name:en'] ?? el.tags.name ?? el.tags.ref;
  if (name) names[el.id] = name;
}
if (!Object.keys(names).length) throw new Error('No road names found in the OSM export');
await writeFile(join(DIR, '..', '..', 'public', 'map', 'road-names.json'), JSON.stringify(names) + '\n');
console.log(`${Object.keys(names).length} of ${ids.size} roads have a name`);
