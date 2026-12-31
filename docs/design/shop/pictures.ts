// Small pictures of everything the shop sells, taken from the game's own models (samples, A.15d).
// Ammo and food have no model in the game: simple ones are made here.
import * as THREE from 'three';
import { shapeOf, heldArm, type ArmId } from '../../../src/combat/arms';
import { SHOP, type ShopItem } from '../../../src/economy/shop';
import { DELIVERY_LOOK } from '../../../src/people/cast';
import { buildVehicleMesh, setRider } from '../../../src/vehicles/models';

type P2 = [number, number];
const paint = (color: number): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
const turned = (pts: P2[], color: number): THREE.Mesh => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 28), paint(color));
const ball = (r: number, color: number, x: number, y: number, z: number, flat = 1): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), paint(color));
  m.position.set(x, y, z);
  m.scale.y = flat;
  return m;
};
const group = (...all: THREE.Object3D[]): THREE.Group => new THREE.Group().add(...all);
const row = (make: () => THREE.Object3D, gap: number, n = 3): THREE.Group => group(...Array.from({ length: n }, (_, i) => { const o = make(); o.position.x = (i - (n - 1) / 2) * gap; o.position.z = i % 2 ? gap * 0.5 : 0; return o; }));

const bullet = (r: number, h: number, tip: number): THREE.Group => group(
  turned([[0, 0], [r * 1.1, 0], [r * 1.1, h * 0.06], [r, h * 0.1], [r, h * 0.6], [r * 0.8, h * 0.66]], 0xe8b23a),
  turned([[r * 0.8, h * 0.62], [r * 0.8, h * 0.72], [r * 0.5, h * 0.92], [0, h]], tip),
);
const shell = (): THREE.Group => group(turned([[0, 0], [0.24, 0], [0.24, 0.05], [0.2, 0.07], [0.2, 0.3]], 0xe8b23a), turned([[0.2, 0.3], [0.2, 0.95], [0.16, 1], [0, 0.98]], 0xd8342c));
const plate = (): THREE.Mesh => turned([[0, 0.03], [0.62, 0.03], [0.78, 0.14], [0.8, 0.13], [0.64, 0], [0, 0]], 0xcfd6da);
const leaf = (x: number, z: number, turn: number): THREE.Mesh => { const m = ball(0.1, 0x2f9a48, x, 0.4, z, 0.2); m.scale.z = 0.45; m.rotation.y = turn; return m; };
const ragi = (): THREE.Group => group(plate(), ball(0.34, 0x6b4130, -0.12, 0.28, 0, 0.85), turned([[0, 0.05], [0.2, 0.05], [0.26, 0.24], [0.24, 0.24], [0.19, 0.08]], 0xe2e7ea).translateX(0.42).translateZ(0.12), ball(0.2, 0xc0392b, 0.42, 0.17, 0.12, 0.35), leaf(-0.12, 0.1, 0.4).translateY(0.18));
const pulusu = (): THREE.Group => group(
  turned([[0, 0], [0.42, 0], [0.7, 0.34], [0.72, 0.5], [0.78, 0.52], [0.76, 0.55], [0.68, 0.5]], 0xb9773f),
  ball(0.68, 0xc23a1c, 0, 0.4, 0, 0.14), ball(0.2, 0x8c3a1c, -0.22, 0.5, 0.1, 0.8), ball(0.17, 0x99431f, 0.2, 0.5, -0.12, 0.8), ball(0.14, 0x8c3a1c, 0.16, 0.5, 0.26, 0.8),
  leaf(-0.02, -0.05, 1).translateY(0.12), leaf(0.38, 0.12, 2.2).translateY(0.1),
);

const pile = (id: ArmId, at: [number, number, number, number][]): THREE.Group => group(...at.map(([x, y, z, turn]) => { const m = new THREE.Mesh(shapeOf(id), heldArm(id, false)!.material); m.position.set(x, y, z); m.rotation.y = turn; return m; }));

/** The model, turned to its best side: [yaw, pitch, roll]. */
function model(i: ShopItem): [THREE.Object3D, number, number, number] {
  if (i.kind === 'vehicle') return [buildVehicleMesh(i.vehicle!, { bicycle: 0x2f7fd6, bullockCart: 0xb5793e, bike: 0xe8452c, auto: 0xffd21f, car: 0xe8452c, suv: 0x1e8f4e, lorry: 0xf08a24, bus: 0xd8342c, sports: 0xffc21f }[i.vehicle as string] ?? 0xe8452c, false, i.vehicle === 'bike' ? 'scooter' : undefined), 0.72, 0.3, 0];
  if (i.kind === 'food') return [i.food === 'ragi' ? ragi() : pulusu(), 0.3, 0.6, 0];
  if (i.kind === 'ammo') {
    if (i.weapon === 'rocket') return [new THREE.Mesh(shapeOf('missile'), heldArm('rocket', false)!.material), Math.PI / 2 - 0.35, 0.2, 0.6];
    return [i.weapon === 'shotgun' ? row(shell, 0.46) : i.weapon === 'rifle' ? row(() => bullet(0.13, 1.25, 0xb8623a), 0.34) : row(() => bullet(0.19, 0.8, 0xc87a4a), 0.44), 0.2, 0.25, -0.12];
  }
  const id = i.weapon as ArmId, r = shapeOf(id).boundingSphere!.radius;
  if (id === 'tomato' || id === 'coconut' || id === 'balloon') return [pile(id, [[-r, 0, 0, 0.5], [r, 0, 0, -0.4], [0, r * 0.05, r * 1.5, 0.1], [0, r * 1.45, r * 0.5, 0]].slice(id === 'tomato' ? 0 : 0, id === 'tomato' ? 4 : 3) as [number, number, number, number][]), 0.15, 0.3, 0];
  const one = new THREE.Mesh(shapeOf(id), heldArm(id, false)!.material);
  if (id === 'slipper') return [one, 0.5, 1, 0.3];
  if (id === 'grease' || id === 'karam' || id === 'grenade') return [one, 0.45, 0.22, 0];
  if (id === 'cracker') return [one, 0.7, 0.4, 0.2];
  if (id === 'bat') { one.rotation.z = 1.2; return [group(one), Math.PI / 2 - 0.3, 0.1, 0.72]; }
  return [one, Math.PI / 2 - 0.35, 0.12, id === 'pistol' ? 0.12 : 0.5];
}

let gl: THREE.WebGLRenderer | null = null;
function snap(o: THREE.Object3D, yaw: number, pitch: number, roll: number, w = 256, h = 256, fill = 0.94): string {
  gl ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.setPixelRatio(1);
  gl.setSize(w, h);
  const scene = new THREE.Scene(), a = group(o), b = group(a), c = group(b);
  a.rotation.y = yaw;
  b.rotation.x = pitch;
  c.rotation.z = roll;
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.6), rim = new THREE.DirectionalLight(0xffd9c0, 1);
  sun.position.set(-0.6, 1.1, 1);
  rim.position.set(1, 0.2, 0.3);
  scene.add(c, sun, rim, new THREE.HemisphereLight(0xffffff, 0xd8c4ae, 2));
  c.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(c, true), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const half = Math.max(size.x / w, size.y / h) * h / 2 / fill, cam = new THREE.OrthographicCamera((-half * w) / h, (half * w) / h, half, -half, 0.1, 200);
  cam.position.set(mid.x, mid.y, box.max.z + 10);
  gl.render(scene, cam);
  return gl.domElement.toDataURL('image/png');
}

const done = new Map<string, string>();
export function picture(id: string): string {
  let p = done.get(id);
  if (!p) done.set(id, (p = snap(...model(SHOP.find((i) => i.id === id)!))));
  return p;
}
/** The rider on the green scooter with the red bag. */
export function riderPicture(): string {
  let p = done.get('rider');
  if (!p) {
    const m = buildVehicleMesh('bike', 0x1e8f4e, false, 'scooter');
    setRider(m, DELIVERY_LOOK);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), paint(0xd8342c));
    bag.position.set(0, 1.63, -0.76);
    m.add(bag);
    done.set('rider', (p = snap(m, 1.05, 0.12, 0, 360, 360)));
  }
  return p;
}
