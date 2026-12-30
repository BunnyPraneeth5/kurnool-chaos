import { onSettings, settings } from '../ui/settings';
import { showNotice } from '../ui/status';

// Music for the big moments (Bunny, 2026-12-30): four tracks Bunny made with Google Gemini.
// Free roam itself stays without music. The files are about 2.3 MB each, so a track is only
// downloaded when it plays, and it is played while it downloads (a decoded track would take
// about 60 MB of a phone's memory).

export interface Track {
  title: string;
  /** when you hear it, for the About page */
  use: string;
  /** how loud, next to the engines; the start screen has no other sounds */
  gain: number;
}

export const TRACKS = {
  'kurnool-dappu-charge': { title: 'Kurnool Dappu Charge', use: 'Start screen', gain: 0.34 },
  'red-earth-adrenaline': { title: 'Red Earth Adrenaline', use: 'Races', gain: 0.24 },
  'concrete-venom': { title: 'Concrete Venom', use: 'The fight in Sultan Mahal', gain: 0.22 },
  // Starts at the first beat: its quiet opening (25 s) is cut off.
  'ritual-of-the-high-road': { title: 'Ritual of the High Road', use: 'The SUV chase, and police chases from 3 stars', gain: 0.24 },
} satisfies Record<string, Track>;

export type TrackName = keyof typeof TRACKS;
export const TRACK_NAMES = Object.keys(TRACKS) as TrackName[];

export interface Moment {
  /** the start screen, until the game runs */
  start?: boolean;
  /** driving a race, until you finish */
  race?: boolean;
  /** Sultan Bhai's men fight you, or you chase his SUV */
  gang?: 'fight' | 'chase' | null;
  stars?: number;
}

/** From this many stars a police chase gets music: the first two are everyday trouble. */
export const MUSIC_STARS = 3;

/** The track for what is happening now; null: no music. */
export function trackFor(m: Moment): TrackName | null {
  if (m.start) return 'kurnool-dappu-charge';
  if (m.gang === 'chase') return 'ritual-of-the-high-road';
  if (m.gang === 'fight') return 'concrete-venom';
  if (m.race) return 'red-earth-adrenaline';
  return (m.stars ?? 0) >= MUSIC_STARS ? 'ritual-of-the-high-road' : null;
}

/** Music goes on this long after its moment, so losing a guard for a second does not cut it. */
export const LINGER_S = 5;
const CHANGE_S = 0.4;

/** Which track plays: a new one soon after its moment starts, silence only once it is really over. */
export class Picker {
  now: TrackName | null = null;
  private next: TrackName | null = null;
  private t = 0;

  step(want: TrackName | null, dt: number): TrackName | null {
    if (want !== this.next) {
      this.next = want;
      this.t = 0;
    }
    this.t += dt;
    if (want !== this.now && this.t >= (want ? CHANGE_S : LINGER_S)) this.now = want;
    return this.now;
  }
}

const FADE_S = 0.35; // time constant: nearly silent after three of them
const IN_S = 0.06; // a track comes in on its first beat
export const MUSIC_LEVEL = { off: 0, low: 0.5, normal: 1 };

/** Plays one track at a time, faded in and out, through the game's volume. */
export class Music {
  private readonly picker = new Picker();
  private el: HTMLAudioElement | null = null;
  private gain: GainNode | null = null;
  private talk: GainNode | null = null;
  private ducked = 1;
  private ctx: AudioContext | null = null;
  private loaded: TrackName | null = null;
  private failed: TrackName | null = null;
  private timer = 0;

  /** Called in the first tap or key press: browsers allow sound from then on. */
  connect(ctx: AudioContext, out: AudioNode): void {
    this.ctx = ctx;
    const el = (this.el = new Audio());
    el.loop = true;
    el.preload = 'none';
    el.addEventListener('error', () => this.report());
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.talk = ctx.createGain();
    ctx.createMediaElementSource(el).connect(this.gain).connect(this.talk).connect(out);
    onSettings(() => this.apply());
    document.addEventListener('visibilitychange', () => this.apply());
    this.apply();
  }

  /** What is happening, every frame (or once, for the start screen). */
  moment(m: Moment, dt: number): void {
    const before = this.picker.now;
    if (this.picker.step(trackFor(m), dt) !== before) this.apply();
  }

  /** While the radio talks the music goes down to this share, and back up after. */
  duck(k: number): void {
    if (k === this.ducked || !this.talk || !this.ctx) return;
    this.ducked = k;
    this.talk.gain.setTargetAtTime(k, this.ctx.currentTime, 0.15);
  }

  /** A tap or key press: carry on if the browser had stopped the music. */
  wake(): void {
    if (this.el?.paused) this.apply();
  }

  /** The track you should hear now: none with sound or music off, or while the page is hidden. */
  private get wanted(): TrackName | null {
    const s = settings();
    return s.sound && s.music !== 'off' && !document.hidden ? this.picker.now : null;
  }

  private apply(): void {
    const { el, gain, ctx } = this;
    if (!el || !gain || !ctx) return;
    clearTimeout(this.timer);
    const want = this.wanted;
    if (want && want === this.failed) return;
    if (want && (want === this.loaded || el.paused)) {
      if (want !== this.loaded) {
        this.loaded = want;
        el.src = `${import.meta.env.BASE_URL}music/${want}.mp3`;
      }
      // Refused before the first tap: wake() tries again. A file that does not load: 'error'.
      if (el.paused) el.play().catch(() => {});
      gain.gain.setTargetAtTime(TRACKS[want].gain * MUSIC_LEVEL[settings().music], ctx.currentTime, IN_S);
      return;
    }
    if (el.paused) return;
    // Fade out first; then stop, and start the other track if there is one.
    gain.gain.setTargetAtTime(0, ctx.currentTime, FADE_S);
    this.timer = window.setTimeout(() => {
      el.pause();
      // Paused with the page or by a setting, it goes on where it was; a new moment starts it afresh.
      if (this.picker.now !== this.loaded) this.loaded = null;
      this.apply();
    }, document.hidden ? 0 : FADE_S * 3000);
  }

  private report(): void {
    const name = this.loaded;
    if (!name) return;
    this.failed = name;
    this.loaded = null;
    showNotice('Music could not load', `music/${name}.mp3 did not download or this browser cannot play it. The game goes on without it.`, [
      {
        label: 'Retry',
        run: () => {
          this.failed = null;
          this.apply();
        },
      },
      { label: 'Close', run: () => {} },
    ]);
  }
}
