// Shows the sample people. ?view=front|back|faces|police
import * as THREE from 'three';
import { cast, setDetail } from './cast';

const W = 1920, H = 1080;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.domElement.style.cssText = 'width:100vw;height:auto';
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe8ea);
const hemi = new THREE.HemisphereLight(0xfafcff, 0xc2b2a2, 2.05), sun = new THREE.DirectionalLight(0xfff6ea, 2.15), rim = new THREE.DirectionalLight(0xa8c8ff, 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -3, near: 1, far: 20 });
sun.shadow.normalBias = 0.012;
sun.shadow.radius = 3;
scene.add(hemi, sun, sun.target, rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb9b4a8 }));
floor.receiveShadow = true;
scene.add(floor);
setDetail(Number(new URLSearchParams(location.search).get('detail') ?? 0.85));
const all = cast();
const root = new THREE.Group();
scene.add(root);
const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 60);

function show(ids: number[], gap: number, turn: number, eye: [number, number], from: number, twist = 0, at = 0): void {
  root.clear();
  ids.forEach((id, i) => {
    const g = all[id].group;
    g.position.set((i - (ids.length - 1) / 2) * gap, 0, 0);
    g.rotation.y = turn + twist * (i - (ids.length - 1) / 2);
    root.add(g);
  });
  cam.position.set(at, eye[0], from);
  cam.lookAt(at, eye[1], 0);
  sun.position.set(-3.2, 6, 5.2);
  rim.position.set(4, 4, -5);
  renderer.render(scene, cam);
}
/** The picture with names under the people. */
function shot(view: string, names: boolean, title: string): string {
  views[view]();
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, v = new THREE.Vector3();
  cv.width = W;
  cv.height = H;
  g.drawImage(renderer.domElement, 0, 0);
  g.textAlign = 'center';
  g.fillStyle = '#2b2622';
  const put = (text: string, x: number, y: number, z: number, size: number): void => { v.set(x, y, z).project(cam); g.font = `700 ${size}px "Baloo 2", "Segoe UI", sans-serif`; g.fillText(text, (v.x + 1) * W / 2, (1 - v.y) * H / 2); };
  if (names) root.children.forEach((c) => put(c.name, c.position.x, -0.17, 0, 28));
  g.font = '800 46px "Baloo 2", "Segoe UI", sans-serif';
  g.fillText(title, W / 2, 86);
  return cv.toDataURL('image/png');
}
const views: Record<string, () => void> = {
  front: () => show([0, 1, 2, 3, 4, 5, 6, 7], 0.86, 0, [1.25, 0.98], 9.6, -0.05),
  back: () => show([7, 6, 5, 4, 3, 2, 1, 0], 0.86, Math.PI, [1.25, 0.98], 9.6, -0.05),
  faces: () => show([0, 1, 2, 3], 0.62, 0.12, [1.7, 1.6], 3.5, -0.12),
  faces2: () => show([4, 5, 6, 7], 0.62, 0.12, [1.72, 1.66], 3.6, -0.12),
  police: () => show([5, 6, 7], 1.0, 0.25, [1.25, 1.0], 5.6, -0.25),
  policeback: () => show([7, 6, 5], 1.15, Math.PI - 0.3, [1.35, 1.0], 6.9, -0.1),
  duo: () => show([0, 2, 3], 1.0, 0.3, [1.25, 1.0], 5.6, -0.3),
  new: () => show([8, 9, 10, 11, 12, 13, 14, 15], 0.86, 0, [1.25, 0.98], 9.6, -0.05),
  newback: () => show([15, 14, 13, 12, 11, 10, 9, 8], 0.86, Math.PI, [1.25, 0.98], 9.6, -0.05),
  gang: () => show([13, 14, 15], 1.1, 0.25, [1.25, 1.0], 6.4, -0.25),
};
/** Two rows of eight on one sheet. */
function sheetOf(rows: string[], title: string): string {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, v = new THREE.Vector3(), top = 190, tall = 690;
  cv.width = W;
  cv.height = 110 + rows.length * tall;
  g.fillStyle = '#dfe8ea';
  g.fillRect(0, 0, cv.width, cv.height);
  g.textAlign = 'center';
  rows.forEach((name, i) => {
    views[name]();
    g.drawImage(renderer.domElement, 0, top, W, tall, 0, 110 + i * tall, W, tall);
    g.fillStyle = '#2b2622';
    g.font = '700 28px "Baloo 2", "Segoe UI", sans-serif';
    root.children.forEach((c) => { v.set(c.position.x, -0.17, 0).project(cam); g.fillText(c.name, (v.x + 1) * W / 2, (1 - v.y) * H / 2 - top + 110 + i * tall); });
  });
  g.font = '800 46px "Baloo 2", "Segoe UI", sans-serif';
  g.fillText(title, W / 2, 72);
  return cv.toDataURL('image/png');
}
/** Each head on its own, eight to a sheet. */
function portraits(ids: number[], title: string): string {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, cw = W / 4, ch = 500;
  cv.width = W;
  cv.height = 110 + ch * 2;
  g.fillStyle = '#dfe8ea';
  g.fillRect(0, 0, cv.width, cv.height);
  g.textAlign = 'center';
  ids.forEach((id, i) => {
    const q = all[id].group, k = q.scale.y, y = 1.66 * k + (k < 0.7 ? 0.05 : 0), x = (i % 4) * cw, t = 110 + Math.floor(i / 4) * ch;
    root.clear();
    q.position.set(0, 0, 0);
    q.rotation.y = i % 2 ? -0.28 : 0.28;
    root.add(q);
    cam.position.set(0, y + 0.08, 3.05);
    cam.lookAt(0, y - 0.04, 0);
    renderer.render(scene, cam);
    g.drawImage(renderer.domElement, (W - cw * 1.28) / 2, 150, cw * 1.28, ch * 1.28, x + 6, t, cw - 12, ch - 12);
    g.fillStyle = 'rgba(43,38,34,.78)';
    g.fillRect(x + 6, t + ch - 60, cw - 12, 48);
    g.fillStyle = '#fff';
    g.font = '700 28px "Baloo 2", "Segoe UI", sans-serif';
    g.fillText(all[id].person.name, x + cw / 2, t + ch - 26);
  });
  g.fillStyle = '#2b2622';
  g.font = '800 46px "Baloo 2", "Segoe UI", sans-serif';
  g.fillText(title, W / 2, 72);
  return cv.toDataURL('image/png');
}
Object.assign(window, { __views: views, __show: show, __shot: shot, __sheet: sheetOf, __faces: portraits, __tris: all.map((p) => [p.person.name, Math.round(p.person.mesh.geometry.index!.count / 3)]) });
views[new URLSearchParams(location.search).get('view') ?? 'front']();
