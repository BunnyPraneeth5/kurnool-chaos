import type { MapData } from '../map/types';
import type { MapDot } from './minimap';
import { ICONS } from './icons';
import type { Place } from './places';
import { routeLeft, strokeOffRoad, strokeRoute } from './routeMap';
import { WayGuide, distText, type WayFinder } from './wayTo';
import type { RouteLine } from '../modes/types';

// Full city map (Bunny 2026-12-05): a tap on the minimap or M opens the whole of Kurnool,
// north up, with place names on top of the places. Drag (or the arrow keys) to move, the
// wheel, pinch or +/- to zoom, and a tap sets a pin (on a place name: at that place; tap it again
// to clear). The way there starts at once and shows on both maps (task A.12; without a Go button
// since 2026-12-31). Esc, M or the close button go back to the game.

export interface MapState {
  x: number;
  z: number;
  /** camera heading: forward = (sin, cos) */
  yaw: number;
  cops: readonly { x: number; z: number }[];
  friends: readonly MapDot[];
  pickups: readonly MapDot[];
  target: { x: number; z: number } | null;
  route: RouteLine | null;
  /** walking: the shortest way, whatever the road */
  foot: boolean;
  /** the way you go: your vehicle's front, or where you look when walking */
  facing: number;
}

export interface Waypoint {
  x: number;
  z: number;
  /** the place it was set on */
  place: Place | null;
  /** its name, or '' for a spot on the map */
  name: string;
}

const M_PER_PX = 6; // matches the minimap's city picture

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function iconBtn(icon: keyof typeof ICONS | '', label: string, text = ''): HTMLButtonElement {
  const b = h('button', 'fm-btn');
  b.type = 'button';
  if (icon) b.innerHTML = ICONS[icon];
  if (text) b.append(h('span', '', text));
  b.setAttribute('aria-label', label);
  b.title = label;
  return b;
}

export class FullMap {
  readonly root = h('div');
  private readonly canvas = h('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly card = h('div', 'fm-card');
  private readonly cardName = h('b');
  private readonly cardText = h('span');
  private readonly endBtn = iconBtn('', 'Remove the pin', 'Clear');
  private readonly labels: { p: Place; x0: number; y0: number; x1: number; y1: number }[] = [];
  private dpr = 1;
  private w = 0;
  private ht = 0;
  /** view centre in world metres and zoom in css px per metre */
  private cx = 0;
  private cz = 0;
  private k = 0.1;
  private fitK = 0.1;
  private state: MapState | null = null;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; moved: number } | null = null;
  private pinch: { d: number; k: number } | null = null;
  private returnFocus: HTMLElement | null = null;
  /** Set by tapping the map; the minimap points to it. */
  waypoint: Waypoint | null = null;
  /** The way we are following to it; null when no road goes there. */
  guide: WayGuide | null = null;
  /** Picked while the map is open: the game says so when you are back in it. */
  private fresh = false;
  /** Back in the game with a new way (`arrived`: we are there). */
  onWay: (what: 'go' | 'arrived', name: string, metres: number) => void = () => {};
  onToggle: (open: boolean) => void = () => {};
  /** Takes a tap instead of the pin; false: the tap sets the pin as always. */
  onTap: ((x: number, z: number) => boolean) | null = null;

  constructor(
    private readonly map: MapData,
    private readonly city: HTMLCanvasElement,
    private readonly places: readonly Place[],
    private readonly finder: WayFinder,
  ) {
    const g = this.canvas.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the city map');
    this.g = g;
    this.root.id = 'fullmap';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', 'City map');

    const head = h('div', 'fm-head');
    const title = h('div', 'fm-title');
    title.append(h('b', '', 'Kurnool'));
    const legend = h('ul', 'fm-legend');
    legend.setAttribute('aria-label', 'Legend');
    for (const [cls, text] of [
      ['you', 'You'],
      ['friend', 'Friends'],
      ['cop', 'Police'],
      ['target', 'Target'],
      ['wp', 'Waypoint'],
      ['pick', 'Weapons'],
    ] as const) {
      const li = h('li', cls);
      li.append(h('i'), h('span', '', text));
      legend.append(li);
    }
    const close = iconBtn('close', 'Close the map (Esc or M)');
    close.classList.add('fm-close');
    close.addEventListener('click', () => this.close());
    head.append(title, legend, close);

    const tools = h('div', 'fm-tools');
    const zin = iconBtn('', 'Zoom in (+)', '+');
    const zout = iconBtn('', 'Zoom out (−)', '−');
    const me = iconBtn('', 'Centre on me', 'Me');
    zin.addEventListener('click', () => this.zoomAt(1.6, this.w / 2, this.ht / 2));
    zout.addEventListener('click', () => this.zoomAt(1 / 1.6, this.w / 2, this.ht / 2));
    me.addEventListener('click', () => this.centreOnMe());
    tools.append(zin, zout, me);

    const foot = h('div', 'fm-foot');
    this.endBtn.addEventListener('click', () => this.setWaypoint(null));
    const says = h('p');
    says.setAttribute('role', 'status');
    says.append(this.cardName, this.cardText);
    this.card.append(says, this.endBtn);
    this.card.hidden = true;
    foot.append(h('p', 'fm-help', 'Drag to move · scroll or pinch to zoom · tap a place for the way there'), this.card);
    const credit = h('p', 'fm-credit', '© OpenStreetMap contributors');

    this.canvas.className = 'fm-canvas';
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('aria-label', 'Map of Kurnool. Arrow keys move, plus and minus zoom.');
    this.root.append(this.canvas, head, tools, foot, credit);
    document.body.append(this.root);

    this.canvas.addEventListener('pointerdown', (e) => this.down(e));
    this.canvas.addEventListener('pointermove', (e) => this.move(e));
    this.canvas.addEventListener('pointerup', (e) => this.up(e));
    this.canvas.addEventListener('pointercancel', (e) => this.up(e, true));
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = this.canvas.getBoundingClientRect();
        this.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
    // Keys first (capture), so Esc closes the map instead of opening the pause menu.
    window.addEventListener(
      'keydown',
      (e) => {
        const t = e.target;
        if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
        if (!this.isOpen) {
          if (e.code === 'KeyM' && !e.repeat && this.canOpen()) {
            e.preventDefault();
            this.open();
          }
          return;
        }
        const step = 80 / this.k;
        const keys: Record<string, () => void> = {
          Escape: () => this.close(),
          KeyM: () => this.close(),
          Equal: () => this.zoomAt(1.4, this.w / 2, this.ht / 2),
          NumpadAdd: () => this.zoomAt(1.4, this.w / 2, this.ht / 2),
          Minus: () => this.zoomAt(1 / 1.4, this.w / 2, this.ht / 2),
          NumpadSubtract: () => this.zoomAt(1 / 1.4, this.w / 2, this.ht / 2),
          ArrowLeft: () => this.pan(-step, 0),
          ArrowRight: () => this.pan(step, 0),
          ArrowUp: () => this.pan(0, -step),
          ArrowDown: () => this.pan(0, step),
          KeyC: () => this.centreOnMe(),
        };
        if (e.target === this.canvas) keys.Enter = () => this.close();
        const run = keys[e.code];
        if (run) {
          e.preventDefault();
          e.stopImmediatePropagation();
          // Holding a key repeats moving and zooming, never closing.
          if (!e.repeat || !['Escape', 'KeyM', 'KeyC', 'Enter'].includes(e.code)) run();
        } else if (!['Tab', 'Enter', 'Space'].includes(e.code) || e.target === this.canvas) {
          // The game ignores keys while the map is open.
          e.stopImmediatePropagation();
        }
      },
      true,
    );
    window.addEventListener('resize', () => {
      if (this.isOpen) {
        this.resize();
        this.render();
      }
    });
  }

  /** The game says when the map may open (not on the start screen or with the menu open). */
  canOpen: () => boolean = () => true;

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.root.hidden = false;
    document.body.classList.add('fullmapopen');
    this.resize();
    // Open on you, close enough to read the streets around you.
    this.k = Math.min(this.maxK(), this.fitK * 3);
    this.centreOnMe(false);
    this.render();
    this.canvas.focus({ preventScroll: true });
    this.onToggle(true);
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.pointers.clear();
    this.drag = this.pinch = null;
    document.body.classList.remove('fullmapopen');
    this.onToggle(false);
    if (this.fresh && this.guide) this.onWay('go', this.waypoint?.name ?? '', this.guide.left);
    this.fresh = false;
    if (this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
    this.returnFocus = null;
  }

  /** Per frame (from the minimap): where everyone is now. */
  update(s: MapState): void {
    this.state = s;
    const wp = this.waypoint;
    if (wp) {
      const there = this.guide ? this.guide.update(s, s.foot, s.facing, performance.now()) : Math.hypot(wp.x - s.x, wp.z - s.z) < 25;
      if (there) {
        if (this.guide) this.onWay('arrived', wp.name, 0);
        this.setWaypoint(null);
      }
    }
    if (this.isOpen) this.render();
  }

  private maxK(): number {
    return 1.2; // about 5 css px per pixel of the city picture: still readable
  }

  private resize(): void {
    const r = this.root.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, r.width);
    this.ht = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.ht * this.dpr);
    const b = this.map.bounds;
    this.fitK = Math.min(this.w / (b.maxX - b.minX), this.ht / (b.maxZ - b.minZ)) * 0.92;
    this.k = Math.max(this.fitK, Math.min(this.maxK(), this.k));
  }

  private centreOnMe(draw = true): void {
    const s = this.state;
    const b = this.map.bounds;
    this.cx = s ? s.x : (b.minX + b.maxX) / 2;
    this.cz = s ? s.z : (b.minZ + b.maxZ) / 2;
    this.clampView();
    if (draw) this.render();
  }

  /** The view centre stays over the city (so you can always centre on yourself, even at the edge). */
  private clampView(): void {
    const b = this.map.bounds;
    this.cx = Math.min(b.maxX, Math.max(b.minX, this.cx));
    this.cz = Math.min(b.maxZ, Math.max(b.minZ, this.cz));
  }

  private pan(dx: number, dz: number): void {
    this.cx += dx;
    this.cz += dz;
    this.clampView();
    this.render();
  }

  /** Zoom by a factor, keeping the world point under (sx, sy) where it is. */
  private zoomAt(f: number, sx: number, sy: number): void {
    const wx = this.cx + (sx - this.w / 2) / this.k;
    const wz = this.cz + (sy - this.ht / 2) / this.k;
    this.k = Math.max(this.fitK, Math.min(this.maxK(), this.k * f));
    this.cx = wx - (sx - this.w / 2) / this.k;
    this.cz = wz - (sy - this.ht / 2) / this.k;
    this.clampView();
    this.render();
  }

  private toScreen(x: number, z: number): [number, number] {
    return [(x - this.cx) * this.k + this.w / 2, (z - this.cz) * this.k + this.ht / 2];
  }

  private down(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) this.drag = { x: e.clientX, y: e.clientY, moved: 0 };
    else if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: this.k };
      this.drag = null;
    }
  }

  private move(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX;
    p.y = e.clientY;
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      const r = this.canvas.getBoundingClientRect();
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      this.zoomAt((this.pinch.k * d) / this.pinch.d / this.k, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
    } else if (this.drag) {
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.drag.moved += Math.abs(dx) + Math.abs(dy);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      this.canvas.classList.toggle('dragging', this.drag.moved > 6);
      this.pan(-dx / this.k, -dy / this.k);
    }
  }

  private up(e: PointerEvent, cancel = false): void {
    const wasTap = this.drag && this.drag.moved <= 6 && this.pointers.size === 1 && !cancel;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    if (wasTap) {
      const r = this.canvas.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      if (this.onTap?.(this.cx + (sx - this.w / 2) / this.k, this.cz + (sy - this.ht / 2) / this.k)) {
        this.drag = null;
        this.canvas.classList.remove('dragging');
        this.close();
        return;
      }
      const wp = this.waypoint;
      if (wp) {
        const [px, py] = this.toScreen(wp.x, wp.z);
        if (Math.hypot(px - sx, py - sy) < 22) {
          this.setWaypoint(null);
          this.drag = null;
          return;
        }
      }
      const place = this.placeAt(sx, sy);
      this.setWaypoint({ ...(place ? place.gate ?? { x: place.x, z: place.z } : { x: this.cx + (sx - this.w / 2) / this.k, z: this.cz + (sy - this.ht / 2) / this.k }), place, name: place?.en ?? '' });
    }
    this.drag = null;
    this.canvas.classList.remove('dragging');
  }

  /** The place whose name or marker is under a tap. */
  private placeAt(sx: number, sy: number): Place | null {
    for (const l of this.labels) if (sx >= l.x0 && sx <= l.x1 && sy >= l.y0 && sy <= l.y1) return l.p;
    return null;
  }

  private setWaypoint(p: Waypoint | null): void {
    this.waypoint = p;
    const s = this.state, way = p && s && this.finder.find(s, p, s.foot, s.facing);
    this.guide = way ? new WayGuide(this.finder, p, way, s, s.foot) : null;
    this.fresh = !!way;
    if (!p && this.card.contains(document.activeElement)) this.canvas.focus({ preventScroll: true });
    if (this.isOpen) this.render();
  }

  /** Start the way to a place from the guide's list and show all of it on the map. */
  goTo(name: string, x: number, z: number): void {
    const far = (p: Place): number => Math.hypot(p.x - x, p.z - z);
    const place = this.places.filter((p) => p.en === name).sort((a, b) => far(a) - far(b))[0] ?? null;
    this.setWaypoint({ ...(place?.gate ?? { x, z }), place, name: place?.en ?? name });
    this.open();
    const s = this.state, pts = [...(this.guide?.rest ?? []), [x, z], ...(s ? [[s.x, s.z]] : [])];
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    // Room for the title above, the card below and the buttons on the right.
    this.k = Math.max(this.fitK, Math.min(this.fitK * 3, (this.w - 180) / (x1 - x0 || 1), (this.ht - 180) / (z1 - z0 || 1)));
    this.cx = (x0 + x1) / 2;
    this.cz = (z0 + z1) / 2;
    this.clampView();
    this.render();
  }

  private drawCard(): void {
    const wp = this.waypoint;
    this.card.hidden = !wp;
    this.root.classList.toggle('haspin', !!wp);
    if (!wp) return;
    const set = (e: HTMLElement, text: string): void => {
      if (e.textContent !== text) e.textContent = text;
    };
    set(this.cardName, wp.name || 'Pin');
    set(this.cardText, this.guide ? `${distText(this.guide.left)} by road` : 'No road goes there');
    set(this.endBtn.firstElementChild as HTMLElement, this.guide ? 'Stop' : 'Clear');
    this.endBtn.classList.toggle('fm-stop', !!this.guide);
    const label = this.guide ? 'Stop the way there' : 'Remove the pin';
    if (this.endBtn.title !== label) {
      this.endBtn.title = label;
      this.endBtn.setAttribute('aria-label', label);
    }
  }

  private render(): void {
    const g = this.g;
    const s = this.state;
    const d = this.dpr;
    const b = this.map.bounds;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = '#0d0d0d';
    g.fillRect(0, 0, this.w, this.ht);
    const [ox, oz] = this.toScreen(b.minX, b.minZ);
    g.imageSmoothingEnabled = this.k < 1 / M_PER_PX ? true : this.k < 0.5;
    g.drawImage(this.city, ox, oz, (b.maxX - b.minX) * this.k, (b.maxZ - b.minZ) * this.k);
    // The edge of the map.
    const pa = this.map.playArea;
    const [px0, pz0] = this.toScreen(pa.minX, pa.minZ);
    const [px1, pz1] = this.toScreen(pa.maxX, pa.maxZ);
    g.save();
    g.setLineDash([8, 6]);
    g.strokeStyle = 'rgb(245 241 230 / 0.28)';
    g.lineWidth = 1.5;
    g.strokeRect(px0, pz0, px1 - px0, pz1 - pz0);
    g.restore();

    if (s?.route) strokeRoute(g, routeLeft(s.route), (x, z) => this.toScreen(x, z), 5);
    else if (s && this.waypoint && this.guide) {
      const line = this.guide.rest;
      strokeOffRoad(g, this.toScreen(s.x, s.z), this.toScreen(...line[0]), 4);
      strokeOffRoad(g, this.toScreen(...line[line.length - 1]), this.toScreen(this.waypoint.x, this.waypoint.z), 4);
      strokeRoute(g, line, (x, z) => this.toScreen(x, z), 5);
    }
    this.drawCard();
    this.labels.length = 0;

    // Place names on top of the places, most important first; ones that would overlap are left out.
    const zoom = this.k / this.fitK;
    // The title bar, the buttons and the help line cover the map: no labels under them.
    const taken: [number, number, number, number][] = [];
    const base = this.root.getBoundingClientRect();
    for (const el of this.root.querySelectorAll<HTMLElement>('.fm-title, .fm-legend, .fm-close, .fm-tools, .fm-help, .fm-card')) {
      const r = el.getBoundingClientRect();
      if (r.width) taken.push([r.left - base.left, r.top - base.top, r.right - base.left, r.bottom - base.top]);
    }
    const free = (x0: number, y0: number, x1: number, y1: number): boolean => {
      for (const [a, b2, c, e] of taken) if (x0 < c && x1 > a && y0 < e && y1 > b2) return false;
      return true;
    };
    for (const p of this.places) {
      if ((p.prio === 3 && zoom < 2.2) || (p.prio === 4 && zoom < 4.5)) continue;
      const [x, y] = this.toScreen(p.x, p.z);
      if (x < -80 || y < -40 || x > this.w + 80 || y > this.ht + 40) continue;
      this.label(g, p, x, y, free, taken, this.waypoint?.place === p ? 27 : 0); // the name above its pin
    }

    // The waypoint, the game target, pickups, friends, cops, you.
    if (s) {
      for (const p of s.pickups) {
        const [x, y] = this.toScreen(p.x, p.z);
        g.fillStyle = p.colour;
        g.beginPath();
        g.moveTo(x, y - 5);
        g.lineTo(x + 5, y);
        g.lineTo(x, y + 5);
        g.lineTo(x - 5, y);
        g.closePath();
        g.fill();
      }
      if (s.target) {
        const [x, y] = this.toScreen(s.target.x, s.target.z);
        g.strokeStyle = '#ffd21f';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y, 10, 0, Math.PI * 2);
        g.stroke();
      }
    }
    if (this.waypoint) {
      const [x, y] = this.toScreen(this.waypoint.x, this.waypoint.z);
      drawPin(g, x, y);
    }
    if (s) {
      for (const f of s.friends) {
        if (f.rampage) {
          const [rx, ry] = this.toScreen(f.x, f.z);
          g.strokeStyle = '#ff3b2f';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(rx, ry, 12 + 3 * Math.sin(performance.now() / 160), 0, Math.PI * 2);
          g.stroke();
        }
        this.dot(f.x, f.z, 6, f.colour);
      }
      for (const c of s.cops) this.dot(c.x, c.z, 6, '#e8452c');
      const [x, y] = this.toScreen(s.x, s.z);
      g.save();
      g.translate(x, y);
      g.fillStyle = 'rgb(255 210 31 / 0.18)';
      g.beginPath();
      g.arc(0, 0, 22, 0, Math.PI * 2);
      g.fill();
      g.rotate(-s.yaw + Math.PI);
      g.fillStyle = '#f5f1e6';
      g.strokeStyle = '#101010';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(9, 10);
      g.lineTo(0, 5);
      g.lineTo(-9, 10);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }
  }

  private dot(wx: number, wz: number, r: number, fill: string): void {
    const [x, y] = this.toScreen(wx, wz);
    const g = this.g;
    g.fillStyle = fill;
    g.strokeStyle = '#101010';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  private label(
    g: CanvasRenderingContext2D,
    p: Place,
    x: number,
    y: number,
    free: (x0: number, y0: number, x1: number, y1: number) => boolean,
    taken: [number, number, number, number][],
    lift: number,
  ): void {
    const big = p.prio === 1;
    const water = p.kind === 'water';
    const font = water ? 'italic 600 13px system-ui, sans-serif' : big ? "800 15px 'Baloo 2', system-ui, sans-serif" : '600 12px system-ui, sans-serif';
    g.font = font;
    const tw = g.measureText(p.en).width;
    const icon = p.kind === 'police' || p.kind === 'hospital';
    const padX = water ? 0 : 8;
    const boxW = tw + padX * 2 + (icon ? 18 : 0);
    const boxH = water ? 16 : 22;
    // Above the place, with a small pointer down to it (rivers sit right on the water).
    const bx = x - boxW / 2;
    const by = water ? y - boxH / 2 : y - boxH - 9 - lift;
    if (!free(bx - 3, by - 3, bx + boxW + 3, by + boxH + (water ? 3 : 9))) return;
    taken.push([bx - 3, by - 3, bx + boxW + 3, by + boxH + (water ? 3 : 9)]);
    if (!water) this.labels.push({ p, x0: bx - 3, y0: by - 3, x1: bx + boxW + 3, y1: y + 9 });

    if (water) {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgb(13 13 13 / 0.9)';
      g.strokeText(p.en, x, y);
      g.fillStyle = '#8cc8f2';
      g.fillText(p.en, x, y);
      return;
    }
    // Marker at the place.
    g.fillStyle = p.kind === 'police' ? '#4fa8e8' : p.kind === 'hospital' ? '#e8452c' : '#ffd21f';
    g.strokeStyle = '#101010';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, big ? 5 : 4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // Pointer and box.
    g.fillStyle = big ? 'rgb(16 16 16 / 0.92)' : 'rgb(16 16 16 / 0.82)';
    g.beginPath();
    g.moveTo(x - 6, by + boxH);
    g.lineTo(x, by + boxH + 7);
    g.lineTo(x + 6, by + boxH);
    g.closePath();
    g.fill();
    roundRect(g, bx, by, boxW, boxH, 8);
    g.fill();
    g.strokeStyle = big ? 'rgb(255 210 31 / 0.65)' : 'rgb(245 241 230 / 0.2)';
    g.lineWidth = 1;
    g.stroke();
    let tx = x;
    if (icon) {
      const ix = bx + padX + 7;
      const iy = by + boxH / 2;
      g.fillStyle = p.kind === 'police' ? '#4fa8e8' : p.kind === 'hospital' ? '#e8452c' : '#c9c2ad';
      roundRect(g, ix - 7, iy - 7, 14, 14, 3);
      g.fill();
      g.fillStyle = '#fff';
      g.font = '800 10px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(p.kind === 'police' ? 'P' : p.kind === 'hospital' ? '+' : '✈', ix, iy + 0.5);
      g.font = font;
      tx += 9;
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = big ? '#ffd21f' : '#f5f1e6';
    g.fillText(p.en, tx, by + boxH / 2 + 0.5);
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** The waypoint: a blue pin with its point on the spot. */
export function drawPin(g: CanvasRenderingContext2D, x: number, y: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#4fa8e8';
  g.strokeStyle = '#101010';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-3, -6, -9, -10, -9, -17);
  g.arc(0, -17, 9, Math.PI, 0);
  g.bezierCurveTo(9, -10, 3, -6, 0, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#101010';
  g.beginPath();
  g.arc(0, -17, 3.5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
