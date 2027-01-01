import type { VehicleType } from '../vehicles/params';
import type { DriveCue } from './drive';
import type { EngineSet } from './engine';

// The recordings in public/sounds/: where each came from (Freesound, CC0 or CC BY, listed on
// the About page), which part repeats, and which vehicle or event plays it. They were cut to
// mono MP3 from Freesound's high-quality previews. Bunny heard and chose the engines, tyres and
// air brakes on docs/design/sounds-trial.html, the horns and sirens on docs/design/horns-trial.html.

export interface Clip {
  /** what you hear it for, for the About page */
  use: string;
  /** seconds: the part that repeats (engines, the siren, a held horn) */
  loop?: [number, number];
  /** `by`: the CC BY version, whose author must be named; without it the recording is CC0 */
  source: { title: string; author: string; id: number; by?: '3.0' | '4.0' };
}

export const CLIPS = {
  'engine-auto': { use: 'Auto engine', loop: [0.1, 2.75391], source: { title: 'Thailand tuk tuk motorcycle taxi on board engine driving', author: 'kyles', id: 177754 } },
  'engine-bike': { use: 'Bike engine', loop: [0.1, 2.51881], source: { title: 'bull1 (1970 Royal Enfield Bullet)', author: 'ashimda', id: 159326 } },
  'engine-bike-350': { use: 'Bike engine', loop: [0.1, 1.1205], source: { title: '350cc  bike firing', author: 'rsn267', id: 274962 } },
  'engine-bike-350-high': { use: 'Bike engine', loop: [0.1, 0.93388], source: { title: '350cc  bike firing', author: 'rsn267', id: 274962 } },
  'engine-bike-650': { use: 'Bike engine', loop: [0.1, 2.95125], source: { title: 'Vehicles, Motorcycle, Royal Enfield - Continental GT 650_take 1', author: 'sementesonora', id: 825378 } },
  'engine-bike-250': { use: 'Bike engine', loop: [0.1, 1.1435], source: { title: 'motorbike crm 250 cc onboard ride pullaway', author: 'martian', id: 148868 } },
  'engine-bike-250-high': { use: 'Bike engine', loop: [0.1, 0.72425], source: { title: 'motorbike crm 250 cc onboard ride pullaway', author: 'martian', id: 148868 } },
  'engine-car-idle': { use: 'Car engine', loop: [0.1, 1.5175], source: { title: 'ENGINE', author: 'MarlonHJ', id: 242740 } },
  'engine-car-mid': { use: 'Car engine', loop: [0.1, 3.86313], source: { title: 'Car acceleration inside', author: 'billgrip', id: 490849 } },
  'engine-car-high': { use: 'Car engine', loop: [0.1, 1.92275], source: { title: 'Car acceleration inside', author: 'billgrip', id: 490849 } },
  'engine-sports-idle': { use: 'Sports car engine', loop: [0.1, 2.93], source: { title: 'WRX - Exhaust sounds', author: 'ulose2piranha', id: 273334 } },
  'engine-sports-mid': { use: 'Sports car engine', loop: [0.1, 0.731], source: { title: 'WRX - Exhaust sounds', author: 'ulose2piranha', id: 273334 } },
  'engine-sports-high': { use: 'Sports car engine', loop: [0.1, 1.47663], source: { title: 'WRX - Exhaust sounds', author: 'ulose2piranha', id: 273334 } },
  'engine-suv-idle': { use: 'SUV and ambulance engine', loop: [0.1, 1.527], source: { title: '4WD Engine & Rev', author: 'Alex_hears_things', id: 379914 } },
  'engine-suv-high': { use: 'SUV and ambulance engine', loop: [0.1, 2.18063], source: { title: '4WD Engine & Rev', author: 'Alex_hears_things', id: 379914 } },
  'engine-bus-idle': { use: 'Bus engine', loop: [0.1, 3.5495], source: { title: 'bus coach ext pull up brake air release idle', author: 'kyles', id: 454420 } },
  'engine-bus-pull': { use: 'Bus engine', loop: [0.1, 2.57563], source: { title: 'bus', author: 'Pixanaut', id: 238965 } },
  'road-bus': { use: 'Bus on the road', loop: [0.1, 4.46425], source: { title: 'Bus driving', author: 'Ryding', id: 110129 } },
  'engine-lorry-idle': { use: 'Lorry engine', loop: [0.1, 3.6315], source: { title: 'trucksequence', author: 'beroland1', id: 167428 } },
  'engine-lorry-pull': { use: 'Lorry engine', loop: [0.1, 3.13325], source: { title: 'truck big diesel engine work up a hill sustained rev and pass by2', author: 'kyles', id: 637914 } },
  'tyre-skid': { use: 'Tyres', loop: [0.1, 2.793], source: { title: 'Chrysler LHS tire squeal 04 (04-25-2009)', author: 'audible-edge', id: 71739 } },
  'tyre-squeal': { use: 'Tyres', source: { title: 'Chrysler LHS tire squeal 02 (04-25-2009)', author: 'audible-edge', id: 71737 } },
  'tyre-squeal-2': { use: 'Tyres', source: { title: 'Chrysler LHS tire squeal 02 (04-25-2009)', author: 'audible-edge', id: 71737 } },
  'tyre-chirp': { use: 'Tyres', source: { title: 'Tires Squeaking', author: 'RutgerMuller', id: 104026 } },
  'air-bus': { use: 'Air brakes', source: { title: 'bus coach ext pull up brake air release idle', author: 'kyles', id: 454420 } },
  'air-lorry': { use: 'Air brakes', source: { title: 'trucksequence', author: 'beroland1', id: 167428 } },
  'horn-car': { use: 'Car horn', loop: [0.19187, 0.31675], source: { title: 'Car Horn Skoda Fabia', author: 'innov8_Music', id: 871628 } },
  'horn-auto': { use: 'Auto horn', loop: [0.37581, 0.50662], source: { title: 'auto horn honk real nice clean slight street echo India', author: 'kyles', id: 451321 } },
  'horn-bike': { use: 'Bike horn', loop: [0.52, 1.04], source: { title: 'BEEP BEEP', author: 'Anzbot', id: 563346 } },
  'horn-bike-2': { use: 'Bike horn', loop: [0.17, 0.59184], source: { title: 'Motorcycle-horn', author: 'Xampi8', id: 153049, by: '3.0' } },
  'horn-bus': { use: 'Bus horn', loop: [0.81, 1.74066], source: { title: 'Bus horn long', author: 'arundasstp', id: 403981, by: '4.0' } },
  'horn-bus-tap': { use: 'Bus horn', source: { title: 'Bus horn short', author: 'arundasstp', id: 403980, by: '4.0' } },
  'horn-lorry': { use: 'Lorry horn', loop: [1.31447, 2.01894], source: { title: 'Loud truck horn in front of a tent jail prison', author: 'felix.blume', id: 667749 } },
  'bell-bicycle': { use: 'Bicycle bell', source: { title: 'bicycle-bell_16', author: 'newagesoup', id: 383629 } },
  'bell-bicycle-2': { use: 'Bicycle bell', source: { title: 'Loose Classic Bike Bell, Double Ding 1', author: 'manofham', id: 701038 } },
  'bell-cart': { use: 'Bullock cart bell', source: { title: 'cow bell', author: 'joachim_27', id: 561409 } },
  'bell-cart-2': { use: 'Bullock cart bell', source: { title: 'cowbell', author: 'WillTaylor', id: 673973 } },
  'siren-fast': { use: 'Police siren', loop: [0.75, 2.88769], source: { title: 'police siren', author: 'vlammenos', id: 52906 } },
  'siren-ambulance': { use: 'Ambulance siren', loop: [0.31, 1.30891], source: { title: 'hilo', author: 'guitarguy1985', id: 58018 } },
  'siren-ambulance-2': { use: 'Ambulance siren', loop: [1.05, 3.00675], source: { title: 'Ambulance siren', author: 'sofialomba', id: 469412 } },
  siren: { use: 'Police siren', loop: [0.1, 5.23506], source: { title: 'SS2000_wail_seamless', author: 'ThePeasantJoe', id: 800708 } },
  crash: { use: 'Crash', source: { title: 'Car Crash', author: 'squareal', id: 237375 } },
  'beep-get-in': { use: 'Getting in and out', source: { title: 'DSLR Beep', author: 'qubodup', id: 740670 } },
  'beep-star': { use: 'Police star and boost', source: { title: 'Walkie Talkie Beep', author: 'SoundBiterSFX', id: 732209 } },
  'beep-busted': { use: 'Busted', source: { title: 'negative_beeps', author: 'themusicalnomad', id: 253886 } },
} satisfies Record<string, Clip>;

export type ClipName = keyof typeof CLIPS;
export const CLIP_NAMES = Object.keys(CLIPS) as ClipName[];

export function clipInfo(name: ClipName): Clip {
  return CLIPS[name] as Clip;
}

export function sourceUrl(clip: Clip): string {
  return `https://freesound.org/s/${clip.source.id}/`;
}

const BIKE_GEARS = { gears: [0.24, 0.46, 0.72, 1], shift: 0.16 };

/** Bunny (2026-12-29): every bike has one of these engines, at random (engineOf). */
export const BIKES: readonly EngineSet[] = [
  // 1970 Bullet
  { layers: [{ clip: 'engine-bike', pitch: 1 }], idle: 1, top: 2.6, ...BIKE_GEARS },
  // Royal Enfield 350
  { layers: [{ clip: 'engine-bike-350', pitch: 1, level: 1.4 }, { clip: 'engine-bike-350-high', pitch: 1.6, level: 1.4 }], idle: 1, top: 2.7, ...BIKE_GEARS },
  // Continental GT 650
  { layers: [{ clip: 'engine-bike-650', pitch: 1, level: 1.25 }], idle: 1, top: 2.4, ...BIKE_GEARS },
  // CRM 250, recorded while riding, so it is slowed down to stand still.
  { layers: [{ clip: 'engine-bike-250', pitch: 1, level: 1.3 }, { clip: 'engine-bike-250-high', pitch: 1.53, level: 1.75 }], idle: 0.72, top: 2, ...BIKE_GEARS },
];

/** Each vehicle's engine: its recordings, its revs and its gears (engine.ts). Null: pedals or bulls. */
export const ENGINES: Record<VehicleType, EngineSet | null> = {
  car: {
    layers: [{ clip: 'engine-car-idle', pitch: 1, level: 1.2 }, { clip: 'engine-car-mid', pitch: 2.2, level: 1.7 }, { clip: 'engine-car-high', pitch: 2.9, level: 1.7 }],
    idle: 1, top: 3.1, gears: [0.24, 0.45, 0.7, 1], shift: 0.22,
  },
  // Recorded while driving, so it is slowed down to stand still.
  auto: { layers: [{ clip: 'engine-auto', pitch: 1 }], idle: 0.7, top: 1.55, gears: [0.32, 0.62, 1], shift: 0.25 },
  bike: BIKES[0],
  bus: {
    layers: [{ clip: 'engine-bus-idle', pitch: 1, level: 1.25 }, { clip: 'engine-bus-pull', pitch: 2.35, level: 1.25 }],
    idle: 0.95, top: 2.6, gears: [0.2, 0.4, 0.68, 1], shift: 0.5, road: { clip: 'road-bus', level: 0.11 },
  },
  lorry: { layers: [{ clip: 'engine-lorry-idle', pitch: 1, level: 1.5 }, { clip: 'engine-lorry-pull', pitch: 2.42, level: 1.5 }], idle: 0.95, top: 2.5, gears: [0.18, 0.36, 0.62, 1], shift: 0.55 },
  suv: { layers: [{ clip: 'engine-suv-idle', pitch: 1, level: 1.6 }, { clip: 'engine-suv-high', pitch: 1.81, level: 1.6 }], idle: 1, top: 2.3, gears: [0.26, 0.5, 0.75, 1], shift: 0.28 },
  bicycle: null,
  bullockCart: null,
  sports: {
    layers: [{ clip: 'engine-sports-idle', pitch: 1, level: 1.5 }, { clip: 'engine-sports-mid', pitch: 1.56, level: 1.5 }, { clip: 'engine-sports-high', pitch: 2.3, level: 1.5 }],
    idle: 1, top: 2.8, gears: [0.22, 0.4, 0.6, 0.8, 1], shift: 0.12,
  },
  // The SUV's diesel in a heavier van.
  ambulance: { layers: [{ clip: 'engine-suv-idle', pitch: 1, level: 1.7 }, { clip: 'engine-suv-high', pitch: 1.81, level: 1.7 }], idle: 0.88, top: 2, gears: [0.25, 0.5, 0.75, 1], shift: 0.35 },
};

/** The engine of one vehicle; `kind` (any whole number from 0) picks which bike it is. */
export function engineOf(type: VehicleType, kind: number): EngineSet | null {
  return type === 'bike' ? BIKES[kind % BIKES.length] : ENGINES[type];
}

/** Tyres and air brakes: the recording and how loud (drive.ts says when). */
export const DRIVE: Record<DriveCue, { clip: ClipName; gain: number }> = {
  biteA: { clip: 'tyre-squeal', gain: 0.1 },
  biteB: { clip: 'tyre-squeal-2', gain: 0.1 },
  start: { clip: 'tyre-chirp', gain: 0.06 },
  brake: { clip: 'tyre-chirp', gain: 0.05 },
  airBus: { clip: 'air-bus', gain: 0.1 },
  airLorry: { clip: 'air-lorry', gain: 0.21 },
};

export interface Horn {
  /** Repeats while the button is held; a bell (`again`) rings once and rings out by itself. */
  clip: ClipName;
  /** Seconds a traffic vehicle's honk lasts (not used by a bell or a horn with a `tap`). */
  honk: number;
  /** A short horn of its own for a quick tap and for traffic; held longer, `clip` takes over. */
  tap?: ClipName;
  /** A bell: seconds until it rings again while the button is held. */
  again?: number;
}

/** Horns per vehicle. Where there are two, each vehicle has one of them at random (hornOf). */
export const HORNS: Record<VehicleType, readonly Horn[]> = {
  car: [{ clip: 'horn-car', honk: 0.4 }],
  auto: [{ clip: 'horn-auto', honk: 0.45 }],
  bike: [{ clip: 'horn-bike', honk: 0.42 }, { clip: 'horn-bike-2', honk: 0.42 }],
  bus: [{ clip: 'horn-bus', honk: 0.55, tap: 'horn-bus-tap' }],
  lorry: [{ clip: 'horn-lorry', honk: 0.65 }],
  suv: [{ clip: 'horn-car', honk: 0.5 }],
  bicycle: [{ clip: 'bell-bicycle', honk: 1, again: 0.6 }, { clip: 'bell-bicycle-2', honk: 1, again: 0.85 }],
  bullockCart: [{ clip: 'bell-cart', honk: 1, again: 1 }, { clip: 'bell-cart-2', honk: 1, again: 0.8 }],
  // A short chirp. The ambulance's Horn button is its siren: only traffic honks use this.
  sports: [{ clip: 'horn-car', honk: 0.3 }],
  ambulance: [{ clip: 'horn-car', honk: 0.5 }],
};

/** `kind` as in engineOf, counted apart from it: a bike's horn does not follow from its engine. */
const second = <T>(list: readonly T[], kind: number): T => list[Math.floor(kind / BIKES.length) % list.length];

export function hornOf(type: VehicleType, kind: number): Horn {
  return second(HORNS[type], kind);
}

export const AMBU_SIRENS = ['siren-ambulance', 'siren-ambulance-2'] as const satisfies readonly ClipName[];

/** Each ambulance has one of the two sirens. */
export function ambuSirenOf(kind: number): ClipName {
  return second(AMBU_SIRENS, kind);
}

/** Police: the fast siren starts to take over from the slow one here (m)... */
export const FAST_FROM_M = 80;
/** ...and is the only one from here on. */
export const FAST_ONLY_M = 50;

/** How much of each police siren you hear `m` metres from the nearest cop: together always as loud. */
export function policeMix(m: number): { slow: number; fast: number } {
  const k = Math.max(0, Math.min(1, (FAST_FROM_M - m) / (FAST_FROM_M - FAST_ONLY_M)));
  return { slow: Math.cos((k * Math.PI) / 2), fast: Math.sin((k * Math.PI) / 2) };
}

export type Cue = 'hit' | 'getIn' | 'getOut' | 'star' | 'boost' | 'busted';

/** Short beeps: some events share a recording at another speed. */
export const CUES: Record<Cue, { clip: ClipName; rate: number; gain: number }> = {
  hit: { clip: 'beep-star', rate: 2.2, gain: 0.16 },
  getIn: { clip: 'beep-get-in', rate: 1, gain: 0.3 },
  getOut: { clip: 'beep-get-in', rate: 0.75, gain: 0.3 },
  star: { clip: 'beep-star', rate: 1, gain: 0.25 },
  boost: { clip: 'beep-star', rate: 1.35, gain: 0.25 },
  busted: { clip: 'beep-busted', rate: 1, gain: 0.3 },
};

/** Download one sound file. Throws an Error that names the file and what went wrong. */
export async function fetchClip(url: string, get: typeof fetch = fetch): Promise<ArrayBuffer> {
  let res: Response;
  try {
    res = await get(url, { signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new Error(`${url} did not download (network problem).`);
  }
  if (!res.ok) throw new Error(`${url} did not download (HTTP ${res.status}).`);
  // A dev server answers a missing file with the game's HTML page.
  if (res.headers.get('content-type')?.includes('text/html')) throw new Error(`${url} is missing.`);
  try {
    return await res.arrayBuffer();
  } catch {
    throw new Error(`${url} stopped downloading part way.`);
  }
}
