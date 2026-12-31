// Test page: one row of pictures for everything a person does in the game. ?from=x,y,z moves the camera.
import * as THREE from 'three';
import { HIP_Y } from '../../../src/people/rig';
import { Person, playerLook, seated, type Look, type SeatPose } from '../../../src/people/figure';
import type { Doing } from '../../../src/people/motion';
import { setDetail } from './cast';

const q = new URLSearchParams(location.search), CW = 240, CH = 300, N = 8;
setDetail(0.6);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(CW, CH);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, CW / CH, 0.1, 50), sun = new THREE.DirectionalLight(0xfff6ea, 2.15);
scene.background = new THREE.Color(0xcfe3ea);
sun.position.set(3, 6, 4);
scene.add(new THREE.HemisphereLight(0xfafcff, 0xc2b2a2, 2.05), sun, new THREE.GridHelper(20, 40, 0x8a8275, 0xb5ad9d));
const [cx, cy, cz] = (q.get('from') ?? '3.4,1.5,3.2').split(',').map(Number);
cam.position.set(cx, cy, cz);
cam.lookAt(0, 0.95, 0);
type Row = [string, Doing, ('hit' | 'kick' | 'none')?, Look?];
const me = playerLook(0x1f8f94), gun = (hold: Doing['hold'], speed = 0): Doing => ({ speed, hold });
const rows: Row[] = [
  ['stand', { speed: 0 }], ['walk 5', { speed: 5 }], ['run 9', { speed: 9 }], ['back', { speed: -2.5 }], ['crouch', { speed: 0, crouched: true }], ['crouch walk', { speed: 2, crouched: true }], ['air', { speed: 5, air: true }], ['roll', { speed: 10, limp: 'roll' }], ['fly', { speed: 0, limp: 'fly' }], ['lie', { speed: 0, limp: 'lie' }],
  ['wave', { speed: 0, emote: 'wave' }], ['dance', { speed: 0, emote: 'dance' }], ['point', { speed: 0, emote: 'point' }], ['namaste', { speed: 0, emote: 'namaste' }],
  ['punch', { speed: 0 }, 'hit'], ['kick', { speed: 0 }, 'kick'], ['punch, running', { speed: 9 }, 'hit'], ['bat', gun('bat')], ['bat swing', gun('bat'), 'hit'], ['bat run', gun('bat', 9)], ['lathi', gun('stick')], ['lathi swing', gun('stick'), 'hit'],
  ['pistol', gun('pistol')], ['pistol run', gun('pistol', 9)], ['shotgun', gun('long')], ['shotgun run', gun('long', 9)], ['rocket', gun('rocket')], ['throw', gun('throw'), 'hit'],
  ['constable pistol', gun('pistol'), 'none', { who: 'constable', dress: { armed: true } }], ['inspector pistol run', gun('pistol', 5), 'none', { who: 'inspector', dress: { armed: true } }], ['gang shotgun', gun('long'), 'none', { who: 'gangMan', dress: { armed: true } }], ['boss shotgun', gun('long'), 'none', { who: 'boss', dress: { armed: true } }], ['black team', gun('long', 5), 'none', { who: 'commando', dress: { armed: true } }],
];
const pick = q.get('rows')?.split(','), list = pick ? rows.filter((r) => pick.includes(r[0])) : rows, sit = !pick || pick.includes('sit');
const out = document.createElement('canvas'), g = out.getContext('2d')!;
out.width = CW * N;
out.height = CH * (list.length + (sit ? 2 : 0));
document.body.append(out);
g.font = '700 22px sans-serif';
g.fillStyle = '#1f1b16';
const metal = new THREE.MeshLambertMaterial({ color: 0x3a4350 }), LONG: Partial<Record<NonNullable<Doing['hold']>, [number, number, number]>> = { pistol: [0.05, 0.3, 0.1], bat: [0.1, 0.8, 0.35], stick: [0.05, 1.5, 0.45], long: [0.07, 0.95, 0.2], rocket: [0.16, 1.1, 0.25], throw: [0.2, 0.2, 0.06] };
list.forEach(([name, doing, act = 'none', look = me], j) => {
  const p = new Person(look, true), long = LONG[doing.hold ?? 'none'];
  if (long) { const w = new THREE.Mesh(new THREE.BoxGeometry(long[0], long[0], long[1]), metal); w.position.z = long[2]; p.rig.right.item.add(w); }
  scene.add(p.mesh);
  if (doing.limp === 'lie') { p.mesh.rotation.x = -Math.PI / 2; p.mesh.position.set(0, 0.2, HIP_Y); }
  for (let i = 0; i < 60; i++) p.motion.update(1 / 60, doing);
  if (act === 'hit') p.motion.hit(doing.hold && doing.hold !== 'none' ? 'swing' : 'punch', -1);
  if (act === 'kick') p.motion.hit('kick', -1);
  for (let i = 0; i < N; i++) {
    renderer.render(scene, cam);
    g.drawImage(renderer.domElement, i * CW, j * CH, CW - 2, CH - 2);
    for (let f = 0; f < 4; f++) p.motion.update(1 / 60, doing);
  }
  g.fillText(name, 8, j * CH + 24);
  scene.remove(p.mesh);
});
if (sit) (['driver', 'pillion', 'cabin', 'low cabin'] as SeatPose[]).forEach((pose, i) => [me, { who: 'student' } as Look].forEach((look, k) => {
  const m = seated(look, pose);
  m.position.y = 0.6;
  scene.add(m);
  renderer.render(scene, cam);
  g.drawImage(renderer.domElement, (i * 2 + k) * CW, list.length * CH, CW - 2, CH - 2);
  g.fillText(pose, (i * 2 + k) * CW + 8, list.length * CH + 24);
  scene.remove(m);
}));
Object.assign(window, { __moves: out });
