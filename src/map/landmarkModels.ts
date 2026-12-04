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
    const count=Math.floor(Math.hypot(dx,dz)*.6/2.1);
    for(let j=0;j<count;j++) {
      const f=(j+.5)/count;
      const merlon=new THREE.BoxGeometry(1.05,1,.7).rotateY(-Math.atan2(dz,dx));
      details.add(merlon,.6*(p[0]+dx*f),12.35,.6*(p[1]+dz*f),0xb88864);
    }
  }
  details.add(new THREE.CylinderGeometry(1.55,2,5.5,16),0,14.7,0,0xe5c88e);
  details.add(new THREE.CylinderGeometry(1.85,1.85,.45,16),0,17.65,0,0xf0dcab);
  details.attach(group);
  return group;
}

function frontage(b: Building, pin: Landmark, english: string, accent: number) {
  // An entrance on the east-facing long facade, aligned to the building itself.
  const edges=b.pts.map((p,i) => {
    const q=b.pts[(i+1)%b.pts.length], dx=q[0]-p[0], dz=q[1]-p[1];
    return { p,q,dx,dz, length:Math.hypot(dx,dz) };
  });
  const edge=edges.filter(e=>e.dz>0).sort((a,b)=>b.length-a.length)[0];
  if (!edge) return null;
  const {p,q,dx,dz,length}=edge;
  const group=new THREE.Group();
  group.position.set((p[0]+q[0])/2, lowestGround(b.pts), (p[1]+q[1])/2);
  group.rotation.y=Math.atan2(dz,-dx);
  const w=Math.min(18,length*.8);
  const stone=new Masonry();
  stone.box(0,b.h+.4,-.35,w,1.8,1.1,0xf2dfba);
  stone.box(0,b.h-.8,.35,w+1,.34,1.2,accent);
  for(const f of [-.45,-.22,0,.22,.45]) stone.box(f*w,2,.12,.44,4,.35,0xe8d9ba);
  stone.attach(group);
  board(group,english,pin.nameTe,w*.94,1.65,0,b.h+.4,.22,pin.id==='station'?'#ffd450':'#154f55',pin.id==='station'?'#241e18':'#fff6e1');
  return group;
}

export function buildLandmarkModels(map: MapData) {
  const all=new THREE.Group();
  all.name='Kurnool landmarks';
  const fort=fortBuilding(map);
  for(const pin of map.landmarks) {
    let model: THREE.Group | null = null;
    if(pin.id==='fort' && fort) model=fortModel(pin,fort);
    if(pin.id==='station' || pin.id==='ggh') {
      const kind=pin.id==='station'?'train_station':'hospital';
      const b=map.buildings.find(b=>b.kind===kind && pointInRing(pin.x,pin.z,b.pts));
      if(b) model=frontage(b,pin,pin.id==='station'?'KURNOOL CITY  ·  KRNT':'GOVERNMENT GENERAL HOSPITAL',pin.id==='station'?0x994f3d:0x548783);
    }
    if(pin.id==='busstand') {
      const shelter=busShelter(map);
      if(!shelter) continue;
      model=new THREE.Group();
      model.position.set(pin.x,groundY(pin.x,pin.z),pin.z);
      model.rotation.y=shelter.angle;
      const shed=new Masonry();
      shed.box(0,5.05,0,44,.45,9,0x98a7a9);
      shed.box(0,4.8,4.32,44,.6,.32,0x963c33);
      for(const x of BAY_POSTS) for(const z of [-3,3]) {
        const [wx,wz]=shelter.point(x,z);
        const foot=groundY(wx,wz)-model.position.y-.1;
        shed.box(x,(foot+5)/2,z,.44,5-foot,.44,0xe2d9c0);
      }
      // Bay lines sit on the local apron height, following the same angle as the shelter.
      for (const x of BAY_POSTS) {
        for (let z = 5; z < 16; z++) {
          const [wx, wz] = shelter.point(x, z);
          shed.box(x, groundY(wx, wz) - model.position.y + .06, z, .14, .04, 1, 0xf2d691);
        }
      }
      shed.attach(model);
      board(model,'APSRTC  ·  KURNOOL BUS STAND',pin.nameTe,15,2,0,5.7,4.52,'#7e2928','#fff5da');
    }
    if(model) { model.name=pin.id; all.add(model); }
  }
  return all;
}
