import { PICTURE_H as H, PICTURE_W as W, type Picture } from '../map/cityBoardsMesh';
import type { ScoreBoard } from '../modes/scoreBoard';

// What is painted on the Old City's boards (task A.7d): the boss, you after you beat him, and the scores.

const INK = '#131314', YELLOW = '#ffd21f', SKIN = '#c58a62';
const font = (px: number): string => `800 ${px}px "Baloo 2", sans-serif`;

/** The sign font, ready to paint with. */
export async function boardFont(): Promise<void> {
  const got = await document.fonts.load(font(40), 'Aa');
  if (!got.length) throw new Error('The Baloo 2 font did not load');
}

/** Text as big as fits. */
function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, room: number, outline = 0): void {
  g.font = font(px);
  const w = g.measureText(text).width;
  if (w > room) g.font = font(Math.max(12, Math.floor((px * room) / w)));
  if (outline) {
    g.lineJoin = 'round';
    g.lineWidth = outline;
    g.strokeStyle = INK;
    g.strokeText(text, x, y, room);
  }
  g.fillText(text, x, y, room);
}

const rect = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number, r = 0): void => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

function face(g: CanvasRenderingContext2D, boss: boolean, shirt: string): void {
  rect(g, boss ? '#f4efe6' : shirt, 34, 206, 156, 60, 26); // shoulders
  rect(g, SKIN, 92, 176, 40, 44, 8);
  rect(g, SKIN, 62, 86, 100, 112, 24);
  rect(g, boss ? '#241a20' : '#2b1f1b', 56, 66, 112, 46, 20); // hair
  if (!boss) {
    rect(g, INK, 86, 130, 12, 14, 6);
    rect(g, INK, 126, 130, 12, 14, 6);
    g.strokeStyle = '#7a2d2d';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(112, 152, 22, 0.35, Math.PI - 0.35);
    g.stroke();
    return;
  }
  // dark glasses, the thick moustache, the maroon shawl and gold chains
  rect(g, INK, 68, 122, 40, 26, 8);
  rect(g, INK, 116, 122, 40, 26, 8);
  rect(g, INK, 60, 124, 104, 7);
  g.fillStyle = '#241a20';
  g.beginPath();
  g.moveTo(112, 158);
  g.quadraticCurveTo(80, 154, 66, 176);
  g.quadraticCurveTo(92, 180, 112, 170);
  g.quadraticCurveTo(132, 180, 158, 176);
  g.quadraticCurveTo(144, 154, 112, 158);
  g.fill();
  g.fillStyle = '#7c1f2c';
  g.beginPath();
  g.moveTo(136, 206);
  g.lineTo(176, 206);
  g.quadraticCurveTo(190, 210, 190, 230);
  g.lineTo(190, H);
  g.lineTo(140, H);
  g.fill();
  g.strokeStyle = '#e8b93e';
  g.lineWidth = 6;
  for (const r of [26, 38]) {
    g.beginPath();
    g.arc(112, 204, r, 0.25, Math.PI - 0.25);
    g.stroke();
  }
}

/** The big poster: whose area is it? */
export function paintPoster(p: Picture, who: { name: string; boss: boolean; shirt: string }): void {
  const { g } = p;
  rect(g, who.boss ? '#c23a2b' : '#1c8a4c', 0, 0, W, H);
  g.save();
  g.globalAlpha = 0.16; // rays behind the face, like every flexi
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(112, 140);
    g.lineTo(112 + Math.cos(a) * 700, 140 + Math.sin(a) * 700);
    g.lineTo(112 + Math.cos(a + 0.26) * 700, 140 + Math.sin(a + 0.26) * 700);
    g.fill();
  }
  g.restore();
  face(g, who.boss, who.shirt);
  rect(g, INK, 0, 0, W, 54);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = YELLOW;
  fit(g, 'OLD CITY', W / 2, 31, 44, W - 40);
  g.fillStyle = '#ffffff';
  fit(g, who.name.toUpperCase(), 350, 128, 66, 294, 12);
  g.fillStyle = YELLOW;
  fit(g, who.boss ? 'Idi maa area ra!' : 'Idi mana area ra!', 350, 196, 36, 290, 9);
  border(g);
  p.texture.needsUpdate = true;
}

export const BOARD_ROWS = 4;

export function paintScores(p: Picture, s: ScoreBoard): void {
  const { g } = p;
  rect(g, '#14233f', 0, 0, W, H);
  rect(g, YELLOW, 0, 0, W, 58);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillStyle = INK;
  fit(g, s.title.toUpperCase(), W / 2, 33, 42, W - 40);
  s.rows.slice(0, BOARD_ROWS).forEach(([name, value], i) => {
    const y = 84 + i * 47;
    if (i % 2 === 0) rect(g, '#1d3157', 10, y - 21, W - 20, 43, 8);
    g.fillStyle = i ? '#ffffff' : YELLOW;
    g.textAlign = 'left';
    fit(g, name, 26, y + 2, 34, 270);
    g.textAlign = 'right';
    fit(g, value, W - 26, y + 2, 34, 176);
  });
  border(g);
  p.texture.needsUpdate = true;
}

function border(g: CanvasRenderingContext2D): void {
  g.strokeStyle = INK;
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);
}
