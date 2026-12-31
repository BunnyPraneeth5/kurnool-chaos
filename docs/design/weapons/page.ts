// The weapon samples: close up, in the hand, lying on the ground, and from 15 m away next to today's.
import * as THREE from 'three';
import { PICKUP_COLOUR } from '../../../src/combat/pickups';
import { WEAPONS } from '../../../src/combat/weapons';
import { Person, playerLook } from '../../../src/people/figure';
import type { Hold } from '../../../src/people/motion';
import { place, save, shots, take } from '../vehicles/stage';
import { arm, ARMS, self, shapeOf, shine, triangles, type ArmId } from './models';

/** In the hand the small things are drawn bigger, as today. */
const HAND: Partial<Record<ArmId, number>> = { slipper: 1.25, balloon: 1.35, tomato: 1.35, coconut: 1.15, grease: 1.15, karam: 1.25, cracker: 1.25, grenade: 1.25 };
/** Lying around: everything about as big as a person's arm is long, so a tomato is not lost on the road. */
const GROUND: Record<ArmId, number> = { bat: 1.35, lathi: 1.15, pistol: 2.6, shotgun: 1.3, rifle: 1.2, rocket: 1.05, slipper: 2.6, balloon: 3, tomato: 3.2, coconut: 2.9, grease: 2.7, karam: 2.7, cracker: 2.6, grenade: 3 };
const holdOf = (id: ArmId): Hold => (id === 'bat' ? 'bat' : id === 'lathi' ? 'stick' : id === 'pistol' || id === 'rocket' ? id : WEAPONS[id].kind === 'gun' ? 'long' : 'throw');
/** The glow says what kind it is: gold to hit with, blue guns, pink to throw. */
const KIND = { melee: 0xffc23a, gun: 0x25d3ff, throw: 0xff5fc0 } as const;

const softMap = ((): THREE.Texture => {
  const c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = c.height = 128;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 0.75], [0.45, 0.5], [0.68, 0.28], [0.74, 0.85], [0.8, 0.28], [1, 0]] as const) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
/** One lying around: it floats, leaning so that its long side shows, over a soft light on the ground. */
function lying(id: ArmId, turn = 0.5): THREE.Object3D {
  const all = new THREE.Group(), m = arm(id), box = new THREE.Box3(), long = id === 'lathi' || WEAPONS[id].kind !== 'throw';
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softMap, color: KIND[WEAPONS[id].kind], transparent: true, depthWrite: false, opacity: 0.85 }));
  glow.position.y = 0.03;
  m.scale.setScalar(GROUND[id]);
  // The bat shows its face, the slipper its top.
  if (long) m.rotation.set(-0.42, Math.PI / 2 - turn, id === 'bat' ? 1.35 : 0, 'YXZ');
  else m.rotation.set(id === 'slipper' ? -1 : id === 'cracker' ? -0.5 : 0, id === 'slipper' ? 2.5 : id === 'cracker' ? 0.9 : id === 'grenade' ? turn : 0, 0, 'YXZ');
  box.setFromObject(m);
  const mid = box.getCenter(new THREE.Vector3());
  m.position.set(-mid.x, 0.75 - mid.y, -mid.z);
  all.add(glow, m);
  return all;
}
function crate(id: ArmId, i: number): THREE.Object3D {
  const all = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshLambertMaterial({ color: PICKUP_COLOUR[id], emissive: 0x332200 }));
  m.position.y = 0.9;
  m.rotation.y = i * 1.3;
  m.castShadow = true;
  all.add(m);
  return all;
}
function holding(id: ArmId, moment: 'rest' | 'use' = 'rest'): THREE.Object3D {
  const p = new Person(playerLook(0x1f8f94), true), hold = holdOf(id), m = arm(id), doing = { speed: 0, hold };
  m.scale.setScalar(HAND[id] ?? 1);
  p.rig.right.item.add(m);
  for (let i = 0; i < 60; i++) p.motion.update(1 / 60, doing);
  if (moment === 'use' && WEAPONS[id].kind !== 'gun') { p.motion.hit('swing', -1); for (let i = 0; i < 7; i++) p.motion.update(1 / 60, doing); }
  p.mesh.castShadow = true;
  return p.mesh;
}
const NAME = (id: ArmId): string => WEAPONS[id].name;

for (const id of ARMS) {
  shapeOf(id).computeBoundingBox();
  const size = shapeOf(id).boundingBox!.getSize(new THREE.Vector3()), long = Math.max(size.x, size.y, size.z), thing = WEAPONS[id].kind === 'throw' && id !== 'slipper' && id !== 'cracker';
  const far = Math.max(long * (thing ? 3.5 : 1.95), 0.8);
  for (const [name, turn] of [['close-', 0.55], ['back-', Math.PI - 0.55]] as const) shots[name + id] = {
    eye: [0, 0.8 + far * 0.34, far], look: [0, 0.8, 0], size: far, fov: 27,
    put: () => {
      const all = new THREE.Group(), m = arm(id), mid = new THREE.Vector3();
      m.rotation.set(id === 'slipper' ? -0.75 : 0, id === 'slipper' ? (turn < 1 ? 2.4 : -0.8) : thing ? (turn < 1 ? (id === 'grenade' ? -1.15 : 0.08) : turn) : Math.PI / 2 - turn, id === 'bat' ? (turn < 1 ? 1.1 : -1.1) : 0, 'YXZ');
      new THREE.Box3().setFromObject(m).getCenter(mid);
      m.position.set(-mid.x, 0.8 - mid.y, -mid.z);
      return [all.add(m)];
    },
  };
  const big = id === 'lathi' || id === 'bat';
  shots[`hand-${id}`] = { eye: [-2.6, 1.75, 3.1], look: [-0.12, id === 'bat' ? 1 : id === 'lathi' ? 1.25 : 1.2, 0.15], size: 3, fov: big ? 30 : 24, put: () => [holding(id)] };
  shots[`use-${id}`] = { eye: [-3.4, 1.75, 2.9], look: [-0.1, 1.25, 0.25], size: 3, fov: 31, put: () => [holding(id, 'use')] };
  shots[`ground-${id}`] = { eye: [0, 1.9, 4.2], look: [0, 0.62, 0], size: 3, fov: 27, put: () => [lying(id)] };
}
/** As a player sees them: the game's own camera (58 degrees) 15 m away, seven at a time. */
const GAME_FOV = 58;
for (const [n, from] of [['a', 0], ['b', 7]] as const) for (const [kind, make] of [['new-', lying], ['today-', crate]] as const) shots[kind + n] = {
  eye: [0, 3.2, 15], look: [0, 1.2, 0], size: 16, fov: GAME_FOV, street: true,
  put: () => ARMS.slice(from, from + 7).map((id, i) => place(make(id, kind === 'today-' ? i : 0.35), (i - 3) * 2.1, 0)),
};
/** The long ones at the back. */
const ROWS: ArmId[][] = [['bat', 'lathi', 'shotgun', 'rifle', 'rocket'], ['pistol', 'balloon', 'coconut', 'karam', 'slipper'], ['tomato', 'grease', 'cracker', 'grenade']];
shots.all = { eye: [0, 3.1, 7.4], look: [0, 0.72, -0.35], size: 6, fov: 31, put: () => ROWS.flatMap((row, j) => row.map((id, i) => place(lying(id, 0.3), (i - (row.length - 1) / 2) * [1.75, 1.6, 1.45][j], [-3, -0.75, 1.1][j]))) };

const night = (on: boolean): void => { shine.value = on ? 1.6 : 0.35; self.value = on ? 0.3 : 0; };
/** The middle strip of a wide picture from far away, as it is on the screen and three times as big. */
function strip(names: [string, string][], title: string): HTMLCanvasElement {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, w = 1920, cutW = 1120, cutH = 200, h = (w * cutH) / cutW;
  cv.width = w;
  cv.height = 90 + names.length * h;
  g.fillStyle = '#181c24';
  g.fillRect(0, 0, w, cv.height);
  names.forEach(([name, label], i) => {
    take(name);
    g.drawImage(document.querySelector('canvas')!, (1920 - cutW) / 2, 480, cutW, cutH, 0, 90 + i * h + 3, w, h - 6);
    g.fillStyle = 'rgba(24,28,36,.8)';
    g.fillRect(0, 90 + i * h + 3, 210, 46);
    g.fillStyle = '#fff';
    g.font = '700 26px "Baloo 2", "Segoe UI", sans-serif';
    g.fillText(label, 18, 90 + i * h + 36);
  });
  g.font = '800 42px "Baloo 2", "Segoe UI", sans-serif';
  g.fillText(title, 34, 60);
  return cv;
}
/** Pictures side by side, the name under each. */
function sheet(cells: [string, string][], cols: number, title: string, high = 320, dark = false): HTMLCanvasElement {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, cw = 1920 / cols, line = cells[0][1] ? 46 : 0, ch = high + line, cut = Math.min(1920, (1080 * cw) / high);
  cv.width = 1920;
  cv.height = 90 + Math.ceil(cells.length / cols) * ch;
  g.fillStyle = '#181c24';
  g.fillRect(0, 0, 1920, cv.height);
  g.fillStyle = '#fff';
  cells.forEach(([name, label], i) => {
    take(name, dark);
    const x = (i % cols) * cw, y = 90 + Math.floor(i / cols) * ch;
    g.drawImage(document.querySelector('canvas')!, (1920 - cut) / 2, 0, cut, 1080, x + 3, y, cw - 6, high);
    g.textAlign = 'center';
    g.font = '700 26px "Baloo 2", "Segoe UI", sans-serif';
    g.fillText(label, x + cw / 2, y + high + 32);
  });
  g.textAlign = 'left';
  g.font = '800 42px "Baloo 2", "Segoe UI", sans-serif';
  g.fillText(title, 34, 60);
  return cv;
}
const cells = (way: string): [string, string][] => ARMS.map((id) => [way + id, NAME(id)]);
const SHEETS: Record<string, () => HTMLCanvasElement> = {
  '1-close-up': () => sheet(cells('close-'), 5, 'All 14 weapons, close up (samples, not in the game)'),
  '2-in-the-hand': () => sheet(cells('hand-'), 5, 'In the hand (samples, not in the game)'),
  '3-on-the-ground': () => sheet(cells('ground-'), 5, 'Lying around: gold to hit with, blue guns, pink to throw'),
  '4-from-15-m': () => strip([['today-a', 'Today'], ['new-a', 'New'], ['today-b', 'Today'], ['new-b', 'New']], 'From 15 m away, zoomed in: today and new'),
  '5-at-night': () => { night(true); const cv = sheet([['all', '']], 1, 'Lying around at night', 1080, true); night(false); return cv; },
  back: () => sheet(cells('back-'), 5, 'The other side'),
  use: () => sheet(cells('use-'), 5, 'In use'),
};
const draw = (name: string): HTMLCanvasElement => { if (!SHEETS[name]) throw new Error(`No sheet called ${name}`); return SHEETS[name](); };
Object.assign(window, { __take: take, __sheet: draw, __save: (name: string) => save(draw(name), name), __triangles: () => Object.fromEntries(ARMS.map((id) => [id, triangles(id)])) });
take('all');
