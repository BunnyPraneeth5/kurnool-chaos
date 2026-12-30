import { onSettings, settings } from '../ui/settings';
import { showNotice } from '../ui/status';
import { showRadioWords } from '../ui/radioWords';
import { fetchClip } from './clips';
import { LINES, Newsroom, type City, type LineId } from './radioNews';

// Kaburulu FM, the radio in vehicles (A.13): short news lines, each a recorded clip with its words
// on screen. A clip is about 40 KB, downloaded when it is first said and kept packed; unpacked only
// while it plays. With the game's sound off the words still show.

const VOICE = 0.62;
const STATIC = 0.05;
/** Other engines and yours go down to this share while the radio talks. */
const UNDER = 0.55;
/** The words stay this long after the voice. */
const WORDS_S = 1.3;

export class Radio {
  readonly news = new Newsroom();
  private ctx: AudioContext | null = null;
  private out: AudioNode | null = null;
  private hiss: AudioBuffer | null = null;
  private readonly files = new Map<LineId, ArrayBuffer>();
  /** A clip did not load: only words until Retry. */
  private broken = false;
  private line: LineId | null = null;
  private left = 0;
  private playing: { gain: GainNode; srcs: AudioBufferSourceNode[] } | null = null;

  constructor() {
    onSettings((s) => {
      if (!s.radio) this.stop();
    });
  }

  /** Called in the first tap or key press: browsers allow sound from then on. */
  connect(ctx: AudioContext, out: AudioNode): void {
    this.ctx = ctx;
    // Through a small loudspeaker: no deep bass, no bright top.
    const low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 260;
    high.type = 'lowpass';
    high.frequency.value = 4600;
    low.connect(high).connect(out);
    this.out = low;
    this.hiss = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  }

  /** How loud engines may be now. */
  get under(): number {
    return this.playing ? UNDER : 1;
  }

  /** Every step of the game. */
  update(c: City, dt: number): void {
    // You got out, or trouble started: silent at once.
    if (this.line && (!c.inside || c.busy)) this.stop();
    if (this.line && this.left > 0 && (this.left -= dt) <= 0) this.stop();
    if (!settings().radio) c = { ...c, inside: false };
    const id = this.news.step(c, dt);
    if (id) void this.say(id);
  }

  private async say(id: LineId): Promise<void> {
    this.stop();
    this.line = id;
    let clip: AudioBuffer | null = null;
    if (this.ctx && settings().sound && !this.broken) {
      try {
        clip = await this.clip(id, this.ctx);
      } catch (e) {
        this.report(e instanceof Error ? e.message : String(e));
      }
      if (this.line !== id) return; // you got out while it was downloading
    }
    if (clip) this.play(clip);
    showRadioWords(LINES[id].text);
    this.left = LINES[id].s + WORDS_S;
  }

  private async clip(id: LineId, ctx: AudioContext): Promise<AudioBuffer> {
    const url = `${import.meta.env.BASE_URL}radio/${id}.mp3`;
    let file = this.files.get(id);
    if (!file) this.files.set(id, (file = await fetchClip(url)));
    // decodeAudioData empties what it is given, so it gets a copy.
    return ctx.decodeAudioData(file.slice(0)).catch(() => {
      this.files.delete(id);
      throw new Error(`${url} is damaged or this browser cannot play it.`);
    });
  }

  /** A short hiss, as when a radio finds its station, then the voice. */
  private play(clip: AudioBuffer): void {
    const ctx = this.ctx!, t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.connect(this.out!);
    const hiss = ctx.createBufferSource(), soft = ctx.createGain(), voice = ctx.createBufferSource(), loud = ctx.createGain();
    hiss.buffer = this.hiss;
    soft.gain.value = STATIC;
    voice.buffer = clip;
    loud.gain.value = VOICE;
    hiss.connect(soft).connect(gain);
    voice.connect(loud).connect(gain);
    hiss.start(t);
    voice.start(t + 0.2);
    const now = { gain, srcs: [hiss, voice] };
    this.playing = now;
    voice.onended = () => {
      if (this.playing === now) this.playing = null;
      gain.disconnect();
    };
  }

  private stop(): void {
    if (this.line) showRadioWords(null);
    this.line = null;
    this.left = 0;
    if (!this.playing || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.playing.gain.gain.setTargetAtTime(0, t, 0.05);
    for (const s of this.playing.srcs) s.stop(t + 0.3);
    this.playing = null;
  }

  private report(why: string): void {
    this.broken = true;
    showNotice('Radio could not load', `${why} You still see the news as words.`, [
      { label: 'Retry', run: () => (this.broken = false) },
      { label: 'Close', run: () => {} },
    ]);
  }
}
