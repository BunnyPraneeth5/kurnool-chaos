import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Building, Landmark, MapData, Pt } from './types';
import { groundY, lowestGround } from './terrain';
import { BAY_POSTS, busShelter } from './busShelter';
import { loadTeluguFont, TELUGU_FONT } from '../util/fonts';
import { makeRng, pointInRing } from '../util/rng';

export function fortBuilding(map: MapData): Building | undefined {
  const fort = map.landmarks.find(l => l.id === 'fort');
  return fort && map.buildings.find(b => Math.abs(b.pts[0][0]-fort.x) < 80 &&
    Math.abs(b.pts[0][1]-fort.z) < 80 && pointInRing(fort.x, fort.z, b.pts));
}

// Original bilingual boards, drawn at texture resolution just once per site.
function board(group: THREE.Group, english: string, telugu: string, w: number, h: number, x: number, y: number, z: number, bg: string, ink: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(160, Math.round(1024*h/w));
  const g = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const H = canvas.height;
    g.fillStyle = bg;
    g.fillRect(0,0,1024,H);
    g.strokeStyle = ink;
    g.lineWidth = 5;
    g.strokeRect(10,8,1004,H-16);
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.font = '700 '+Math.round(H*.35)+'px "'+TELUGU_FONT+'", sans-serif';
    g.fillText(telugu,512,H*.46,944);
    g.font = 'bold '+Math.round(H*.32)+'px sans-serif';
    g.fillText(english,512,H*.85,944);
    texture.needsUpdate = true;
  };
  draw();
  void loadTeluguFont().then(ok => { if (ok) draw(); });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture}));
  face.position.set(x,y,z);
  group.add(face);
}

// Batch a site's architectural details into one culled mesh.
class Masonry {
  private pieces: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, x: number, y: number, z: number, colour: number) {
    const geometry = g.index ? g.toNonIndexed() : g;
    geometry.translate(x,y,z);
    const c = new THREE.Color(colour);
    const rgb = new Float32Array(geometry.getAttribute('position').count * 3);
    for (let i=0;i<rgb.length;i+=3) { rgb[i]=c.r; rgb[i+1]=c.g; rgb[i+2]=c.b; }
    geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    this.pieces.push(geometry);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,colour:number) {
    this.add(new THREE.BoxGeometry(w,h,d),x,y,z,colour);
  }
  attach(group: THREE.Group, map: THREE.Texture | null = null) {
    const geometry = mergeGeometries(this.pieces);
    group.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true, map})));
  }
}

// Repeat an original 4 m masonry sample in metre-based extrusion UVs.
// The stagger and slight colour variation keep the courses legible at street level.
function stoneCourses() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const random = makeRng(142);
  g.fillStyle = '#b5a697';
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 12; row++) {
    const offset = row % 2 ? -32 : 0;
    for (let col = 0; col < 4; col++) {
      const value = 221 + Math.floor(random() * 30);
      g.fillStyle = 'rgb(' + [value, value - 4, value - 10].join(',') + ')';
      const x = offset + col * 64;
      const y = Math.round(row * 256 / 12);
      const height = Math.round((row + 1) * 256 / 12) - y - 1;
      g.fillRect(x, y, 62, height);
      if (x < 0) g.fillRect(x + 256, y, 62, height);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(.25, .25);
  return texture;
}

function fortModel(pin: Landmark, b: Building) {
  const group = new THREE.Group();
  group.position.set(pin.x,lowestGround(b.pts),pin.z);
  const stone = new Masonry();
  const ring: Pt[] = b.pts.map(([x,z]) => [x-pin.x,z-pin.z]);
  // Extrude each terrace along the same axis as the surveyed footprint.
  function terrace(scale:number, bottom:number, h:number, colour:number) {
    const shape = new THREE.Shape(ring.map(([x,z]) => new THREE.Vector2(x*scale,-z*scale)));
    const g = new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});
    stone.add(g.rotateX(-Math.PI/2),0,bottom,0,colour);
  }
  terrace(1,-.4,4.9,0x9e7052);
  terrace(.98,4.5,.4,0xc99b75);
  terrace(.86,4.9,3.6,0xb08260);
  terrace(.86,8.5,.35,0xd2a883);
  terrace(.6,8.85,3.1,0xa97754);
  stone.attach(group, stoneCourses());
  const details = new Masonry();
  // The stair climbs across the shoulder of the lower bastion.
  for (let i = 0; i < 16; i++) {
    const height = .25 * (i + 1);
    details.box(-4.5 + i * .52, 4.9 + height / 2, 12.7, .54, height, 2.2, 0xb88a69);
  }
  for (const [i,p] of ring.entries()) {
    const q = ring[(i+1)%ring.length];
    const dx=q[0]-p[0], dz=q[1]-p[1];
    const length = Math.hypot(dx, dz);
    const facing = Math.atan2(dz, -dx);
    const count=Math.floor(length*.6/2.1);
    for(let j=0;j<count;j++) {
      const f=(j+.5)/count;
      const merlon=new THREE.BoxGeometry(1.05,1,.7).rotateY(-Math.atan2(dz,dx));
      details.add(merlon,.6*(p[0]+dx*f),12.35,.6*(p[1]+dz*f),0xb88864);
    }
    if (length < 6) continue;
    const nx = dz / length, nz = -dx / length;
    const slit = new THREE.Shape();
    slit.moveTo(-0.15, 0);
    slit.lineTo(0.15, 0);
    slit.lineTo(0.15, 0.63);
    slit.lineTo(0, 0.83);
    slit.lineTo(-0.15, 0.63);
    slit.closePath();
    for (const f of [0.27, 0.73]) {
      const x = p[0] + dx * f, z = p[1] + dz * f;
      details.add(new THREE.ShapeGeometry(slit).rotateY(facing), x * 0.86 + nx * 0.035, 6.9, z * 0.86 + nz * 0.035, 0x503928);
    }
  }
  details.add(new THREE.CylinderGeometry(1.55,2,5.5,16),0,14.7,0,0xe5c88e);
  details.add(new THREE.CylinderGeometry(1.74, 1.76, 0.25, 16), 0, 16.17, 0, 0xd3ad6a);
  details.add(new THREE.CylinderGeometry(1.85,1.85,.45,16),0,17.65,0,0xf0dcab);
  details.attach(group);
  return group;
}

type FacadeId = 'station' | 'ggh' | 'museum';

const facadeCache = new WeakMap<MapData, Map<FacadeId, Building>>();

function facadeBuildings(map: MapData): Map<FacadeId, Building> {
  const cached = facadeCache.get(map);
  if (cached) return cached;
  const sites = new Map<FacadeId, Building>();
  for (const [id, kind] of [['station', 'train_station'], ['ggh', 'hospital']] as const) {
    const pin = map.landmarks.find((l) => l.id === id);
    const building = pin && map.buildings.find((b) => b.kind === kind && pointInRing(pin.x, pin.z, b.pts));
    if (building) sites.set(id, building);
  }
  const museum = map.cityPlaces?.find((place) => place.name === 'Archaeological Museum Kurnool');
  // This map pin is in the recessed courtyard. The east wing is part of the mapped outline.
  const building = museum && map.buildings.find((b) =>
    Math.abs(b.pts[0][0] - museum.x) < 30 && Math.abs(b.pts[0][1] - museum.z) < 30 &&
    pointInRing(museum.x + 12, museum.z, b.pts)
  );
  if (building) sites.set('museum', building);
  facadeCache.set(map, sites);
  return sites;
}

/** Building colours for the modeled exteriors. Generic texture windows are omitted on these shells. */
export function landmarkWallColours(map: MapData): Map<Building, number> {
  const colours: Record<FacadeId, number> = { station: 0xe0d9c2, ggh: 0xf1d9aa, museum: 0xe6d49a };
  return new Map([...facadeBuildings(map)].map(([id, b]) => [b, colours[id]]));
}

function eastFront(b: Building, nearZ?: number) {
  const edges = b.pts.map((p, i) => {
    const q = b.pts[(i + 1) % b.pts.length];
    const dx = q[0] - p[0], dz = q[1] - p[1];
    const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
    return { x, z, dx, dz, width: Math.hypot(dx, dz) };
  }).filter((edge) => edge.dz > 8 && edge.dz / edge.width > 0.8);
  const edge = edges.sort((a, b) => nearZ === undefined
    ? b.width - a.width : Math.abs(a.z - nearZ) - Math.abs(b.z - nearZ))[0];
  if (!edge) return null;
  const { x, z, dx, dz, width } = edge;
  const angle = Math.atan2(dz, -dx);
  const point = (across: number, out: number): Pt => [
    x + Math.cos(angle) * across + Math.sin(angle) * out,
    z - Math.sin(angle) * across + Math.cos(angle) * out,
  ];
  return { x, z, angle, width, point };
}

type Front = NonNullable<ReturnType<typeof eastFront>>;

function atFront(b: Building, front: Front): THREE.Group {
  const group = new THREE.Group();
  group.position.set(front.x, lowestGround(b.pts), front.z);
  group.rotation.y = front.angle;
  return group;
}

// The arrival portal sits beyond the narrow building that projects into the forecourt.
const STATION_GATE = { setback: 39, halfSpan: 11.5, pier: 1.15 };
const MUSEUM_PORTICO = { outset: 2.3, halfSpan: 1.85, pier: 0.56 };
const COLLEGE_GATE = { halfSpan: 4.5, pier: 0.85, wingWidth: 3.5, wingDepth: 0.36 };

export function collegeApproach(map: MapData) {
  // The service entrance off the main road next to the geotagged gate photo.
  const road = map.roads.find((road) => road.id === 279946915 && road.pts.length > 1);
  if (!road) return null;
  const [[ax, az], [bx, bz]] = road.pts;
  const dx = ax - bx, dz = az - bz;
  const length = Math.hypot(dx, dz);
  if (length < 12) return null;
  const x = ax - dx / length * 11.5, z = az - dz / length * 11.5;
  const angle = Math.atan2(dx, dz);
  const point = (across: number, out: number): Pt => [
    x + Math.cos(angle) * across + Math.sin(angle) * out,
    z - Math.sin(angle) * across + Math.cos(angle) * out,
  ];
  return { x, z, angle, point };
}

function fixtureOutline(front: Pick<Front, 'point'>, x: number, z: number, width: number, depth: number): Pt[] {
  const u = width / 2, v = depth / 2;
  return [front.point(x - u, z - v), front.point(x + u, z - v), front.point(x + u, z + v), front.point(x - u, z + v), front.point(x - u, z - v)];
}

function pierWalls(front: Front, z: number, halfSpan: number, size: number): Pt[][] {
  return [-halfSpan, halfSpan].map((x) => fixtureOutline(front, x, z, size, size));
}

/** Ground-level entrance fixtures use the same transforms for rendering and collision. */
export function landmarkPierWalls(map: MapData): Pt[][] {
  const sites = facadeBuildings(map);
  const station = sites.get('station'), museum = sites.get('museum');
  const stationFront = station && eastFront(station);
  const museumFront = museum && eastFront(museum, map.cityPlaces?.find((p) => p.name === 'Archaeological Museum Kurnool')?.z);
  const college = collegeApproach(map);
  const { halfSpan, pier, wingWidth, wingDepth } = COLLEGE_GATE;
  const wingCentre = halfSpan + (pier + wingWidth) / 2;
  return [
    ...(stationFront ? pierWalls(stationFront, STATION_GATE.setback, STATION_GATE.halfSpan, STATION_GATE.pier) : []),
    ...(museumFront ? pierWalls(museumFront, MUSEUM_PORTICO.outset, MUSEUM_PORTICO.halfSpan, MUSEUM_PORTICO.pier) : []),
    ...(college ? [-1, 1].flatMap((side) => [
      fixtureOutline(college, side * halfSpan, 0, pier, pier),
      fixtureOutline(college, side * wingCentre, 0, wingWidth, wingDepth),
    ]) : []),
  ];
}

function collegeModel(map: MapData, pin: Landmark): THREE.Group | null {
  const entrance = collegeApproach(map);
  if (!entrance) return null;
  const { halfSpan, pier, wingWidth, wingDepth } = COLLEGE_GATE;
  const group = new THREE.Group();
  group.position.set(entrance.x, groundY(entrance.x, entrance.z), entrance.z);
  group.rotation.y = entrance.angle;
  const stone = new Masonry();
  const blue = 0x204487;
  const head = 5.6;
  for (const side of [-1, 1]) {
    const x = side * halfSpan;
    const wing = side * (halfSpan + (pier + wingWidth) / 2);
    const foot = groundY(...entrance.point(x, 0)) - group.position.y - 0.12;
    const wingFoot = groundY(...entrance.point(wing, 0)) - group.position.y - 0.15;
    stone.box(x, (foot + head) / 2, 0, pier, head - foot, pier, blue);
    stone.box(wing, wingFoot + 0.94, 0, wingWidth, 1.88, wingDepth, 0xd5d994);
    stone.box(wing, wingFoot + 1.86, 0, wingWidth, 0.13, wingDepth + 0.04, 0x799a57);
  }
  stone.box(0, head, 0, 2 * halfSpan + 1.1, 1.22, 0.92, blue);
  stone.attach(group);
  board(group, 'KURNOOL MEDICAL COLLEGE · KURNOOL', pin.nameTe, 9.75, 1.12, 0, head, 0.47, '#214788', '#ffffff');
  return group;
}

function stationModel(b: Building, pin: Landmark): THREE.Group | null {
  const front = eastFront(b);
  if (!front) return null;
  const group = atFront(b, front);
  const stone = new Masonry();
  const navy = 0x24516e;
  const width = front.width - 0.4;
  stone.box(0, b.h - 1.05, 0.12, width, 0.68, 0.24, navy);
  stone.box(0, 0.65, 0.12, width, 1.0, 0.24, navy);
  for (let bay = -3; bay <= 3; bay++) {
    stone.box(bay * width / 7.5, b.h / 2 + 0.2, 0.26, 0.46, b.h + 0.6, 0.5, 0xdadfdf);
  }
  for (const x of [-8.5, 0, 8.5]) {
    stone.box(x, 1.28, 0.15, 2.9, 2.56, 0.18, 0x18262f);
    stone.box(x, 2.65, 0.85, 3.8, 0.18, 1.7, 0x7e9ba5);
  }
  const { setback, halfSpan, pier } = STATION_GATE;
  const y = Math.max(...[-halfSpan, halfSpan].map((x) => groundY(...front.point(x, setback)))) - group.position.y;
  const beamY = y + 5.85;
  for (const x of [-halfSpan, halfSpan]) {
    const foot = groundY(...front.point(x, setback)) - group.position.y - 0.12;
    stone.box(x, (foot + beamY) / 2, setback, pier, beamY - foot, pier, 0xb9a382);
    stone.box(x, foot + 0.63, setback, pier, 1.26, pier, 0x25282c);
  }
  stone.box(0, beamY, setback, 25.2, 1.12, 1.7, 0xa99b87);
  stone.attach(group);
  board(group, 'KURNOOL CITY RAILWAY STATION', pin.nameTe, 22.5, 1.0, 0, beamY, setback + 0.86, '#80766a', '#ffffff');
  return group;
}

function hospitalModel(b: Building, pin: Landmark): THREE.Group | null {
  const front = eastFront(b, pin.z);
  if (!front) return null;
  const group = atFront(b, front);
  const concrete = new Masonry();
  const width = Math.min(front.width - 0.6, 24);
  const floorY = Math.max(0, groundY(...front.point(0, 0.6)) - group.position.y);
  const rose = 0xb8745f;
  const navy = 0x164c79;
  concrete.box(0, b.h * 0.56, 0.11, width * 0.48, b.h * 0.64, 0.23, rose);
  for (const floor of [0.41, 0.65]) {
    const y = b.h * floor;
    for (const [x, w] of [[-width * 0.36, width * 0.17], [0, width * 0.38], [width * 0.36, width * 0.17]]) {
      concrete.box(x, y, 0.19, w + 0.46, 2.13, 0.25, rose);
      concrete.box(x, y, 0.34, w, 1.79, 0.14, 0x444846);
      for (const fraction of [-0.25, 0, 0.25]) concrete.box(x + w * fraction, y, 0.44, 0.09, 1.79, 0.12, 0xe0d8bd);
      concrete.box(x, y + 0.53, 0.44, w, 0.09, 0.12, 0xe0d8bd);
    }
  }
  const canopyY = floorY + 3.7;
  concrete.box(0, floorY + 1.55, 0.21, width * 0.34, 3.1, 0.16, 0x382f32);
  concrete.box(0, canopyY, 1.2, width * 0.62, 0.85, 2.4, navy);
  concrete.box(0, canopyY - 0.48, 1.2, width * 0.63, 0.18, 2.42, rose);
  concrete.attach(group);
  board(group, 'GOVT. GENERAL HOSPITAL · KURNOOL', pin.nameTe, width * 0.87, 1.6, 0, b.h - 1.72, 0.15, '#ead4ac', '#4d453e');
  board(group, 'ADMINISTRATIVE & OUT PATIENT BLOCK', 'పరిపాలన మరియు బయటి రోగుల విభాగం', width * 0.58, 0.72, 0, canopyY, 2.41, '#164c79', '#ffffff');
  return group;
}

function museumModel(b: Building, nameTe: string, z: number): THREE.Group | null {
  const front = eastFront(b, z);
  if (!front) return null;
  const group = atFront(b, front);
  const stone = new Masonry();
  const cream = 0xe1cd94;
  const basalt = 0x333635;
  const { outset, halfSpan, pier } = MUSEUM_PORTICO;
  const floor = Math.max(...[-halfSpan, halfSpan].map((x) => groundY(...front.point(x, outset)))) - group.position.y + 0.24;
  const porticoY = floor + 3.6;
  stone.box(0, floor - 0.12, 1.37, 6.1, 0.24, 2.9, 0x72746e);
  stone.box(0, porticoY, 1.42, 6.0, 0.42, 3.15, cream);
  stone.box(0, floor + 1.25, 0.12, 1.55, 2.5, 0.18, 0x332f27);
  for (const x of [-halfSpan, halfSpan]) {
    const foot = groundY(...front.point(x, outset)) - group.position.y;
    stone.box(x, (foot + porticoY) / 2, outset, pier, porticoY - foot, pier, basalt);
    for (const [dy, w] of [[0.12, 0.88], [0.28, 0.74], [0.52, 0.64], [3.25, 0.73]]) {
      stone.box(x, floor + dy, outset, w, 0.17, w, basalt);
    }
  }
  stone.attach(group);
  board(group, 'ARCHAEOLOGICAL MUSEUM KURNOOL', nameTe, 6.3, 1.03, 0, porticoY + 0.77, 0.15, '#e8d9ab', '#185a79');
  return group;
}

export function buildLandmarkModels(map: MapData) {
  const all=new THREE.Group();
  all.name='Kurnool landmarks';
  const fort=fortBuilding(map);
  const sites = facadeBuildings(map);
  const museum = map.cityPlaces?.find((place) => place.name === 'Archaeological Museum Kurnool');
  const museumBuilding = sites.get('museum');
  const modeledMuseum = museum && museumBuilding && museumModel(museumBuilding, museum.nameTe ?? '', museum.z);
  if (modeledMuseum) {
    modeledMuseum.name = 'museum';
    all.add(modeledMuseum);
  }
  for(const pin of map.landmarks) {
    let model: THREE.Group | null = null;
    if(pin.id==='fort' && fort) model=fortModel(pin,fort);
    if (pin.id === 'station' || pin.id === 'ggh') {
      const b = sites.get(pin.id);
      if (b) model = pin.id === 'station' ? stationModel(b, pin) : hospitalModel(b, pin);
    }
    if (pin.id === 'kmc') model = collegeModel(map, pin);
    if(pin.id==='busstand') {
      const shelter=busShelter(map);
      if(!shelter) continue;
      model=new THREE.Group();
      model.position.set(pin.x,groundY(pin.x,pin.z),pin.z);
      model.rotation.y=shelter.angle;
      const shed=new Masonry();
      const concrete = 0xbfb4a1;
      const louvre = 0x424547;
      shed.box(0, 7.2, 0, 44, 0.58, 9, concrete);
      shed.box(0, 6.95, 4.2, 44, 0.95, 0.6, concrete);
      shed.box(0, 5.55, 0, 42.7, 2.8, 7.8, louvre);
      shed.box(0, 4.25, 4, 43.5, 0.42, 0.72, concrete);
      for (let y = 4.65; y < 6.7; y += 0.31) shed.box(0, y, 3.97, 42.6, 0.06, 0.13, 0x777871);
      for (const x of BAY_POSTS) for (const z of [-3, 3]) {
        const [wx, wz] = shelter.point(x, z);
        const foot = groundY(wx, wz) - model.position.y - 0.1;
        shed.box(x, (foot + 4.35) / 2, z, 0.44, 4.35 - foot, 0.44, concrete);
      }
      for (const x of [-20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20]) {
        shed.box(x, 5.63, 4.0, 0.33, 2.78, 0.55, concrete);
      }
      // Bay lines sit on the local apron height, following the same angle as the shelter.
      for (const x of BAY_POSTS) {
        for (let z = 5; z < 16; z++) {
          const [wx, wz] = shelter.point(x, z);
          shed.box(x, groundY(wx, wz) - model.position.y + .06, z, .14, .04, 1, 0xf2d691);
        }
      }
      shed.attach(model);
      board(model, 'A.P.S.R.T.C. BUS STATION, KURNOOL', pin.nameTe, 14.5, 1.45, 0, 7.16, 4.52, '#922f35', '#fff5da');
      board(model, 'APSRTC · KURNOOL', pin.nameTe, 9.4, 0.94, 0, 3.85, 4.42, '#923532', '#fff5da');
    }
    if(model) { model.name=pin.id; all.add(model); }
  }
  return all;
}
