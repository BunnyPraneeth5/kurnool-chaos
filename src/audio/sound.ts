import { settings, onSettings } from '../ui/settings';
import { showNotice } from '../ui/status';
import { VEHICLES, type VehicleType } from '../vehicles/params';
import { AMBU_RATES, ambuLevel, ambuNote } from '../vehicles/ambulance';
import { CLIP_NAMES, CUES, DRIVE, HORNS, clipInfo, engineOf, fetchClip, type ClipName, type Cue } from './clips';
import { newDrive, stepDrive, type DriveIn } from './drive';
import { mix, nearestEngines, newRevs, pitchAt, stepRevs, type EngineSet, type Heard, type Revs } from './engine';

// Sound (task H.7) with Web Audio, playing the recordings in public/sounds/ (clips.ts): the
// engine of the vehicle you drive and of those near you, its tyres and air brakes, your horn, traffic horns from where they are, cop
// sirens, crashes and short beeps. A file that cannot load is named on screen and stays
// silent until Retry. Browsers only allow sound after a tap or key press, so it starts then.

const VOLUME = { low: 0.35, normal: 0.7, high: 1 };
const HEAR_M = 90;
const SIREN_M = 220;
const AMBU_GAIN = 0.14;
/** Your own ambulance's siren is this share of that, so it does not drown the game. */
const AMBU_OWN = 0.6;
/** A quick tap on the horn still sounds this long. */
const MIN_HORN_S = 0.15;

interface Voice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

/** One running engine: its recordings mixed together, a filter (duller off the pedal) and its loudness. */
interface EngineVoice {
  type: VehicleType;
  /** The vehicle it belongs to (your own engine only). */
  of?: object;
  set: EngineSet;
  layers: Voice[];
  road?: Voice;
  tone: BiquadFilterNode;
  gain: GainNode;
  revs: Revs;
  pan?: StereoPannerNode;
}

const DULL_HZ = 900;
const BRIGHT_HZ = 7000;
/** Other vehicles you hear at once, and from how far. */
const OTHERS = 3;
const OTHERS_M = 45;

class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Downloaded files, kept until the audio context exists to decode them. */
  private readonly files = new Map<ClipName, ArrayBuffer>();
  private readonly buffers = new Map<ClipName, AudioBuffer>();
  private readonly failed = new Map<ClipName, string>();
  private engineVoice: EngineVoice | null = null;
  private drive = newDrive();
  private tyreVoice: Voice | null = null;
  /** Which bike each one is, picked when it is first heard. */
  private readonly kinds = new WeakMap<object, number>();
  private readonly otherVoices = new Map<string | Heard, EngineVoice>();
  private hornVoice: (Voice & { type: VehicleType; since: number }) | null = null;
  private sirenVoice: Voice | null = null;
  private ambuVoice: Voice | null = null;
  private ambuLast = -1;
  /** Listener: where the camera is and which way it looks. */
  private lx = 0;
  private lz = 0;
  private lyaw = 0;

  constructor() {
    const start = (): void => this.start();
    // Phones count the finger lifting (not touching down) as the tap that allows sound.
    window.addEventListener('pointerdown', start, { passive: true });
    window.addEventListener('pointerup', start, { passive: true });
    window.addEventListener('keydown', start);
    onSettings(() => this.applyVolume());
  }

  /** Download every recording (called at boot). */
  load(): void {
    for (const name of CLIP_NAMES) void this.loadClip(name);
  }

  private async loadClip(name: ClipName): Promise<void> {
    const url = `${import.meta.env.BASE_URL}sounds/${name}.mp3`;
    try {
      let file = this.files.get(name);
      if (!file) {
        file = await fetchClip(url);
        this.files.set(name, file);
      }
      const ctx = this.ctx;
      if (!ctx) return; // decoded when sound starts
      // decodeAudioData empties what it is given, so it gets a copy.
      const buffer = await ctx.decodeAudioData(file.slice(0)).catch(() => {
        throw new Error(`${url} is damaged or this browser cannot play it.`);
      });
      this.buffers.set(name, buffer);
    } catch (e) {
      this.files.delete(name);
      this.failed.set(name, e instanceof Error ? e.message : String(e));
      this.reportFailures();
    }
  }

  private reportFailures(): void {
    const all = [...this.failed.values()];
    const more = all.length > 3 ? ` And ${all.length - 3} more.` : '';
    showNotice('Sound could not load', `${all.slice(0, 3).join(' ')}${more}`, [
      {
        label: 'Retry',
        run: () => {
          const names = [...this.failed.keys()];
          this.failed.clear();
          for (const name of names) void this.loadClip(name);
        },
      },
      { label: 'Close', run: () => {} },
    ]);
  }

  private start(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.applyVolume();
    for (const name of this.files.keys()) void this.loadClip(name);
  }

  private applyVolume(): void {
    if (!this.master || !this.ctx) return;
    const s = settings();
    this.master.gain.setTargetAtTime(s.sound ? VOLUME[s.volume] * 0.6 : 0, this.ctx.currentTime, 0.05);
  }

  /** A source for a recording, not yet started; null until it is ready. */
  private voice(name: ClipName, level: number, out: AudioNode | null = this.master): Voice | null {
    const ctx = this.ctx;
    const buffer = this.buffers.get(name);
    if (!ctx || !out || !buffer) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const loop = clipInfo(name).loop;
    if (loop) {
      src.loop = true;
      [src.loopStart, src.loopEnd] = loop;
    }
    const gain = ctx.createGain();
    gain.gain.value = level;
    src.connect(gain).connect(out);
    return { src, gain };
  }

  /** Fade a playing sound out from time `at`, then stop it. */
  private release(v: Voice, at: number, fade: number): void {
    v.gain.gain.setTargetAtTime(0, at, fade);
    v.src.stop(at + fade * 5);
  }

  setListener(x: number, z: number, yaw: number): void {
    this.lx = x;
    this.lz = z;
    this.lyaw = yaw;
  }

  /** An engine running at the lowest level of its recordings, silent until tune(). */
  private startEngine(set: EngineSet, type: VehicleType, out: AudioNode): EngineVoice | null {
    const ctx = this.ctx!;
    if (set.layers.some((l) => !this.buffers.has(l.clip))) return null; // still loading
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = DULL_HZ;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    tone.connect(gain).connect(out);
    const layers = set.layers.map((l) => {
      const v = this.voice(l.clip, 0, tone)!;
      v.src.start(ctx.currentTime, v.src.loopStart);
      return v;
    });
    return { type, set, layers, tone, gain, revs: newRevs() };
  }

  /** Pitch, mix, brightness and loudness for where the engine's revs are now. */
  private tune(e: EngineVoice, level: number, load: number): void {
    const t = this.ctx!.currentTime;
    const pitch = pitchAt(e.set, e.revs.revs);
    const m = mix(e.set, pitch);
    e.layers.forEach((v, i) => {
      v.src.playbackRate.setTargetAtTime(pitch / e.set.layers[i].pitch, t, 0.04);
      v.gain.gain.setTargetAtTime(m[i] * (e.set.layers[i].level ?? 1), t, 0.05);
    });
    e.tone.frequency.setTargetAtTime(DULL_HZ + (BRIGHT_HZ - DULL_HZ) * load, t, 0.07);
    e.gain.gain.setTargetAtTime(level, t, 0.06);
  }

  private stopEngine(e: EngineVoice): void {
    const t = this.ctx!.currentTime;
    e.gain.gain.setTargetAtTime(0, t, 0.08);
    for (const v of e.layers) v.src.stop(t + 0.4);
    if (e.road) this.release(e.road, t, 0.08);
  }

  /** A bike's own engine, at random. A friend's goes by their player id, so it stays the same. */
  private kindOf(v: object | string): number {
    if (typeof v === 'string') return [...v].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
    let k = this.kinds.get(v);
    if (k === undefined) this.kinds.set(v, (k = Math.floor(Math.random() * 1000)));
    return k;
  }

  /** You took `from` out of traffic and it is now `to`: it keeps its engine. */
  sameEngine(from: Heard, to: object): void {
    this.kinds.set(to, this.kindOf(from.id ?? from));
  }

  /** Your engine: the vehicle you drive (null on foot), speed in m/s, throttle -1..1. */
  engine(own: { type: VehicleType; speed: number } | null, throttle: number, dt: number): void {
    if (!this.ctx || !this.master) return;
    const type = own ? own.type : null, speed = own ? own.speed : 0;
    if (this.engineVoice && this.engineVoice.of !== own) {
      this.stopEngine(this.engineVoice);
      this.engineVoice = null;
    }
    const set = own && type && engineOf(type, this.kindOf(own));
    if (!type || !set) return; // on foot, pedals or bulls
    if (!this.engineVoice) {
      const made = this.startEngine(set, type, this.master);
      if (!made) return;
      this.engineVoice = { ...made, of: own };
      const road = set.road && this.voice(set.road.clip, 0);
      if (road) {
        road.src.start(this.ctx.currentTime, road.src.loopStart);
        this.engineVoice.road = road;
      }
    }
    const e = this.engineVoice;
    // Braking (the pedal against the way it rolls) is no load on the engine.
    const push = throttle * (speed < -0.5 ? -1 : 1) > 0 ? Math.abs(throttle) : 0;
    stepRevs(e.revs, set, speed / VEHICLES[type].top, push, dt);
    const load = e.revs.shifting > 0 ? 0.1 : push;
    this.tune(e, 0.13 + 0.05 * e.revs.revs + 0.09 * load, 0.25 * e.revs.revs + 0.75 * load);
    if (set.road) e.road?.gain.gain.setTargetAtTime(set.road.level * Math.min(1, Math.abs(speed) / VEHICLES[type].top), this.ctx.currentTime, 0.15);
  }

  /** Tyres and air brakes of the vehicle you drive (null on foot). */
  tyres(own: DriveIn | null, dt: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!own) this.drive = newDrive();
    else {
      const cue = stepDrive(this.drive, own, dt);
      if (cue) this.voice(DRIVE[cue].clip, DRIVE[cue].gain)?.src.start();
    }
    const t = ctx.currentTime;
    if (!own || !this.drive.sliding) {
      if (this.tyreVoice) this.release(this.tyreVoice, t, 0.06);
      this.tyreVoice = null;
      return;
    }
    if (!this.tyreVoice) {
      const v = this.voice('tyre-skid', 0);
      if (!v) return;
      v.src.start(t, v.src.loopStart);
      this.tyreVoice = v;
    }
    const k = Math.min(1, Math.abs(own.speed) / VEHICLES[own.type].top);
    this.tyreVoice.gain.gain.setTargetAtTime(0.11 + 0.23 * k, t, 0.12);
    this.tyreVoice.src.playbackRate.setTargetAtTime(0.88 + 0.22 * k, t, 0.1);
  }

  /** Engines of the nearest moving vehicles: friends, traffic and cops, from where they are. */
  others(list: readonly Heard[], dt: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const near = nearestEngines(list, this.lx, this.lz, OTHERS, OTHERS_M);
    // Friends' vehicles are new objects each frame, so they go by their player's id.
    const key = (v: Heard): string | Heard => v.id ?? v;
    for (const [k, e] of this.otherVoices) {
      if (near.some((v) => key(v) === k && v.type === e.type)) continue;
      this.stopEngine(e);
      this.otherVoices.delete(k);
    }
    for (const v of near) {
      const set = engineOf(v.type, this.kindOf(key(v)));
      const p = this.place(v.x, v.z);
      if (!set || !p) continue;
      let e = this.otherVoices.get(key(v));
      if (!e) {
        const pan = ctx.createStereoPanner();
        pan.connect(this.master);
        const made = this.startEngine(set, v.type, pan);
        if (!made) continue;
        e = { ...made, pan };
        this.otherVoices.set(key(v), e);
      }
      e.pan!.pan.setTargetAtTime(p.pan * 0.8, ctx.currentTime, 0.1);
      stepRevs(e.revs, set, (v.speed ?? 0) / VEHICLES[v.type].top, 0.5, dt);
      this.tune(e, 0.13 * p.gain, 0.35);
    }
  }

  /** Your own horn, held down. */
  horn(on: boolean, type: VehicleType | null): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const held = this.hornVoice;
    if (held && (!on || held.type !== type)) {
      this.release(held, Math.max(t, held.since + MIN_HORN_S), 0.02);
      this.hornVoice = null;
    }
    if (!on || !type || this.hornVoice) return;
    const v = this.voice(HORNS[type].clip, 0.55);
    if (!v) return;
    v.src.start(t);
    this.hornVoice = { ...v, type, since: t };
  }

  /** Stereo pan and loudness for a sound at (x, z), or null when out of earshot. */
  private place(x: number, z: number): { gain: number; pan: number } | null {
    const dx = x - this.lx, dz = z - this.lz;
    const d = Math.hypot(dx, dz);
    if (d > HEAR_M) return null;
    // Right of the view direction (sin yaw, cos yaw) is (-cos yaw, sin yaw).
    const right = (-dx * Math.cos(this.lyaw) + dz * Math.sin(this.lyaw)) / Math.max(d, 1);
    return { gain: (1 - d / HEAR_M) ** 2, pan: Math.max(-1, Math.min(1, right)) };
  }

  /** A short honk from a traffic vehicle (the auto and bike recordings are beep-beeps). */
  honkAt(x: number, z: number, type: VehicleType): void {
    const ctx = this.ctx;
    const p = this.place(x, z);
    if (!ctx || !this.master || !p) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = p.pan;
    pan.connect(this.master);
    const h = HORNS[type];
    const level = 0.5 * p.gain;
    const v = this.voice(h.clip, level, pan);
    if (!v) return;
    const t = ctx.currentTime;
    v.gain.gain.setValueAtTime(level, t + h.honk);
    v.gain.gain.linearRampToValueAtTime(0, t + h.honk + 0.05);
    v.src.start(t);
    v.src.stop(t + h.honk + 0.06);
  }

  /** Cop sirens: loudness from the nearest cop's distance (Infinity = none). */
  siren(nearestM: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const level = nearestM < SIREN_M ? (1 - nearestM / SIREN_M) ** 1.5 : 0;
    if (level === 0) {
      if (this.sirenVoice) this.release(this.sirenVoice, t, 0.1);
      this.sirenVoice = null;
      return;
    }
    if (!this.sirenVoice) {
      const v = this.voice('siren', 0);
      if (!v) return;
      v.src.start(t, v.src.loopStart);
      this.sirenVoice = v;
    }
    this.sirenVoice.gain.gain.setTargetAtTime(level * 0.16, t, 0.1);
  }

  /**
   * Ambulance sirens: its own voice, the siren recording switching between two speeds (hi-lo).
   * `nearestM` is the distance to the nearest ambulance with its siren on (Infinity = none);
   * `own` is true when it is the one you drive (quieter, and the same wherever you look).
   */
  ambulance(nearestM: number, own: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const level = own ? AMBU_OWN : ambuLevel(nearestM);
    if (level === 0) {
      if (this.ambuVoice) this.release(this.ambuVoice, t, 0.1);
      this.ambuVoice = null;
      this.ambuLast = -1;
      return;
    }
    if (!this.ambuVoice) {
      const v = this.voice('siren', 0);
      if (!v) return;
      v.src.playbackRate.value = AMBU_RATES[ambuNote(t)];
      v.src.start(t, v.src.loopStart);
      this.ambuVoice = v;
      this.ambuLast = ambuNote(t);
    }
    const note = ambuNote(t);
    if (note !== this.ambuLast) {
      this.ambuLast = note;
      this.ambuVoice.src.playbackRate.setValueAtTime(AMBU_RATES[note], t);
    }
    this.ambuVoice.gain.gain.setTargetAtTime(level * AMBU_GAIN, t, 0.1);
  }

  /** A crash, louder the harder the hit. */
  thud(strength: number): void {
    this.voice('crash', Math.min(0.5, 0.25 * strength + 0.1))?.src.start();
  }

  /**
   * A splash where a balloon or tomato lands (P.1): the crash recording, short, high and
   * soft, panned to where it landed.
   */
  splash(x: number, z: number): void {
    const ctx = this.ctx;
    const p = this.place(x, z);
    if (!ctx || !this.master || !p) return;
    const pan = ctx.createStereoPanner();
    pan.pan.value = p.pan;
    pan.connect(this.master);
    const level = 0.35 * Math.max(0.25, p.gain);
    const v = this.voice('crash', level, pan);
    if (!v) return;
    const t = ctx.currentTime;
    v.src.playbackRate.value = 1.9;
    v.gain.gain.setValueAtTime(level, t + 0.18);
    v.gain.gain.linearRampToValueAtTime(0, t + 0.3);
    v.src.start(t);
    v.src.stop(t + 0.32);
  }

  /** A short beep (getting in or out, a star, boost, busted). */
  cue(which: Cue): void {
    const c = CUES[which];
    const v = this.voice(c.clip, c.gain);
    if (!v) return;
    v.src.playbackRate.value = c.rate;
    v.src.start();
  }
}

export const sound = new Sound();
