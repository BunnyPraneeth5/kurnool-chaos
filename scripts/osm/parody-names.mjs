import { readFile } from 'node:fs/promises';

export const signNamesPath = new URL('../../src/map/signNames.json', import.meta.url);

export async function loadParodyNames() {
  const md = await readFile(new URL('../../docs/MAP-SPEC.md', import.meta.url), 'utf8');
  const section = md.split(/^## Parody names\s*$/m)[1]?.split(/^## /m)[0];
  if (!section) throw new Error('MAP-SPEC.md is missing the Parody names table');
  const rows = new Map();
  for (const line of section.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    const [real, name, nameTe] = line.split('|').slice(1, 4).map(value => value.trim());
    if (real === 'Real place or sign slot' || real === '---') continue;
    if (!real || !name || !nameTe || /[^\x20-\x7e’–]/.test(name) || !/[\u0c00-\u0c7f]/.test(nameTe) || rows.has(real)) {
      throw new Error(`Invalid or repeated parody name row: ${line}`);
    }
    rows.set(real, { name, nameTe });
  }
  return rows;
}

export function requireParody(names, real) {
  const entry = names.get(real);
  if (!entry) throw new Error(`Add a parody name in MAP-SPEC.md for "${real}"`);
  return entry;
}

export function signNames(names) {
  const label = real => requireParody(names, real);
  const boardTypes = [
    'SILKS & SAREES', 'GOLD JEWELLERY', 'MOBILES', 'CEMENT', 'ADMISSIONS OPEN', 'BIRYANI HOUSE',
    'TILES & GRANITE', 'MOTORS', 'HOSPITAL 24x7', 'FURNITURE', 'TEXTILES', 'SWEETS', 'COACHING CENTRE', 'PAINTS',
  ];
  return {
    market: [
      ...Array.from({ length: 12 }, (_, i) => label(`Market Shop ${String(i + 1).padStart(2, '0')}`)),
      ...Array.from({ length: 4 }, (_, i) => label(`Raj Vihar Shop ${i + 1}`)),
    ],
    hoardings: boardTypes.map(type => label(`Hoarding ${type}`)),
    civic: Object.fromEntries(Object.entries({
      'district-court': 'Kurnool District Court',
      'college-library': 'Medical College Central Library',
      'ii-town-police': 'II Town Police Station',
      'municipal-office': 'Kurnool Municipal Corporation',
      collectorate: 'District Collectorate Office',
      'indoor-stadium': 'Sardar Vallabhbhai Patel Indoor Stadium',
      'raj-vihar-stop': 'APSRTC Raj Vihar Bus Station',
      'raj-vihar-hotel': 'Hotel Rajavihar',
      busstand: 'A.P.S.R.T.C. BUS STATION, KURNOOL',
    }).map(([id, real]) => [id, label(real)])),
  };
}
