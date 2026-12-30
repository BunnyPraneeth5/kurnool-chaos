import type { EventKind } from '../events/events';

// What Kaburulu FM says, and when (A.13, Bunny 2026-12-30: news, not songs). Real news comes
// first: the city event that is running and what you just did. Jokes fill the quiet times.
// No sound in here: radio.ts plays the clips.

interface Line {
  text: string;
  /** how long the clip is, in seconds */
  s: number;
}

/** Every line, the most important news first. The clips are public/radio/<id>.mp3. */
export const LINES = {
  station: { text: 'Idi Kaburulu FM! Nijam konchem, masala ekkuva.', s: 3.6 },
  // What you did
  'boss-beaten': { text: 'Breaking news! Sultan Bhai dorikipoyadu. Old City lo ee roju tea free!', s: 4.7 },
  'boss-away': { text: 'Sultan Bhai thappinchukunnadu. Police kuda vethukutaru anta, lunch ayyaka.', s: 4.7 },
  'race-won': { text: 'Race ayipoyindi, Kurnool ki kotha champion vachesaru! Traffic police matram claps kottaledu.', s: 5.5 },
  caught: { text: 'Speed ga vellina driver okaru police ki dorikaru. Ippudu kadalakunda station lo unnaru.', s: 5.4 },
  escaped: { text: 'Police inka vethukutunnaru. Aa driver matram ekkado tea taagutunnaru.', s: 4.7 },
  hospital: { text: 'Doctor rest teesukomannaru. Patient bandi taalam adigaru.', s: 4.1 },
  // City events
  cows: { text: 'Bellary Road meeda aavulu vachayi. Horn kottina kadalavu, vaatiki chala time undi.', s: 5 },
  convoy: { text: 'Tella SUV gang city loki vachindi. Moodu bandlu, okka indicator kuda ledu!', s: 6 },
  rice: { text: 'Sona Masuri biyyam lorry bayaluderindi. Daani venaka sagam Kurnool kuda bayaluderindi!', s: 6 },
  drop: { text: 'Evaro road meeda pedda box padesaru. Adi courier kaadu, jagratha!', s: 4.8 },
  race: { text: 'Station ki race start ayyindi. Train kosam kaadu, Kasula kosam!', s: 3.9 },
  festival: { text: 'Aakasham choodandi, pandaga modalayyindi! Driver garu, meeru maatram road choodandi.', s: 5.5 },
  // How you drive
  blast: { text: 'Road meeda oka bandi pelipoyindi. Insurance vaallu phone switch off chesukunnaru.', s: 4.5 },
  crashes: { text: 'Evaro driver kanipinchina prathi godani guddestunnaru. Godalu complaint icchayi.', s: 4.8 },
  drift: { text: 'Evaro tyres tho road meeda muggulu vestunnaru. Idi muggula poti kaadu andi!', s: 4.9 },
  'red-light': { text: 'Red light ante aagamani, inka speed ga vellamani kaadu. Evarno annatledu, andarni antunnam!', s: 5.9 },
  calm: { text: 'Nammaleni vartha! Ee roju okaru evarini guddakunda bandi naduputunnaru.', s: 4.8 },
  // Time of day
  morning: { text: 'Subhodayam Kurnool! Mundu tiffin, tarvata traffic.', s: 3.6 },
  night: { text: 'Raatri ayyindi, headlights vesukondi. Horn matram vaddu, Kurnool nidrapothondi.', s: 5.3 },
  // Just for fun
  weather: { text: 'Ee roju kuda enda. Repu kuda enda. Umbrella teesukondi, vaana kosam kaadu!', s: 5.1 },
  auto: { text: 'Auto lo mugguru koorchovali. Ee roju oka auto lo padakondu mandi ekkaru, driver bayata unnaru.', s: 6.3 },
  rajvihar: { text: 'Rajvihar daggara traffic aagipoyindi. Andaru horn kodutunnaru, enduko evariki teliyadu.', s: 5.6 },
  bus: { text: 'Bus Stand ki oka bus time ki vachindi. Evaru nammaledu, andaru miss ayyaru.', s: 4.9 },
  pothole: { text: 'Road meeda gunta undi ani complaint vachindi. Gunta chuttu road undi kada ani reply ichharu.', s: 5.4 },
} satisfies Record<string, Line>;

export type LineId = keyof typeof LINES;
export const LINE_IDS = Object.keys(LINES) as LineId[];

const FUN: readonly LineId[] = ['weather', 'auto', 'rajvihar', 'bus', 'pothole'];
/** The city events with a line (Most Wanted has none: that player hears nothing in a chase). */
const EVENTS: readonly LineId[] = ['cows', 'convoy', 'rice', 'drop', 'race', 'festival'];
/** Newer news that makes older news wrong. */
const UNDOES: Partial<Record<LineId, LineId>> = { caught: 'escaped', escaped: 'caught', crashes: 'calm', 'red-light': 'calm', 'boss-beaten': 'boss-away', 'boss-away': 'boss-beaten' };

export const TIMES = {
  /** sitting in the vehicle this long before the radio talks */
  settle: 4,
  /** quiet this long after a fight, race or chase: its music must be gone (it lingers 5 s) */
  hush: 7,
  /** an event's own banner is on screen for 8 s first */
  banner: 9,
  /** an event is news this long after it starts */
  eventNews: 75,
  /** what you did is news this long */
  fresh: 150,
  /** between two pieces of real news */
  gap: 40,
  /** the same line again, at the earliest */
  repeat: 480,
  /** jokes: this long after the last line, plus up to `more` */
  joke: 110,
  more: 60,
  /** driving without a crash for this long is news */
  calm: 180,
  /** this many crashes inside `crashIn` seconds are news */
  crashes: 5,
  crashIn: 90,
  /** seconds of drifting, without two minutes' pause, that are news */
  drift: 6,
  driftIn: 120,
} as const;
/** The joke about Rajvihar's traffic only plays this far from it. */
const RAJVIHAR_M = 700;

export interface City {
  /** you sit in a vehicle with a radio */
  inside: boolean;
  /** a boss fight or a knock-out: the radio is silent */
  busy: boolean;
  /** the police are after you: the radio talks on, but this is no calm driving */
  chased: boolean;
  /** how fast you drive, m/s (0 as a rider) */
  speed: number;
  /** the city event running now, and its number */
  event: { kind: EventKind; n: number } | null;
  /** time of day, 0..1 (daytime.ts) */
  phase: number;
  /** metres to Rajvihar */
  rajviharM: number;
}

/** Picks what to say next. Time is the game's own, so nothing is missed or rushed while it stands still. */
export class Newsroom {
  private t = 0;
  private insideT = 0;
  private hushT = 0;
  /** when the last line ended, and the pause after it */
  private ended = -Infinity;
  private gap = 0;
  private jokeAt = 25;
  private opening = false;
  private readonly said = new Map<LineId, number>();
  private readonly noted = new Map<LineId, number>();
  private event = -1;
  private eventAt = 0;
  private calmT = 0;
  private crashAt: number[] = [];
  private driftS = 0;
  private driftAt = -Infinity;

  constructor(private readonly random: () => number = Math.random) {}

  /** Something you did that is worth telling. */
  note(id: LineId): void {
    this.noted.set(id, this.t);
    const old = UNDOES[id];
    if (old) this.noted.delete(old);
  }

  crash(): void {
    this.calmT = 0;
    this.noted.delete('calm');
    const last = this.crashAt[this.crashAt.length - 1];
    if (last !== undefined && this.t - last < 1) return; // scraping along a wall is one crash
    this.crashAt = [...this.crashAt.filter((at) => this.t - at < TIMES.crashIn), this.t];
    if (this.crashAt.length < TIMES.crashes) return;
    this.crashAt = [];
    this.note('crashes');
  }

  redLight(): void {
    this.calmT = 0;
    this.note('red-light');
  }

  drift(seconds: number): void {
    this.driftS = (this.t - this.driftAt < TIMES.driftIn ? this.driftS : 0) + seconds;
    this.driftAt = this.t;
    if (this.driftS < TIMES.drift) return;
    this.driftS = 0;
    this.note('drift');
  }

  /** Every step: the line to say now, or null. */
  step(c: City, dt: number): LineId | null {
    this.t += dt;
    this.hushT = c.busy ? 0 : this.hushT + dt;
    if (c.event && c.event.n !== this.event) {
      this.event = c.event.n;
      this.eventAt = this.t;
    }
    if (c.chased) this.calmT = 0;
    else if (c.inside && !c.busy && Math.abs(c.speed) > 5 && (this.calmT += dt) >= TIMES.calm) {
      this.calmT = 0;
      this.note('calm');
    }
    if (!c.inside) {
      this.insideT = 0;
      return null;
    }
    // Getting in: the station says its name the first time, and now and then after that.
    if (this.insideT === 0) this.opening = !this.said.has('station') || this.random() < 0.35;
    this.insideT += dt;
    if (this.insideT < TIMES.settle || this.hushT < TIMES.hush || this.t < this.ended + this.gap) return null;
    const id = this.pick(c);
    if (!id) return null;
    this.said.set(id, this.t);
    this.noted.delete(id);
    this.ended = this.t + LINES[id].s;
    this.gap = id === 'station' ? 1.5 : TIMES.gap;
    this.jokeAt = this.ended + (id === 'station' ? 25 : TIMES.joke + this.random() * TIMES.more);
    return id;
  }

  private again(id: LineId): boolean {
    return this.t - (this.said.get(id) ?? -Infinity) >= TIMES.repeat;
  }

  private isNews(id: LineId, c: City): boolean {
    if (EVENTS.includes(id)) {
      const age = this.t - this.eventAt;
      return c.event?.kind === id && age >= TIMES.banner && age < TIMES.eventNews;
    }
    const at = this.noted.get(id);
    return at !== undefined && this.t - at < TIMES.fresh;
  }

  private pick(c: City): LineId | null {
    if (this.opening) {
      this.opening = false;
      if (this.again('station')) return 'station';
    }
    const news = LINE_IDS.find((id) => this.isNews(id, c) && this.again(id));
    if (news) return news;
    if (this.t < this.jokeAt) return null;
    if (c.phase < 0.15 && this.again('morning')) return 'morning';
    if (c.phase > 0.66 && c.phase < 0.88 && this.again('night')) return 'night';
    const jokes = FUN.filter((id) => this.again(id) && (id !== 'rajvihar' || c.rajviharM > RAJVIHAR_M));
    return jokes.length ? jokes[Math.floor(this.random() * jokes.length)] : null;
  }
}
