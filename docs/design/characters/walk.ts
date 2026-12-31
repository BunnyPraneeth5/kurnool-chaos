// Test page: the game's 16 people stand, walk, run and hit.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HIT_AT, HIT_TIME, cast, setDetail, type Act, type Actor } from './cast';

const q = new URLSearchParams(location.search);
setDetail(Number(q.get('detail') ?? 0.7));
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: q.has('film') });
renderer.setPixelRatio(q.has('film') ? 1 : Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe3ea);
scene.fog = new THREE.Fog(0xcfe3ea, 28, 50);
const sun = new THREE.DirectionalLight(0xfff6ea, 2.15);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 32 });
sun.shadow.normalBias = 0.02;
sun.position.set(-5, 11, 8);
scene.add(new THREE.HemisphereLight(0xfafcff, 0xc2b2a2, 2.05), sun, sun.target);

/** Paving, so you can see whether feet slide. */
const cv = document.createElement('canvas');
cv.width = cv.height = 256;
const g2 = cv.getContext('2d')!;
for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g2.fillStyle = (x + y) % 2 ? '#c3bcae' : '#b9b1a2'; g2.fillRect(x * 128, y * 128, 128, 128); g2.strokeStyle = '#a39b8c'; g2.lineWidth = 3; g2.strokeRect(x * 128, y * 128, 128, 128); }
const map = new THREE.CanvasTexture(cv);
map.wrapS = map.wrapT = THREE.RepeatWrapping;
map.repeat.set(50, 50);
map.anisotropy = 8;
map.colorSpace = THREE.SRGBColorSpace;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map }));
floor.receiveShadow = true;
scene.add(floor);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshLambertMaterial({ color: 0xb3202a }));
ball.castShadow = true;
ball.visible = false;
scene.add(ball);

const all = cast(), byName = new Map(all.map((m) => [m.person.name, m]));
all.forEach((m) => scene.add(m.group));
const get = (name: string): Actor => { const m = byName.get(name); if (!m) throw new Error(`Nobody called ${name}`); return m; };
/** Who fights whom when everyone hits. The kid only plays cricket, the inspector watches. */
const PAIRS = [['Player', 'Gang man'], ['Police constable', 'Thief'], ['Black team', 'Gang boss'], ['Grandmother', 'Auto driver'], ['Aunty', 'Shopkeeper'], ['Tea seller', 'Uncle'], ['Doctor', 'College student']];
const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 90), orbit = new OrbitControls(cam, renderer.domElement);
orbit.enableDamping = true;
orbit.enablePan = false;
orbit.maxPolarAngle = 1.52;
orbit.minDistance = 1.6;
orbit.maxDistance = 34;

let act: Act = 'walk', who = q.get('who') ?? 'all', slow = 1, fight = -1, hits = 0;
const partner = (name: string): string => { const p = PAIRS.find((a) => a.includes(name)); return p ? p[p[0] === name ? 1 : 0] : 'Thief'; };
const SPACING = 1.02;

/** How far to the side people walk before they come back on the other side: just outside the picture. */
const edge = (z: number): number => (8 - z * 0.6) * (innerHeight > innerWidth ? 0.62 : 1);
function place(): void {
  const one = who !== 'all', tall = innerHeight > innerWidth;
  all.forEach((m, i) => {
    const g = m.group;
    g.visible = !one || m.person.name === who;
    g.position.set(0, 0, 0);
    g.rotation.y = 0;
    if (!one) { const dir = i % 2 ? -1 : 1; const z = (i - 7.5) * 0.62; g.position.set((((i * 5.3) % 14) / 7 - 1) * edge(z) * 0.85, 0, z); g.rotation.y = (dir * Math.PI) / 2; }
  });
  map.offset.set(0, 0);
  if (one) { const k = get(who).person.tall; orbit.target.set(0, 0.98 * k, 0); cam.position.set(2.3, 1.55 * k, 4.4).multiplyScalar(tall ? 1.35 : 1); }
  else { orbit.target.set(0, 0.6, 0); cam.position.set(0, tall ? 12 : 5.6, tall ? 27 : 13.2); }
  orbit.update();
}
function text(): void {
  const p = who === 'all' ? null : get(who).person;
  document.querySelector('#about span')!.textContent = p ? `${p.name}: ${p.about}` : 'Everyone: drag to look around, pinch or scroll to come closer';
  document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.act === act)));
}
/** Put two people face to face. */
function face(a: Actor, b: Actor, x: number, z: number, turn = Math.PI / 2): void {
  const dx = Math.sin(turn) * SPACING / 2, dz = Math.cos(turn) * SPACING / 2;
  a.group.position.set(x - dx, 0, z - dz);
  b.group.position.set(x + dx, 0, z + dz);
  a.group.rotation.y = turn;
  b.group.rotation.y = turn + Math.PI;
  a.group.visible = b.group.visible = true;
}
function hit(): void {
  if (fight >= 0) return;
  act = 'stand';
  text();
  fight = 0;
  hits++;
  if (who === 'all') {
    PAIRS.forEach(([a, b], i) => { const flip = hits % 2 === 0, m = get(flip ? b : a), n = get(flip ? a : b); face(get(a), get(b), ((i % 4) - 1.5) * 3.1 + (i > 3 ? 1.5 : 0), i > 3 ? 1.7 : -1.2, Math.PI / 2 - 0.35); m.hit(); n.hurtLater = true; });
    const kid = get('School kid'), boss = get('Police inspector');
    kid.group.position.set(-0.2, 0, 4); kid.group.rotation.y = 0.9; kid.hit();
    boss.group.position.set(-5.2, 0, 2.6); boss.group.rotation.y = 0.9;
    orbit.target.set(0, 0.7, 0.6);
  } else {
    const m = get(who);
    if (who !== 'School kid') { const n = get(partner(who)); /* side on, as seen from the camera, so nobody hides the hit */ face(m, n, 0, 0, Math.atan2(cam.position.x, cam.position.z) + Math.PI / 2 - 0.3); n.hurtLater = true; }
    m.hit();
  }
}
const names = document.querySelector<HTMLSelectElement>('#who')!;
names.add(new Option('Everyone', 'all'));
all.forEach((m) => names.add(new Option(m.person.name, m.person.name)));
names.value = who;
names.onchange = () => { who = names.value; fight = -1; if (act === 'stand') act = 'walk'; place(); text(); };
document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => { b.onclick = () => { const was = fight; act = b.dataset.act as Act; fight = -1; if (was >= 0 || who === 'all') place(); text(); }; });
document.querySelector<HTMLButtonElement>('#hit')!.onclick = hit;
const slowButton = document.querySelector<HTMLButtonElement>('#slow')!;
slowButton.onclick = () => { slow = slow === 1 ? 0.25 : 1; slowButton.setAttribute('aria-pressed', String(slow !== 1)); };

function step(dt: number): void {
  if (fight >= 0) {
    const was = fight;
    fight += dt / HIT_TIME;
    if (was < HIT_AT && fight >= HIT_AT) for (const m of all) if (m.hurtLater) { m.hurt(); m.hurtLater = false; }
    const kid = get('School kid'), t = fight - HIT_AT, k = kid.person.tall;
    ball.visible = kid.group.visible && fight < 1.6;
    // The ball comes in, then flies off the bat.
    const f = t < 0 ? -t * 9 + 0.62 : 0.62 + t * 11;
    ball.position.set(0, t < 0 ? 0.35 + Math.abs(Math.sin(t * 7)) * 0.25 : 0.35 + t * 5 - t * t * 4.2, 0).add(new THREE.Vector3(Math.sin(kid.group.rotation.y), 0, Math.cos(kid.group.rotation.y)).multiplyScalar(f * k * 1.3)).add(kid.group.position);
    if (fight > 1.7) { fight = -1; ball.visible = false; }
  }
  all.forEach((m, i) => {
    if (!m.group.visible) return;
    m.update(dt, act);
    if (who === 'all' && fight < 0 && act !== 'stand') {
      const dir = i % 2 ? -1 : 1, x = m.group.position.x + dir * m.speed * dt;
      const far = edge(m.group.position.z);
      m.group.position.x = x * dir > far ? -far * dir : x;
    } else if (who !== 'all' && m.person.name === who) map.offset.y -= (m.speed * dt) / 2;
  });
  orbit.update();
  renderer.render(scene, cam);
}
function size(): void { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size);
size();
place();
text();
let last = performance.now();
if (!q.has('film')) renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt * slow); });
Object.assign(window, { __walk: { step, hit, all, cam, orbit, renderer, scene, set: (w: string, a: Act) => { who = w; act = a; fight = -1; names.value = w; place(); text(); } } });

/** A film strip to check a movement by eye: one row per person, one picture per moment. */
async function strip(rows: string[], what: Act | 'hit', cols = 8, from: [number, number, number] = [4.6, 1.2, 0.9]): Promise<string> {
  const cw = 230, ch = 300, out = document.createElement('canvas'), g = out.getContext('2d')!, k = ch / innerHeight;
  out.width = cols * cw;
  out.height = rows.length * ch;
  rows.forEach((name, j) => {
    who = name; act = what === 'hit' ? 'stand' : what; fight = -1; place();
    for (let i = 0; i < 90; i++) step(1 / 60);
    if (what === 'hit') hit();
    for (let i = 0; i < cols; i++) {
      const n = what === 'hit' ? 8 : Math.round((what === 'run' ? 40 : 60) / cols);
      for (let f = 0; f < n; f++) step(1 / 60);
      orbit.target.set(0, 0.95, 0); cam.position.set(...from); orbit.update(); renderer.render(scene, cam);
      g.drawImage(renderer.domElement, (innerWidth - cw / k) / 2, 0, cw / k, innerHeight, i * cw, j * ch, cw - 2, ch - 2);
    }
  });
  return out.toDataURL('image/png');
}
Object.assign(window, { __strip: strip });
