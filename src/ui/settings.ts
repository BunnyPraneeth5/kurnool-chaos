// Player settings (TASKS H.2), saved on this device. Read anywhere with settings();
// change with saveSettings(), which tells listeners.

export type Level = 'low' | 'normal' | 'high';

export interface Settings {
  /** null = pick from the device (phones low, laptops high) */
  quality: 'low' | 'high' | null;
  /** chase camera distance */
  camera: 'near' | 'normal' | 'far';
  steering: Level;
  minimap: boolean;
  sound: boolean;
  volume: 'low' | 'normal' | 'high';
  /** the tracks at big moments (src/audio/music.ts), next to the other sounds */
  music: 'off' | 'low' | 'normal';
  /** Kaburulu FM, the news in vehicles (src/audio/radio.ts) */
  radio: boolean;
  /** motion blur when driving fast (src/world/speedBlur.ts) */
  blur: boolean;
  /** short buzz on button presses, hits and crashes (task M.1) */
  vibration: boolean;
  /** how fast a swipe turns the camera (task M.3) */
  look: Level;
  /** how phones steer (task M.5) */
  steerMode: SteerMode;
  /** touch button opacity, 0.3 to 1 (task M.4) */
  ctlOpacity: number;
}

export type SteerMode = 'stick' | 'arrows' | 'tilt';

const KEY = 'kc.settings';
const DEFAULTS: Settings = { quality: null, camera: 'normal', steering: 'normal', minimap: true, sound: true, volume: 'normal', music: 'normal', radio: true, blur: true, vibration: true, look: 'normal', steerMode: 'arrows', ctlOpacity: 0.85 };
/**
 * Arrow buttons are the default since 2027-01-02. Older saves say 'stick' also for people who never chose it,
 * so a joystick counts only when it was saved after that day.
 */
const CHOSEN = 'steerChosen';

let current: Settings = load();
const listeners: ((s: Settings) => void)[] = [];

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      quality: raw.quality === 'low' || raw.quality === 'high' ? raw.quality : null,
      camera: raw.camera === 'near' || raw.camera === 'far' ? raw.camera : 'normal',
      steering: raw.steering === 'low' || raw.steering === 'high' ? raw.steering : 'normal',
      minimap: raw.minimap !== false,
      sound: raw.sound !== false,
      volume: raw.volume === 'low' || raw.volume === 'high' ? raw.volume : 'normal',
      music: raw.music === 'off' || raw.music === 'low' ? raw.music : 'normal',
      radio: raw.radio !== false,
      blur: raw.blur !== false,
      vibration: raw.vibration !== false,
      look: raw.look === 'low' || raw.look === 'high' ? raw.look : 'normal',
      steerMode: raw.steerMode === 'tilt' || (raw.steerMode === 'stick' && CHOSEN in raw) ? raw.steerMode : DEFAULTS.steerMode,
      ctlOpacity: typeof raw.ctlOpacity === 'number' && raw.ctlOpacity >= 0.3 && raw.ctlOpacity <= 1 ? raw.ctlOpacity : DEFAULTS.ctlOpacity,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function settings(): Readonly<Settings> {
  return current;
}

export function saveSettings(change: Partial<Settings>): void {
  current = { ...current, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...current, [CHOSEN]: true }));
  } catch {
    // private browsing: the setting lasts until the page closes
  }
  for (const f of listeners) f(current);
}

export function onSettings(f: (s: Settings) => void): void {
  listeners.push(f);
}

export const CAMERA_SCALE: Record<Settings['camera'], number> = { near: 0.8, normal: 1, far: 1.25 };
export const STEER_SCALE: Record<Level, number> = { low: 0.7, normal: 1, high: 1.3 };
export const LOOK_SCALE: Record<Level, number> = { low: 0.6, normal: 1, high: 1.6 };
