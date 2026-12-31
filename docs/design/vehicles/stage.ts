// The stage for the sample pictures: sun, night lamps, a street, and sheets with a title.
import * as THREE from 'three';
import { lampsAtNight } from '../police/kit';
import { detail } from '../../../src/people/shapes';

const W = 1920, H = 1080;
detail.k = 0.8;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.domElement.style.cssText = 'width:100vw;height:auto';
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), root = new THREE.Group(), lights = new THREE.Group(), cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xf4f8ff, 0xc2b2a2, 1.9), sun = new THREE.DirectionalLight(0xfff3e0, 2.5), rim = new THREE.DirectionalLight(0xa8c8ff, 0.8);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.03;
rim.position.set(6, 5, -8);
scene.add(root, lights, hemi, sun, sun.target, rim);
const flat = (tint: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color: tint });

function setSun(size: number, at: THREE.Vector3): void {
  sun.position.copy(at).add(new THREE.Vector3(-0.55, 1, 0.75).multiplyScalar(size * 1.6));
  sun.target.position.copy(at);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: size * 5 });
  sun.shadow.camera.updateProjectionMatrix();
}
/** A round soft glow that shines through the dark. */
const glowMap = ((): THREE.Texture => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const GLOW: Record<string, [number, number]> = { red: [0xff2530, 1.5], blue: [0x2f78ff, 1.5], head: [0xfff0c8, 1.3], tail: [0xff2a20, 0.6], amber: [0xffa020, 0.5], inside: [0xff3a30, 1.6] };
function mood(night: boolean, size: number, at: THREE.Vector3): void {
  lampsAtNight(night);
  scene.background = new THREE.Color(night ? 0x141a2e : 0xcfe2ea);
  scene.fog = night ? new THREE.Fog(0x141a2e, size * 3, size * 9) : null;
  hemi.intensity = night ? 0.42 : 1.9;
  hemi.color.setHex(night ? 0x8fa6e0 : 0xf4f8ff);
  sun.intensity = night ? 0.45 : 2.5;
  sun.color.setHex(night ? 0xa9bcff : 0xfff3e0);
  rim.intensity = night ? 0.5 : 0.8;
  setSun(size, at);
  lights.clear();
  if (!night) return;
  root.updateMatrixWorld(true);
  let n = 0;
  root.traverse((o) => {
    for (const g of (o.userData.glows ?? []) as { at: THREE.Vector3; kind: string }[]) {
      const [tint, big] = GLOW[g.kind], p = g.at.clone().applyMatrix4(o.matrixWorld), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: tint, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      s.position.copy(p).addScaledVector(cam.position.clone().sub(p).normalize(), 0.25);
      s.scale.setScalar(big);
      lights.add(s);
      if ((g.kind === 'red' || g.kind === 'blue') && g.at.y > 1.2 && n < 8) { n++; const l = new THREE.PointLight(tint, 26, 14, 1.6); l.position.copy(p).add(new THREE.Vector3(0, 0.5, 0)); lights.add(l); }
      if (g.kind === 'head' && n < 12) { n++; const l = new THREE.SpotLight(0xfff0c8, 60, 22, 0.42, 0.7, 1.3); l.position.copy(p); l.target.position.copy(new THREE.Vector3(g.at.x, 0, g.at.z + 9).applyMatrix4(o.matrixWorld)); lights.add(l, l.target); }
    }
  });
}

/** A piece of road running from left to right, with footpaths and plain houses behind. */
function street(back = -7.5, front = 7): THREE.Group {
  const g = new THREE.Group(), add = (w: number, h: number, d: number, tint: number, x: number, y: number, z: number): void => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(tint)); m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = h > 1; g.add(m); };
  add(120, 0.1, front - back, 0x6a6c72, 0, -0.05, (front + back) / 2);
  add(120, 0.24, 4, 0xbdb4a5, 0, 0.07, back - 2);
  add(120, 0.24, 60, 0xbdb4a5, 0, 0.07, front + 30);
  for (let x = -60; x < 60; x += 1.2) add(1.2, 0.26, 0.2, Math.round(x / 1.2) % 2 ? 0xf0c63a : 0x2a2b2f, x, 0.08, back);
  for (let x = -58; x < 60; x += 4.4) add(2.2, 0.02, 0.14, 0xf2f0e8, x, 0.005, (front + back) / 2);
  const tints = [0xe9d8b4, 0xd9b79a, 0xc9d8d4, 0xefd9c6, 0xd8cfe0, 0xe8dcae];
  for (let i = -6; i < 7; i++) { const h = 5 + ((i * 37 + 90) % 5); add(8.4, h, 8, tints[(i + 12) % 6], i * 8.8, h / 2, back - 8.4); for (let y = 2; y < h - 1; y += 2.9) for (const q of [-2.6, 0, 2.6]) add(1.3, 1.2, 0.1, 0x55707c, i * 8.8 + q, y + 0.2, back - 4.38); add(8.7, 0.3, 8.3, 0xf3ecdd, i * 8.8, h, back - 8.4); }
  return g;
}
export const place = <T extends THREE.Object3D>(o: T, x: number, z: number, turn = 0): T => { o.position.set(x, 0, z); o.rotation.y = turn; return o; };

export interface Shot { eye: [number, number, number]; look: [number, number, number]; size: number; fov?: number; street?: boolean; put: () => THREE.Object3D[] }
export const shots: Record<string, Shot> = {};

export function take(name: string, night = false): void {
  const s = shots[name];
  if (!s) throw new Error(`No view called ${name}`);
  root.clear();
  if (s.street) root.add(street());
  else { const f = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), flat(0xb9b4a8)); f.receiveShadow = true; root.add(f); }
  root.add(...s.put());
  cam.fov = s.fov ?? 28;
  cam.position.set(...s.eye);
  cam.lookAt(...s.look);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  mood(night, s.size, new THREE.Vector3(...s.look));
  renderer.render(scene, cam);
}
const FONT = '"Baloo 2", "Segoe UI", sans-serif';
/** The picture with a title strip. */
export function shot(name: string, title: string, sub = '', night = false): HTMLCanvasElement {
  take(name, night);
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!;
  cv.width = W; cv.height = H;
  g.drawImage(renderer.domElement, 0, 0);
  if (title) { g.fillStyle = 'rgba(24,28,36,.82)'; g.fillRect(0, 0, W, 92); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 46px ${FONT}`; g.fillText(title, 40, 62); g.textAlign = 'right'; g.font = `600 30px ${FONT}`; g.fillText(sub, W - 40, 58); }
  return cv;
}
export function sheet(cells: [string, string, boolean?][], cols: number, title: string, cut = 1): HTMLCanvasElement {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, cw = W / cols, ch = (cw * H) / W * cut, rows = Math.ceil(cells.length / cols);
  cv.width = W; cv.height = 90 + rows * ch;
  g.fillStyle = '#181c24'; g.fillRect(0, 0, cv.width, cv.height);
  cells.forEach(([name, label, night], i) => {
    take(name, night);
    const x = (i % cols) * cw, y = 90 + Math.floor(i / cols) * ch, sh = H * cut;
    g.drawImage(renderer.domElement, 0, (H - sh) / 2, W, sh, x + 3, y + 3, cw - 6, ch - 6);
    if (label) { g.fillStyle = 'rgba(24,28,36,.8)'; g.fillRect(x + 3, y + ch - 47, cw - 6, 44); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 25px ${FONT}`; g.fillText(label, x + cw / 2, y + ch - 16); }
  });
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `800 42px ${FONT}`; g.fillText(title, 34, 60);
  return cv;
}
export const save = (cv: HTMLCanvasElement, name: string): Promise<string> => fetch(`http://127.0.0.1:5199/${name}`, { method: 'POST', body: cv.toDataURL('image/jpeg', 0.88) }).then((r) => r.text());
