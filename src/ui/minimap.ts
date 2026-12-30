import * as THREE from 'three';
import type { MapData } from '../map/types';
import { FullMap, drawPin } from './fullmap';
import { CIRCLE, DEPTH, HALF, villaAt } from '../map/villas';
import { A0, A3, B0, B3, HALF_A, HALF_B, palaceAt } from '../map/palace';
import { buildPlaces, type Place } from './places';
import { routeLeft, strokeOffRoad, strokeRoute } from './routeMap';
import { WayFinder, distText } from './wayTo';
import type { RoadGraph } from '../ai/graph';
import type { RouteLine } from '../modes/types';

// Minimap (TASKS 5.4), ported from the demo: the real roads, water and landmarks drawn once
// into a big picture, then a turning window of it around you each frame (what is ahead of the
// camera is up). Cops are red dots, friends dots in their colour, a game target a gold ring.
// Tap it (or press M) to open the full city map with place names (Bunny 2026-12-05); a
// waypoint set there and the game target show at the edge when they are off the minimap.

const M_PER_PX = 6; // the pre-drawn city picture
const SIZE = 132; // css px until the page sets another size (laptops draw it bigger)
const CLOSE_M = 900; // metres across, close up

export interface MapDot {
  x: number;
  z: number;
  colour: string;
  /** F.8: on a rampage (3 knock-downs in a row): a pulsing red ring on everyone's map */
  rampage?: boolean;
}

function el<T extends HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw new Error(`#${id} missing from index.html`);
  return e as T;
}

export class Minimap {
  private readonly canvas = el<HTMLCanvasElement>('minimap');
  private readonly g: CanvasRenderingContext2D;
  /** The whole city, drawn once. */
  readonly city: HTMLCanvasElement;
  private readonly dpr = Math.min(2, window.devicePixelRatio || 1);
  private readonly fwd = new THREE.Vector3();
  readonly places: Place[];
  readonly full: FullMap;
  private readonly caption = document.createElement('div');
  /** Friends (set by the room code). */
  friends: MapDot[] = [];
  /** Current game target, if any. */
  target: { x: number; z: number } | null = null;
  /** The boss's SUV while we are after it (task A.7a): goes before any other target. */
  chase: { x: number; z: number } | null = null;
  /** The race's way, if one is on for us. */
  route: RouteLine | null = null;
  /** Weapon pickups (task M.9): small diamonds in their colour. */
  pickups: MapDot[] = [];

  constructor(
    private readonly map: MapData,
    private readonly camera: THREE.Camera,
    graph: RoadGraph,
  ) {
    const g = this.canvas.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the minimap');
    this.g = g;
    this.canvas.width = this.canvas.height = SIZE * this.dpr;
    this.city = this.drawCity();
    this.places = buildPlaces(map);
    this.full = new FullMap(map, this.city, this.places, new WayFinder(graph));
    const box = el('mapbox');
    box.hidden = false;
    this.caption.id = 'wpdist';
    this.caption.hidden = true;
    box.append(this.caption);
    this.canvas.setAttribute('role', 'button');
    this.canvas.setAttribute('aria-label', 'Open the city map (M)');
    this.canvas.title = 'City map (M)';
    this.canvas.addEventListener('pointerdown', (e) => e.preventDefault());
    this.canvas.addEventListener('click', () => this.full.open());
  }

  setVisible(on: boolean): void {
    const box = el('mapbox');
    if (box.classList.contains('nomap') === on) box.classList.toggle('nomap', !on);
  }

  private drawCity(): HTMLCanvasElement {
    const b = this.map.bounds;
    const c = document.createElement('canvas');
    c.width = Math.ceil((b.maxX - b.minX) / M_PER_PX);
    c.height = Math.ceil((b.maxZ - b.minZ) / M_PER_PX);
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the minimap');
    const px = (x: number): number => (x - b.minX) / M_PER_PX;
    const pz = (z: number): number => (z - b.minZ) / M_PER_PX;
    g.fillStyle = '#161616';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#22452f';
    for (const p of this.map.parks) {
      g.beginPath();
      p.pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
      g.fill();
    }
    g.fillStyle = '#1f4f78';
    for (const w of this.map.water) {
      g.beginPath();
      for (const ring of [w.pts, ...(w.holes ?? [])]) {
        ring.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
        g.closePath();
      }
      g.fill('evenodd');
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // Small roads first, main roads on top and lighter.
    const order = [...this.map.roads].sort((a, b2) => a.width - b2.width);
    for (const r of order) {
      g.strokeStyle = r.width >= 11 ? '#ffd21f' : r.width >= 9 ? '#8a8270' : '#4a4a4a';
      g.lineWidth = Math.max(1, r.width / M_PER_PX + (r.width >= 11 ? 1 : 0));
      g.beginPath();
      r.pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), pz(z)) : g.moveTo(px(x), pz(z))));
      g.stroke();
    }
    if (this.map.villas) {
      // The villas: the garden inside its wall, the avenue and the circle.
      const at = (u: number, v: number): [number, number] => {
        const [x, z] = villaAt(this.map, u, v);
        return [px(x), pz(z)];
      };
      const [x0, z0] = at(0, -HALF);
      g.fillStyle = '#22452f';
      g.fillRect(x0, z0, DEPTH / M_PER_PX, (HALF * 2) / M_PER_PX);
      g.strokeStyle = '#8a8270';
      g.lineWidth = 1;
      g.strokeRect(x0, z0, DEPTH / M_PER_PX, (HALF * 2) / M_PER_PX);
      g.lineWidth = 8 / M_PER_PX;
      g.beginPath();
      g.moveTo(...at(-20, 0));
      g.lineTo(...at(CIRCLE.u, 0));
      g.stroke();
    }
    if (this.map.palace) {
      // The boss's palace: the yard inside its walls and the house.
      const box = (a0: number, a1: number, b0: number, b1: number): void => {
        g.beginPath();
        [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].forEach(([a, b], i) => {
          const [x, z] = palaceAt(this.map, a, b);
          if (i) g.lineTo(px(x), pz(z));
          else g.moveTo(px(x), pz(z));
        });
        g.closePath();
        g.fill();
        g.stroke();
      };
      g.lineWidth = 1;
      g.strokeStyle = '#e0b64c';
      g.fillStyle = '#5a4630';
      box(-HALF_A, HALF_A, -HALF_B, HALF_B);
      g.fillStyle = '#7c2d28';
      box(A0, A3, B0, B3);
    }
    return c;
  }

  /** `heading`: your vehicle's, when you drive one. */
  draw(x: number, z: number, cops: readonly { x: number; z: number }[], foot: boolean, heading?: number): void {
    this.camera.getWorldDirection(this.fwd);
    const yaw = Math.atan2(this.fwd.x, this.fwd.z); // forward = (sin, cos)
    this.full.update({ x, z, yaw, cops, friends: this.friends, pickups: this.pickups, target: this.chase ?? this.target, route: this.route, foot, facing: heading ?? yaw });
    const wp = this.full.waypoint;
    const way = this.full.guide;
    const capText = wp ? distText(way ? way.left : Math.hypot(wp.x - x, wp.z - z)) : '';
    if (this.caption.textContent !== capText) {
      this.caption.textContent = capText;
      this.caption.hidden = !capText;
    }
    if (el('mapbox').classList.contains('nomap')) return;
    const g = this.g;
    // Match the drawn size to the css size, so a bigger radar stays sharp.
    const css = Math.round(this.canvas.clientWidth) || SIZE;
    if (this.canvas.width !== Math.round(css * this.dpr)) this.canvas.width = this.canvas.height = Math.round(css * this.dpr);
    const S = this.canvas.width;
    const b = this.map.bounds;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#161616';
    g.fillRect(0, 0, S, S);

    // World metres -> canvas px, centred on us; what is ahead points up.
    const k = S / CLOSE_M;
    const cx = x;
    const cz = z;
    const rot = yaw + Math.PI;

    g.translate(S / 2, S / 2);
    g.rotate(rot);
    const toX = (wx: number): number => (wx - cx) * k;
    const toZ = (wz: number): number => (wz - cz) * k;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.city, toX(b.minX), toZ(b.minZ), (b.maxX - b.minX) * k, (b.maxZ - b.minZ) * k);

    const dot = (wx: number, wz: number, r: number, fill: string): void => {
      g.fillStyle = fill;
      g.beginPath();
      g.arc(toX(wx), toZ(wz), r * this.dpr, 0, Math.PI * 2);
      g.fill();
    };
    if (this.route) strokeRoute(g, routeLeft(this.route), (wx, wz) => [toX(wx), toZ(wz)], 4 * this.dpr);
    else if (way && wp) {
      const line = way.rest, end = line[line.length - 1];
      strokeOffRoad(g, [toX(x), toZ(z)], [toX(line[0][0]), toZ(line[0][1])], 3 * this.dpr);
      strokeOffRoad(g, [toX(end[0]), toZ(end[1])], [toX(wp.x), toZ(wp.z)], 3 * this.dpr);
      strokeRoute(g, line, (wx, wz) => [toX(wx), toZ(wz)], 4 * this.dpr);
    }
    // Landmarks: a small square and a short name, upright.
    g.font = `600 ${9 * this.dpr}px system-ui, sans-serif`;
    g.textAlign = 'center';
    for (const l of this.map.landmarks) {
      if (l.id === 'river') continue;
      const lx = toX(l.x), lz = toZ(l.z);
      g.fillStyle = '#ffd21f';
      g.fillRect(lx - 2.5 * this.dpr, lz - 2.5 * this.dpr, 5 * this.dpr, 5 * this.dpr);
      g.save();
      g.translate(lx, lz);
      g.rotate(-rot);
      g.fillStyle = '#f5f1e6';
      g.fillText(l.nameEn, 0, -5 * this.dpr);
      g.restore();
    }
    for (const p of this.map.cityPlaces ?? []) {
      const fill = p.kind === 'transit' ? '#69bfff' : p.kind === 'park' || p.kind === 'sport' ? '#88c27e' : '#e8c981';
      dot(p.x, p.z, 2.5, fill);
    }
    for (const s of this.map.busStops ?? []) dot(s.x, s.z, 2, '#69bfff');
    // Target and waypoint: on the map, or pinned to the rim pointing the way.
    const edge = (wx: number, wz: number): [number, number, boolean] => {
      const dx = toX(wx), dz = toZ(wz);
      const sx = dx * Math.cos(rot) - dz * Math.sin(rot);
      const sz = dx * Math.sin(rot) + dz * Math.cos(rot);
      const lim = S / 2 - 12 * this.dpr;
      const len = Math.hypot(sx, sz);
      if (len <= lim) return [dx, dz, false];
      const f = lim / len;
      // back to the rotated frame
      const ex = sx * f, ez = sz * f;
      return [ex * Math.cos(-rot) - ez * Math.sin(-rot), ex * Math.sin(-rot) + ez * Math.cos(-rot), true];
    };
    const goal = this.chase ?? this.target;
    if (goal) {
      const [tx, tz, out] = edge(goal.x, goal.z);
      g.strokeStyle = '#ffd21f';
      g.lineWidth = 2.5 * this.dpr;
      g.beginPath();
      g.arc(tx, tz, (out ? 5 : 6) * this.dpr, 0, Math.PI * 2);
      g.stroke();
      if (out) {
        g.fillStyle = '#ffd21f';
        g.fill();
      }
    }
    if (this.full.waypoint) {
      const [wx, wz] = edge(this.full.waypoint.x, this.full.waypoint.z);
      g.save();
      g.translate(wx, wz);
      g.rotate(-rot);
      drawPin(g, 0, 7 * this.dpr, 0.75 * this.dpr);
      g.restore();
    }
    for (const p of this.pickups) {
      const px = toX(p.x), pz = toZ(p.z), r = 3 * this.dpr;
      g.fillStyle = p.colour;
      g.beginPath();
      g.moveTo(px, pz - r);
      g.lineTo(px + r, pz);
      g.lineTo(px, pz + r);
      g.lineTo(px - r, pz);
      g.closePath();
      g.fill();
    }
    for (const f of this.friends) {
      if (f.rampage) {
        g.strokeStyle = '#ff3b2f';
        g.lineWidth = 2.5 * this.dpr;
        g.beginPath();
        g.arc(toX(f.x), toZ(f.z), (7 + 2 * Math.sin(performance.now() / 160)) * this.dpr, 0, Math.PI * 2);
        g.stroke();
      }
      dot(f.x, f.z, 3.5, f.colour);
    }
    for (const c of cops) dot(c.x, c.z, 3.5, '#e8452c');

    // Us: an arrow pointing the way the camera looks.
    g.translate(toX(x), toZ(z));
    g.rotate(-yaw + Math.PI);
    const s = this.dpr;
    g.fillStyle = '#f5f1e6';
    g.strokeStyle = '#1d1800';
    g.lineWidth = 2 * s;
    g.beginPath();
    g.moveTo(0, -9 * s);
    g.lineTo(6 * s, 7 * s);
    g.lineTo(0, 3 * s);
    g.lineTo(-6 * s, 7 * s);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
