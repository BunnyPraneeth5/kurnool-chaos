import * as THREE from 'three';

// The sign over the head of someone ringing the police (src/ai/policeCase.ts): a phone in a
// white bubble, with a red ring that fills until the call is through.

const PX = 128;
const RED = '#d6342c';
const STEPS = 40;
/** Size (m) close by; further off it grows, so it stays easy to spot. */
const SIZE_M = 0.8;
const GROW_FROM_M = 11;
/** Above their feet (m). */
const UP_M = 2.35;

export class CallSign {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly tex: THREE.CanvasTexture;
  readonly sprite: THREE.Sprite;
  private drawn = -1;

  constructor(scene: THREE.Scene) {
    const c = document.createElement('canvas');
    c.width = c.height = PX;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('No 2D canvas for the phone sign');
    this.ctx = ctx;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    this.sprite.center.set(0.5, 0);
    this.sprite.renderOrder = 20;
    this.sprite.visible = false;
    scene.add(this.sprite);
  }

  /** Over whoever rings (`at`: their feet), `part` 0..1 of the call done; null: nobody rings. */
  update(at: { x: number; y: number; z: number } | null, part: number, camera: THREE.Camera): void {
    this.sprite.visible = !!at;
    if (!at) return;
    this.sprite.position.set(at.x, at.y + UP_M, at.z);
    this.sprite.scale.setScalar(SIZE_M * Math.max(1, camera.position.distanceTo(this.sprite.position) / GROW_FROM_M));
    const step = Math.floor(part * STEPS);
    if (step === this.drawn) return;
    this.drawn = step;
    this.paint(step / STEPS);
  }

  private paint(part: number): void {
    const g = this.ctx, mid = PX / 2, y = 56;
    g.clearRect(0, 0, PX, PX);
    g.fillStyle = '#fffaf0';
    g.beginPath();
    g.moveTo(mid - 16, 98);
    g.lineTo(mid + 16, 98);
    g.lineTo(mid, 126);
    g.fill();
    g.beginPath();
    g.arc(mid, y, 54, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 9;
    g.strokeStyle = '#e4d8c4';
    g.beginPath();
    g.arc(mid, y, 47, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = RED;
    g.beginPath();
    g.arc(mid, y, 47, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2);
    g.stroke();
    // The phone, with two sound waves on each side.
    g.fillStyle = '#23262e';
    g.beginPath();
    g.roundRect(mid - 14, y - 26, 28, 52, 6);
    g.fill();
    g.fillStyle = '#7fd0ff';
    g.fillRect(mid - 10, y - 19, 20, 34);
    g.lineWidth = 5;
    g.lineCap = 'round';
    g.strokeStyle = RED;
    for (const side of [0, Math.PI]) {
      g.beginPath();
      g.arc(mid, y, 25, side - 0.5, side + 0.5);
      g.stroke();
    }
    g.lineCap = 'butt';
    this.tex.needsUpdate = true;
  }
}
