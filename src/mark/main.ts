import { loadMap } from '../map/loadMap';
import type { MapData, Pt, Road } from '../map/types';
import {
  DIVIDERS, PLACE_KINDS, ROAD_TYPES, WIDTHS, countMarks, noMarks, parseMarks, typeNow, wholeStreet,
  type Divider, type LineMark, type Marks, type PlaceKind, type PlaceMark, type RoadMark, type RoadType,
} from './marks';

// The map marking page (Bunny, 2026-12-29): a flat map of the game's own Kurnool. Tap a road and say
// what it really is, draw a missing road, or pin a place that is wrong. Marks stay on this device
// until they are sent as a file.

const STORE = 'kc-marks';
const FILE = 'kurnool-marks.json';
const TILE = 400; // m, buildings are drawn in squares of this size
const PAPER = '#f3ead6';
const INK = '#121212';

type Tool = 'road' | 'line' | 'place';
type Open = { k: 'none' } | { k: 'roads'; ids: number[] } | { k: 'line'; i: number } | { k: 'place'; i: number } | { k: 'draw' } | { k: 'send' };

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}
function btn(text: string, cls: string, run: () => void): HTMLButtonElement {
  const b = h('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', run);
  return b;
}
function need<T extends HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing from mark.html`);
  return e as T;
}

const loading = need('loading');

async function start(): Promise<void> {
  const [map, namesRes] = await Promise.all([
    loadMap('/map/kurnool.json', (b) => (loading.textContent = `Loading the map… ${(b / 1e6).toFixed(1)} MB`)),
    fetch('/map/road-names.json'),
  ]);
  if (!namesRes.ok) throw new Error(`The road names are missing (HTTP ${namesRes.status}).`);
  const names = (await namesRes.json()) as Record<string, string>;
  loading.remove();
  new Marker(map, names);
}

class Marker {
  private readonly canvas = need<HTMLCanvasElement>('map');
  private readonly g: CanvasRenderingContext2D;
  private readonly count = h('span', 'count');
  private readonly warn = h('p', 'warn');
  private readonly sheet = h('section', 'sheet');
  private readonly undoBtn = btn('Undo', '', () => this.undo());
  private readonly toolBtns = new Map<Tool, HTMLButtonElement>();
  private readonly byId = new Map<number, Road[]>();
  private readonly paths = new Map<RoadType, Path2D>();
  private readonly outline = new Path2D();
  private readonly water = new Path2D();
  private readonly parks = new Path2D();
  private readonly tiles = new Map<string, Path2D>();
  private readonly labels: { text: string; x: number; z: number; big: boolean }[] = [];
  private marks: Marks = noMarks();
  private readonly past: string[] = [];
  private tool: Tool = 'road';
  private open: Open = { k: 'none' };
  /** Tapping more roads adds them to the ones picked. */
  private adding = false;
  private drawing: Pt[] = [];
  private cx: number;
  private cz: number;
  private k = 0.1; // css px per metre
  private minK = 0.05;
  private w = 0;
  private hgt = 0;
  private dpr = 1;
  private queued = false;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private pinch = 0;

  constructor(
    private readonly map: MapData,
    private readonly names: Record<string, string>,
  ) {
    const g = this.canvas.getContext('2d');
    if (!g) throw new Error('This browser cannot draw the map.');
    this.g = g;
    for (const t of Object.keys(ROAD_TYPES) as RoadType[]) this.paths.set(t, new Path2D());
    for (const r of map.roads) {
      const list = this.byId.get(r.id);
      if (list) list.push(r);
      else this.byId.set(r.id, [r]);
      trace(this.paths.get(typeNow(r.kind))!, r.pts);
      trace(this.outline, r.pts);
    }
    for (const w of map.water) for (const ring of [w.pts, ...(w.holes ?? [])]) trace(this.water, ring, true);
    for (const p of map.parks) trace(this.parks, p.pts, true);
    for (const b of map.buildings) {
      const id = `${Math.floor(b.pts[0][0] / TILE)},${Math.floor(b.pts[0][1] / TILE)}`;
      let t = this.tiles.get(id);
      if (!t) this.tiles.set(id, (t = new Path2D()));
      trace(t, b.pts, true);
    }
    const short = (n: string): string => n.replace(/^Kurnool /, '');
    for (const l of map.landmarks) this.labels.push({ text: short(l.nameEn), x: l.x, z: l.z, big: true });
    for (const p of map.cityPlaces ?? []) this.labels.push({ text: short(p.name), x: p.x, z: p.z, big: false });
    const named = new Set<string>();
    for (const r of [...map.roads].sort((a, b) => b.width - a.width)) {
      const n = names[r.id];
      if (!n || named.has(n)) continue;
      named.add(n);
      const [x, z] = r.pts[Math.floor(r.pts.length / 2)];
      this.labels.push({ text: n, x, z, big: false });
    }

    const top = h('header', 'top');
    top.append(h('h1', '', 'Mark Kurnool'), this.count, btn('Send', 'send', () => this.show({ k: 'send' })));
    const tools = h('nav', 'tools');
    for (const [t, text] of [['road', 'Roads'], ['line', 'Missing road'], ['place', 'Places']] as const) {
      const b = btn(text, '', () => this.pick(t));
      this.toolBtns.set(t, b);
      tools.append(b);
    }
    tools.append(this.undoBtn);
    const zoom = h('div', 'zoom');
    const plus = btn('+', '', () => this.zoomAt(1.7, this.w / 2, this.hgt / 2));
    plus.setAttribute('aria-label', 'Zoom in');
    const minus = btn('−', '', () => this.zoomAt(1 / 1.7, this.w / 2, this.hgt / 2));
    minus.setAttribute('aria-label', 'Zoom out');
    zoom.append(plus, minus);
    this.warn.hidden = true;
    this.warn.setAttribute('role', 'alert');
    document.body.append(top, tools, zoom, this.warn, this.sheet);

    this.load();
    const fort = map.landmarks.find((l) => l.id === 'rajvihar') ?? map.landmarks[0];
    this.cx = fort.x;
    this.cz = fort.z;
    this.resize();
    this.k = Math.max(this.minK, Math.min(this.w, 900) / 3200);
    window.addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('pointerdown', (e) => this.down(e));
    this.canvas.addEventListener('pointermove', (e) => this.move(e));
    this.canvas.addEventListener('pointerup', (e) => this.up(e, false));
    this.canvas.addEventListener('pointercancel', (e) => this.up(e, true));
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
    }, { passive: false });
    this.pick('road');
  }

  /* ---- marks: kept on this device ---- */

  private load(): void {
    try {
      const kept = localStorage.getItem(STORE);
      if (kept) this.marks = parseMarks(kept);
    } catch (e) {
      this.tell(`Your earlier marks could not be opened: ${(e as Error).message}`);
    }
  }

  /** Change the marks: remembered for Undo and kept on this device at once. */
  private change(f: (m: Marks) => void): void {
    this.past.push(JSON.stringify(this.marks));
    if (this.past.length > 200) this.past.shift();
    f(this.marks);
    this.keep();
  }

  private keep(): void {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.marks));
      this.warn.hidden = true;
    } catch {
      this.tell('This browser is not keeping your marks. Send the file before you close the page.');
    }
    this.drawSheet();
    this.queue();
  }

  private undo(): void {
    if (this.open.k === 'draw' && this.drawing.length) {
      this.drawing.pop();
      this.drawSheet();
      this.queue();
      return;
    }
    const last = this.past.pop();
    if (!last) return;
    this.marks = parseMarks(last);
    if (this.open.k === 'line' || this.open.k === 'place') this.open = { k: 'none' };
    this.keep();
  }

  private tell(text: string): void {
    this.warn.textContent = text;
    this.warn.hidden = false;
  }

  /* ---- the sheet ---- */

  private pick(t: Tool): void {
    this.tool = t;
    this.adding = false;
    this.drawing = [];
    for (const [id, b] of this.toolBtns) b.setAttribute('aria-pressed', String(id === t));
    this.show(t === 'line' ? { k: 'draw' } : { k: 'none' });
  }

  private show(o: Open): void {
    this.open = o;
    this.drawSheet();
    this.sheet.scrollTop = 0;
    this.queue();
  }

  private chips<T extends string | number>(title: string, list: readonly { v: T; name: string; colour?: string }[], now: T | undefined, set: (v: T | undefined) => void): HTMLElement {
    const box = h('fieldset');
    box.append(h('legend', '', title));
    for (const x of list) {
      const b = btn(x.name, '', () => set(now === x.v ? undefined : x.v));
      b.setAttribute('aria-pressed', String(now === x.v));
      if (x.colour) {
        const dot = h('i');
        dot.style.background = x.colour;
        b.prepend(dot);
      }
      box.append(b);
    }
    return box;
  }

  private noteBox(now: string | undefined, set: (v: string | undefined) => void): HTMLElement {
    const label = h('label', 'note', 'Note (if you want)');
    const input = h('input');
    input.value = now ?? '';
    input.maxLength = 200;
    input.placeholder = 'Anything I should know';
    input.addEventListener('change', () => set(input.value.trim() || undefined));
    label.append(input);
    return label;
  }

  /** The questions about a road, the same for a road on the map and a new one. */
  private roadForm(m: RoadMark, set: (part: RoadMark) => void, isNew: boolean): HTMLElement[] {
    const types = (Object.keys(ROAD_TYPES) as RoadType[]).filter((t) => !isNew || t !== 'none').map((v) => ({ v, ...ROAD_TYPES[v] }));
    const out = [this.chips<RoadType>('What is it really?', types, m.type, (type) => set({ type }))];
    if (m.type !== 'none') {
      out.push(
        this.chips<number>('How many vehicles fit side by side on this line?', WIDTHS.map((w) => ({ v: w.m, name: w.name })), m.width, (width) => set({ width })),
        this.chips<Divider>('Divider', (Object.keys(DIVIDERS) as Divider[]).map((v) => ({ v, name: DIVIDERS[v] })), m.divider, (divider) => set({ divider })),
      );
    }
    out.push(this.noteBox(m.note, (note) => set({ note })));
    return out;
  }

  private head(title: string, sub: string): HTMLElement {
    const d = h('div', 'shead');
    const t = h('div');
    t.append(h('h2', '', title), h('p', '', sub));
    d.append(t, btn('Done', 'done', () => this.pick(this.tool)));
    return d;
  }

  private drawSheet(): void {
    const n = countMarks(this.marks);
    this.count.textContent = n === 1 ? '1 mark' : `${n} marks`;
    this.undoBtn.disabled = !this.past.length && !this.drawing.length;
    const o = this.open;
    const kids: HTMLElement[] = [];
    if (o.k === 'none') {
      kids.push(h('p', 'tip', this.tool === 'road' ? 'Zoom in and tap a road that is wrong. Skip the ones that are right.' : 'Tap the spot that is wrong.'));
      if (this.tool === 'road') {
        const legend = h('ul', 'legend');
        for (const t of Object.keys(ROAD_TYPES) as RoadType[]) {
          if (t === 'none') continue;
          const li = h('li', '', ROAD_TYPES[t].name);
          const line = h('i');
          line.style.background = ROAD_TYPES[t].colour;
          li.prepend(line);
          legend.append(li);
        }
        kids.push(legend);
      }
    } else if (o.k === 'roads') kids.push(...this.roadSheet(o.ids));
    else if (o.k === 'draw') {
      kids.push(h('p', 'tip', this.drawing.length ? `${this.drawing.length} ${this.drawing.length === 1 ? 'point' : 'points'}. Keep tapping along the road, then Finish.` : 'Tap where the missing road starts, then along it.'));
      const go = btn('Finish', 'done', () => {
        const pts = this.drawing.map(([x, z]): Pt => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
        this.drawing = [];
        this.open = { k: 'line', i: this.marks.lines.length };
        this.change((m) => m.lines.push({ pts }));
      });
      go.disabled = this.drawing.length < 2;
      if (this.drawing.length) kids.push(go);
    } else if (o.k === 'line') {
      const l = this.marks.lines[o.i];
      kids.push(this.head('A missing road', 'You drew this one.'), ...this.roadForm(l, (part) => this.change((m) => put(m.lines[o.i], part)), true), this.remove(() => this.marks.lines.splice(o.i, 1)));
    } else if (o.k === 'place') {
      const p = this.marks.places[o.i];
      kids.push(
        this.head('A place', 'What is wrong here?'),
        this.chips<PlaceKind>('Pick one', (Object.keys(PLACE_KINDS) as PlaceKind[]).map((v) => ({ v, name: PLACE_KINDS[v] })), p.kind, (kind) => kind && this.change((m) => (m.places[o.i].kind = kind))),
        this.noteBox(p.note, (note) => this.change((m) => put(m.places[o.i], { note }))),
        this.remove(() => this.marks.places.splice(o.i, 1)),
      );
    } else kids.push(...this.sendSheet());
    this.sheet.replaceChildren(...kids);
  }

  private remove(f: () => void): HTMLElement {
    return btn('Remove this mark', 'remove', () => {
      this.open = { k: 'none' };
      this.change(f);
      this.pick(this.tool);
    });
  }

  private roadSheet(ids: number[]): HTMLElement[] {
    const roads = ids.map((id) => this.byId.get(id)![0]);
    const first = roads[0];
    const same = <K extends keyof RoadMark>(key: K): RoadMark[K] => {
      const v = this.marks.roads[ids[0]]?.[key];
      return ids.every((id) => this.marks.roads[id]?.[key] === v) ? v : undefined;
    };
    const now: RoadMark = { type: same('type'), width: same('width'), divider: same('divider'), note: same('note') };
    const name = this.names[first.id] ?? 'A road without a name';
    const kinds = new Set(roads.map((r) => typeNow(r.kind)));
    const nowText = kinds.size === 1 ? `Now in the game: ${ROAD_TYPES[typeNow(first.kind)].name.toLowerCase()}, ${first.width} m wide` : 'Now in the game: different kinds';
    const row = h('div', 'row');
    const more = btn('Add more roads', '', () => {
      this.adding = !this.adding;
      this.drawSheet();
    });
    more.setAttribute('aria-pressed', String(this.adding));
    row.append(btn('Whole street', '', () => {
      const all = new Set(ids);
      for (const r of roads) for (const s of wholeStreet(this.map.roads, this.names, r)) all.add(s.id);
      this.show({ k: 'roads', ids: [...all] });
    }), more);
    const out = [
      this.head(ids.length > 1 ? `${name} + ${ids.length - 1} more` : name, nowText),
      row,
      ...this.roadForm(now, (part) => this.change((m) => {
        for (const id of ids) {
          const r = (m.roads[id] ??= {});
          put(r, part);
          if (!Object.keys(r).length) delete m.roads[id];
        }
      }), false),
    ];
    if (this.adding) out.splice(2, 0, h('p', 'tip', 'Tap more roads on the map. They all get the same answers.'));
    if (ids.some((id) => this.marks.roads[id])) out.push(this.remove(() => ids.forEach((id) => delete this.marks.roads[id])));
    return out;
  }

  private sendSheet(): HTMLElement[] {
    const m = this.marks;
    const n = countMarks(m);
    const text = (): string => JSON.stringify(m, null, 1);
    const file = (): File => new File([text()], FILE, { type: 'application/json' });
    const row = h('div', 'row');
    const said = h('p', 'tip', 'Your marks stay on this phone or laptop until you clear them.');
    if (n) {
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file()] })) {
        row.append(btn('Share the file', 'done', () => {
          navigator.share({ files: [file()], title: 'Kurnool marks' }).catch((e: Error) => {
            if (e.name !== 'AbortError') said.textContent = 'Sharing did not work here. Use Save the file.';
          });
        }));
      }
      row.append(
        btn('Save the file', '', () => {
          const a = h('a');
          a.href = URL.createObjectURL(file());
          a.download = FILE;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
          said.textContent = `Saved as ${FILE} in your downloads.`;
        }),
        btn('Copy as text', '', () => {
          navigator.clipboard.writeText(text()).then(
            () => (said.textContent = 'Copied. Paste it in the chat.'),
            () => (said.textContent = 'Copying did not work here. Use Save the file.'),
          );
        }),
      );
    }
    const input = h('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    input.addEventListener('change', () => {
      input.files?.[0]?.text().then((t) => {
        const got = parseMarks(t);
        this.change((x) => Object.assign(x, got));
      }).catch((e: Error) => (said.textContent = e.message));
    });
    const row2 = h('div', 'row');
    row2.append(btn('Open a saved file', '', () => input.click()), input);
    if (n) {
      const clear = btn('Clear all my marks', 'remove', () => {
        if (clear.dataset.sure) return this.change((x) => Object.assign(x, noMarks()));
        clear.dataset.sure = '1';
        clear.textContent = 'Tap again to clear all';
      });
      row2.append(clear);
    }
    const roads = Object.keys(m.roads).length;
    const sum = n ? `${roads} ${roads === 1 ? 'road' : 'roads'}, ${m.lines.length} missing, ${m.places.length} ${m.places.length === 1 ? 'place' : 'places'}` : 'Nothing marked yet.';
    return [this.head('Send your marks', sum), row, said, row2];
  }

  /* ---- moving and tapping ---- */

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.moved = 0;
    else {
      this.moved = 99;
      this.pinch = this.spread();
    }
  }

  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y) || 1;
  }

  private move(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const n = this.pointers.size;
    const dx = (e.clientX - p.x) / n;
    const dy = (e.clientY - p.y) / n;
    p.x = e.clientX;
    p.y = e.clientY;
    this.moved += Math.abs(dx) + Math.abs(dy);
    if (this.moved < 6) return;
    this.cx -= dx / this.k;
    this.cz -= dy / this.k;
    if (n === 2) {
      const [a, b] = [...this.pointers.values()];
      const d = this.spread();
      this.zoomAt(d / this.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      this.pinch = d;
    }
    this.clamp();
    this.queue();
  }

  private up(e: PointerEvent, cancelled: boolean): void {
    const known = this.pointers.delete(e.pointerId);
    if (known && !cancelled && !this.pointers.size && this.moved < 6) {
      this.tap(this.cx + (e.clientX - this.w / 2) / this.k, this.cz + (e.clientY - this.hgt / 2) / this.k);
    }
  }

  private tap(x: number, z: number): void {
    const reach = 22 / this.k;
    if (this.tool === 'line' && this.open.k === 'draw') {
      this.drawing.push([x, z]);
      this.drawSheet();
      this.queue();
      return;
    }
    // Something already marked comes first.
    const place = this.marks.places.findIndex((p) => Math.hypot(p.x - x, p.z - z) < reach);
    if (place >= 0 && !this.adding) return this.show({ k: 'place', i: place });
    if (this.tool === 'place') {
      this.open = { k: 'place', i: this.marks.places.length };
      return this.change((m) => m.places.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, kind: 'empty' }));
    }
    const line = this.marks.lines.findIndex((l) => distTo(l.pts, x, z) < reach);
    if (line >= 0 && !this.adding) return this.show({ k: 'line', i: line });
    let best: Road | null = null;
    let bestD = reach;
    for (const r of this.map.roads) {
      const d = distTo(r.pts, x, z);
      if (d < bestD) [best, bestD] = [r, d];
    }
    if (!best) return this.adding ? undefined : this.pick(this.tool);
    const id = best.id;
    if (this.adding && this.open.k === 'roads') {
      const had = this.open.ids;
      const ids = had.includes(id) ? had.filter((i) => i !== id) : [...had, id];
      return this.show(ids.length ? { k: 'roads', ids } : this.open);
    }
    this.show({ k: 'roads', ids: [id] });
  }

  private zoomAt(f: number, sx: number, sy: number): void {
    const x = this.cx + (sx - this.w / 2) / this.k;
    const z = this.cz + (sy - this.hgt / 2) / this.k;
    this.k = Math.max(this.minK, Math.min(6, this.k * f));
    this.cx = x - (sx - this.w / 2) / this.k;
    this.cz = z - (sy - this.hgt / 2) / this.k;
    this.clamp();
    this.queue();
  }

  private clamp(): void {
    const a = this.map.playArea;
    this.cx = Math.max(a.minX, Math.min(a.maxX, this.cx));
    this.cz = Math.max(a.minZ, Math.min(a.maxZ, this.cz));
  }

  /* ---- drawing ---- */

  private resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.hgt = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.hgt * this.dpr);
    const a = this.map.playArea;
    this.minK = Math.min(this.w / (a.maxX - a.minX), this.hgt / (a.maxZ - a.minZ)) * 0.9;
    this.k = Math.max(this.k, this.minK);
    this.queue();
  }

  private queue(): void {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.draw();
    });
  }

  private draw(): void {
    const { g, k, dpr, w, hgt } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, hgt);
    // From here on in metres.
    g.setTransform(k * dpr, 0, 0, k * dpr, (w / 2 - this.cx * k) * dpr, (hgt / 2 - this.cz * k) * dpr);
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#c9dcb0';
    g.fill(this.parks);
    g.fillStyle = '#8fbdd3';
    g.fill(this.water, 'evenodd');
    if (k > 0.3) {
      g.fillStyle = '#ddcfb0';
      const x0 = Math.floor((this.cx - w / 2 / k) / TILE) - 1, x1 = Math.floor((this.cx + w / 2 / k) / TILE);
      const z0 = Math.floor((this.cz - hgt / 2 / k) / TILE) - 1, z1 = Math.floor((this.cz + hgt / 2 / k) / TILE);
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const t = this.tiles.get(`${i},${j}`);
        if (t) g.fill(t);
      }
    }
    const px = (n: number): number => n / k;
    const wide = (m: number, least: number): number => Math.max(m, px(least));
    const LEAST: Record<RoadType, number> = { highway: 4.5, main: 4, link: 2.6, colony: 1.2, lane: 1, service: 1.4, none: 1.5 };
    const METRES: Record<RoadType, number> = { highway: 10, main: 9, link: 8, colony: 6, lane: 4, service: 4.5, none: 4 };
    for (const t of ['lane', 'service', 'colony', 'link', 'main', 'highway'] as const) {
      g.strokeStyle = ROAD_TYPES[t].colour;
      g.lineWidth = wide(METRES[t], LEAST[t]);
      g.stroke(this.paths.get(t)!);
    }
    // Marked roads: a dark edge, in the colour of what they really are.
    const marked = (pts: readonly Pt[], m: RoadMark, now: RoadType, dash: boolean): void => {
      const t = m.type ?? now;
      const p = new Path2D();
      trace(p, pts);
      const width = wide(m.width ?? METRES[t], LEAST[t] + 2);
      g.setLineDash(dash ? [px(12), px(9)] : []);
      g.strokeStyle = INK;
      g.lineWidth = width + px(4);
      g.stroke(p);
      g.strokeStyle = t === 'none' ? PAPER : ROAD_TYPES[t].colour;
      g.lineWidth = width;
      g.stroke(p);
      if (m.divider && m.divider !== 'none') {
        g.strokeStyle = m.divider === 'wide' ? '#1e8f4e' : '#ffffff';
        g.lineWidth = Math.max(px(1.5), m.divider === 'wide' ? 2.5 : 0.8);
        g.stroke(p);
      }
      g.setLineDash([]);
    };
    for (const [id, m] of Object.entries(this.marks.roads)) for (const r of this.byId.get(Number(id)) ?? []) marked(r.pts, m, typeNow(r.kind), m.type === 'none');
    this.marks.lines.forEach((l: LineMark) => marked(l.pts, l, 'colony', false));
    const glow = (pts: readonly Pt[]): void => {
      const p = new Path2D();
      trace(p, pts);
      g.strokeStyle = 'rgb(0 122 255 / 0.55)';
      g.lineWidth = wide(12, 13);
      g.stroke(p);
    };
    if (this.open.k === 'roads') for (const id of this.open.ids) this.byId.get(id)?.forEach((r) => glow(r.pts));
    if (this.open.k === 'line') glow(this.marks.lines[this.open.i].pts);
    if (this.drawing.length) {
      if (this.drawing.length > 1) glow(this.drawing);
      g.fillStyle = '#007aff';
      for (const [x, z] of this.drawing) dot(g, x, z, px(6));
    }
    this.marks.places.forEach((p: PlaceMark, i) => {
      const on = this.open.k === 'place' && this.open.i === i;
      g.fillStyle = INK;
      dot(g, p.x, p.z, px(on ? 15 : 11));
      g.fillStyle = on ? '#007aff' : '#ffd21f';
      dot(g, p.x, p.z, px(on ? 11 : 8));
    });

    // Names, in screen pixels again.
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const taken: [number, number, number, number][] = [];
    for (const l of this.labels) {
      if (!l.big && k < 0.28) continue;
      const x = (l.x - this.cx) * k + w / 2;
      const y = (l.z - this.cz) * k + hgt / 2;
      if (x < -60 || y < 0 || x > w + 60 || y > hgt) continue;
      g.font = l.big ? "800 16px 'Baloo 2', system-ui, sans-serif" : '600 12px system-ui, sans-serif';
      const half = g.measureText(l.text).width / 2 + 4;
      if (taken.some(([a, b, c, d]) => x - half < c && x + half > a && y - 10 < d && y + 10 > b)) continue;
      taken.push([x - half, y - 10, x + half, y + 10]);
      g.strokeStyle = PAPER;
      g.lineWidth = 4;
      g.strokeText(l.text, x, y);
      g.fillStyle = INK;
      g.fillText(l.text, x, y);
    }
  }
}

/** Put the answers in, and take out the ones that were unticked. */
function put(m: RoadMark | PlaceMark, part: RoadMark): void {
  for (const [key, v] of Object.entries(part)) {
    if (v === undefined) delete (m as Record<string, unknown>)[key];
    else (m as Record<string, unknown>)[key] = v;
  }
}

function trace(p: Path2D, pts: readonly Pt[], close = false): void {
  pts.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z)));
  if (close) p.closePath();
}

function dot(g: CanvasRenderingContext2D, x: number, z: number, r: number): void {
  g.beginPath();
  g.arc(x, z, r, 0, Math.PI * 2);
  g.fill();
}

function distTo(pts: readonly Pt[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const dx = pts[i][0] - ax, dz = pts[i][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

start().catch((e: Error) => {
  console.error(e);
  loading.textContent = `The map did not open. ${e.message}`;
  loading.classList.add('bad');
});
