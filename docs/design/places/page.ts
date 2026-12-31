// Pictures of one public building from src/civic, on flat ground. ?id=general&view=front (front, left, right, back, top, door, night)
// In the console: await shoot('general', 'front') saves docs/design/places/pictures/general-front.jpg with the picture saver.
import * as THREE from 'three';
import { civicShapes } from '../../../src/civic/plans';
import { PLACES, type CivicId } from '../../../src/civic/sites';
import { Terrain, setTerrain } from '../../../src/map/terrain';
import { surface } from '../../../src/world/surfaces';

const W = 1600, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.domElement.style.cssText = 'width:100vw;height:auto';
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(renderer.domElement);

// Flat ground: the real slopes are only in the game.
setTerrain(new Terrain({ file: 'flat', x0: -600, z0: -600, cell: 600, w: 3, h: 3, ref: 0 }, new Int16Array(9)));

async function shoot(id: CivicId, view: string, save = true): Promise<string> {
  const p = PLACES.find((q) => q.id === id);
  if (!p) throw new Error(`No building called ${id}`);
  const [w, d] = p.plot, night = view === 'night', scene = new THREE.Scene(), R = Math.hypot(w, d) / 2;
  const { plan, sheet } = civicShapes({ id: p.id, group: p.group, name: p.name, x: 0, z: 0, a: 0, plot: [w, d] });
  scene.background = new THREE.Color(night ? 0x1a2140 : 0xbfdcec);
  scene.add(new THREE.HemisphereLight(night ? 0x5a6aa8 : 0xf4f8ff, night ? 0x2a2434 : 0xb8a68e, night ? 1.1 : 1.8));
  const sun = new THREE.DirectionalLight(night ? 0x8fa4e0 : 0xfff0d8, night ? 0.5 : 2.6);
  sun.position.set(-R * 1.1, R * 1.6, R * 1.2 - d / 2);
  sun.target.position.set(0, 0, -d / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -R * 1.3, right: R * 1.3, top: R * 1.3, bottom: -R * 1.3, near: 1, far: R * 6 });
  scene.add(sun, sun.target);
  const paint = surface(new THREE.MeshLambertMaterial({ vertexColors: true }), 'wall');
  const glass = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0x4a7488, emissive: 0xffc36b, emissiveIntensity: night ? 0.8 : 0 });
  const board = new THREE.MeshBasicMaterial({ vertexColors: true, map: sheet.texture() });
  for (const k of [plan.house, plan.yard]) for (const [g, m] of [[k.body(), paint], [k.boards(), board], [k.panes(), glass]] as const) if (g) {
    const q = new THREE.Mesh(g, m);
    q.castShadow = q.receiveShadow = true;
    scene.add(q);
  }
  const flat = (x: number, z: number, a: number, b: number, y: number, c: number): void => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(a, b).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: c }));
    q.position.set(x, y, z);
    q.receiveShadow = true;
    scene.add(q);
  };
  flat(0, -d / 2, w * 5, d * 7, -0.06, 0x8fae6a);
  flat(0, -d / 2, w, d, 0, p.group === 'school' ? 0xb99a72 : p.group === 'office' ? 0xb7ab95 : 0xb9b4aa);
  flat(0, 7, w * 5, 8, -0.02, 0x55565c);
  // Somebody 1.75 m tall stands at the gate, for the size.
  const one = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.19, 4, 10), new THREE.MeshLambertMaterial({ color: 0xe04a3a }));
  one.position.set(2, 0.88, 1.6);
  scene.add(one);
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 2000), s = R * 2.1;
  const from: Record<string, [number, number, number]> = { front: [s * 0.35, s * 0.42, s * 0.95], left: [s * 1.05, s * 0.45, s * 0.35], right: [-s * 1.05, s * 0.45, s * 0.35], back: [s * 0.4, s * 0.55, -s * 1.15], top: [0.01, s * 1.5, 0.02], door: [4, 2.6, 13], night: [s * 0.35, s * 0.35, s * 0.95] };
  const [x, y, z] = from[view] ?? from.front;
  cam.position.set(x, y, z + (view === 'door' ? 0 : -d / 2));
  cam.lookAt(0, view === 'door' ? 4 : 3, -d / 2);
  renderer.toneMappingExposure = night ? 1.3 : 0.95;
  renderer.render(scene, cam);
  const n = renderer.info.render.triangles;
  if (save) {
    const r = await fetch(`http://localhost:5199/${id.toLowerCase()}-${view}`, { method: 'POST', body: renderer.domElement.toDataURL('image/jpeg', 0.86) });
    if (!r.ok) throw new Error(`Picture not saved: ${r.status}`);
  }
  return `${id} ${view}: ${n} triangles with the ground`;
}
Object.assign(window, { shoot });
const q = new URLSearchParams(location.search);
void shoot((q.get('id') ?? 'general') as CivicId, q.get('view') ?? 'front', false);
