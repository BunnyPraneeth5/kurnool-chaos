import * as THREE from 'three';
import type { MapData } from './types';
import { SolidMeshBuilder } from './meshBuilder';
import { box } from './props';
import { POST_AT, POST_W, boardHeights, boardWidth, cityBoards } from './cityBoards';

// Draws the Old City's boards (cityBoards.ts) in three meshes: the frames, the boss posters and the
// score boards. The two pictures are canvases that ui/boardPictures.ts paints.

export const PICTURE_W = 512, PICTURE_H = 256;

export class Picture {
  readonly g: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;

  constructor(anisotropy: number) {
    const c = document.createElement('canvas');
    c.width = PICTURE_W;
    c.height = PICTURE_H;
    const g = c.getContext('2d');
    if (!g) throw new Error('2D canvas not available for the Old City boards');
    this.g = g;
    this.texture = new THREE.CanvasTexture(c);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = anisotropy;
  }
}

export class CityBoardMeshes extends THREE.Group {
  readonly boss: Picture;
  readonly scores: Picture;
  private readonly mats: THREE.MeshLambertMaterial[] = [];

  constructor(map: MapData, anisotropy: number) {
    super();
    this.name = 'old city boards';
    this.boss = new Picture(anisotropy);
    this.scores = new Picture(anisotropy);
    const post = new THREE.Color(0x5d5a58), back = new THREE.Color(0x2b2a2c), white = new THREE.Color(0xffffff);
    const frame = new SolidMeshBuilder();
    const faces = { boss: new SolidMeshBuilder(), scores: new SolidMeshBuilder() };
    for (const b of cityBoards(map)) {
      const a = (b.deg * Math.PI) / 180;
      const nx = Math.sin(a), nz = Math.cos(a), sx = nz, sz = -nx; // out of the picture, and to its right
      const { foot, under } = boardHeights(map, b);
      const width = boardWidth(b), top = under + width / 2;
      if (b.style !== 'wall') {
        for (const t of [-POST_AT, POST_AT]) box(frame, b.x + sx * t - nx * 0.15, b.z + sz * t - nz * 0.15, a, POST_W, POST_W, foot - 0.5, top, post);
        box(frame, b.x, b.z, a + Math.PI / 2, width + 0.3, 0.24, under - 0.15, top + 0.15, back);
      }
      const out = b.style === 'wall' ? 0 : 0.17;
      const mb = faces[b.shows], w = width / 2;
      const v = ([[-w, under, 0, 0], [w, under, 1, 0], [w, top, 1, 1], [-w, top, 0, 1]] as const).map(([t, y, u, k]) =>
        mb.vertex(b.x + sx * t + nx * out, y, b.z + sz * t + nz * out, nx, 0, nz, u, k, white));
      mb.tri(v[0], v[1], v[2]);
      mb.tri(v[0], v[2], v[3]);
    }
    if (frame.empty) return;
    this.add(new THREE.Mesh(frame.build(), new THREE.MeshLambertMaterial({ vertexColors: true })));
    for (const k of ['boss', 'scores'] as const) {
      const map = this[k].texture;
      const mat = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      this.mats.push(mat);
      this.add(new THREE.Mesh(faces[k].build(), mat));
    }
  }

  /** How strongly they shine: 0 by day, 1 at night. */
  setGlow(k: number): void {
    for (const m of this.mats) m.emissiveIntensity = k;
  }
}
