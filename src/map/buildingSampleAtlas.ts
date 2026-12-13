import { TELUGU_FONT } from '../util/fonts';
import signs from './signNames.json';
import plots from '../../scripts/osm/busstand-plots.json';

export const SAMPLE_ROWS = { wood: 8, worn: 9, porch: 10, shop: 11, terrace: 12, balcony: 13, sign: 14 } as const;
export const DEVELOPED_ROWS = { walls: 15, shops: 16, glass: 17, parking: 18, signs: 19 } as const;
export const ATLAS_ROWS = DEVELOPED_ROWS.signs + 1;
export const hubSignTile = (id: string): number => plots.findIndex(plot => plot.id === id);
export const SIGN_ROWS = signs.market.length / 2;
export const SIGN_HEIGHT = SIGN_ROWS * 64;
export const DISPLAY_TILE_HEIGHT = 96;
export const DISPLAY_HEIGHT = 2 * DISPLAY_TILE_HEIGHT;

const boards = ['#246d51', '#b73d37', '#285488', '#913864', '#e8ad3d', '#ad452c', '#f1cc58', '#257979',
  '#5a438c', '#e9a452', '#326a40', '#2b5782', '#24526b', '#3d6a5b', '#e9b560', '#a04e31'];

export function paintDevelopedWalls(g: CanvasRenderingContext2D, lit: CanvasRenderingContext2D): void {
  const shops = ['Malle Mart', 'Chai Adda', 'Dosa Deck', 'Sona Stores', 'Mango Mandi', 'Kaaram Corner', 'Gully Bazaar', 'Mirapa Meals'];
  const tile = (row: number, bay: number, paint: () => void): void => {
    g.save();
    lit.save();
    const x = bay * 64, y = (ATLAS_ROWS - 1 - row) * 64;
    g.translate(x, y);
    lit.translate(x, y);
    paint();
    lit.restore();
    g.restore();
  };
  const rect = (colour: string, x: number, y: number, width: number, height: number): void => {
    g.fillStyle = colour;
    g.fillRect(x, y, width, height);
  };
  for (const [bay, plot] of plots.entries()) tile(DEVELOPED_ROWS.signs, bay, () => {
    rect('#335762', 0, 0, 64, 64);
    rect('#e0b878', 0, 5, 64, 3);
    rect('#e0b878', 0, 56, 64, 3);
    g.fillStyle = '#fff3d7';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 9px sans-serif';
    g.translate(64, 0);
    g.scale(-1, 1);
    g.fillText(plot.name, 32, 32, 58);
  });
  for (const [bay, name] of shops.entries()) {
    tile(DEVELOPED_ROWS.walls, bay, () => {
      rect('#ebe5de', 0, 0, 64, 4);
      rect('#e1dbd5', 10, 11, 44, 37);
      rect('#b5ada5', 14, 14, 36, 31);
      rect('#4b636d', 17, 17, 30, 25);
      rect('#879fa2', 19, 18, 26, 5);
      rect('#cec1ae', 30, 17, 2, 25);
      if (bay % 2 === 0) {
        rect('#665d55', 10, 37, 44, 2);
        for (let x = 12; x < 53; x += 6) rect('#665d55', x, 38, 1, 10);
        rect('#ddd0ba', 8, 48, 48, 4);
        rect('#b6a69b', 10, 52, 44, 2);
      }
      if (bay % 3 === 1) {
        lit.fillStyle = '#efc393';
        lit.fillRect(18, 22, 27, 17);
      }
    });
    tile(DEVELOPED_ROWS.shops, bay, () => {
      rect('#cfc0aa', 0, 0, 64, 64);
      rect(boards[bay], 3, 4, 58, 15);
      g.fillStyle = '#fff1dc';
      g.textAlign = 'center';
      g.font = 'bold 8px sans-serif';
      g.translate(64, 0);
      g.scale(-1, 1);
      g.fillText(name, 32, 14, 55);
      rect('#534c48', 6, 23, 52, 37);
      rect('#9a9390', 8, 25, 48, 33);
      for (let y = 28; y < 57; y += 4) rect('#685f5d', 8, y, 48, 1);
    });
    tile(DEVELOPED_ROWS.glass, bay, () => {
      rect('#c4b7a2', 0, 0, 64, 64);
      rect('#4e6870', 3, 10, 58, 43);
      rect('#769397', 5, 12, 54, 9);
      rect('#a4afaa', 31, 11, 2, 41);
      rect('#a4afaa', 3, 47, 58, 2);
    });
    tile(DEVELOPED_ROWS.parking, bay, () => {
      rect('#ddcdb6', 0, 0, 64, 64);
      rect('#4c494a', 5, 12, 54, 30);
      rect('#928a82', 5, 38, 54, 4);
      rect('#a47a4c', 5, 44, 54, 3);
    });
  }
}

export function paintSampleSigns(g: CanvasRenderingContext2D, telugu: boolean): void {
  g.save();
  for (const [i, { name, nameTe }] of signs.market.entries()) {
    const x = (i % 2) * 256, y = ATLAS_ROWS * 64 + Math.floor(i / 2) * 64;
    g.fillStyle = boards[i];
    g.fillRect(x, y, 256, 64);
    const ink = [4, 6, 9, 14].includes(i) ? '#352721' : '#fff4d6';
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.strokeRect(x + 5, y + 5, 246, 54);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = ink;
    g.font = 'bold 22px sans-serif';
    g.fillText(name, x + 128, y + 53, 231);
    if (telugu) {
      g.font = 'bold 23px "' + TELUGU_FONT + '"';
      g.fillText(nameTe, x + 128, y + 29, 231);
    }
  }
  g.restore();
}

/** Painted shop interiors have visible depth and keep the existing solid frontage. */
export function paintShopDisplays(g: CanvasRenderingContext2D): void {
  for (let bay = 0; bay < 8; bay++) {
    g.save();
    g.translate(bay % 4 * 128, ATLAS_ROWS * 64 + SIGN_HEIGHT + Math.floor(bay / 4) * DISPLAY_TILE_HEIGHT);
    const rect = (color: string | CanvasGradient, x: number, y: number, w: number, h: number): void => {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    };
    const poly = (color: string, ...points: [number, number][]): void => {
      g.fillStyle = color;
      g.beginPath();
      for (const [i, [x, y]] of points.entries()) {
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
    };
    const oval = (color: string, x: number, y: number, rx: number, ry: number): void => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    if (bay === 4) {
      rect('#565f5a', 0, 0, 128, 96);
      rect('#b9c5bc', 3, 5, 122, 87);
      for (const x of [6, 36, 66, 96]) {
        rect('#294349', x, 9, 26, 78);
        poly('#48686a', [x, 56], [x + 26, 32], [x + 26, 48], [x, 72]);
        rect('#a49668', x + 4, 73, 18, 3);
      }
      rect('#839a8e', 3, 30, 122, 2);
      rect('#5a6660', 0, 90, 128, 6);
      g.restore();
      continue;
    }
    rect('#3e3936', 0, 0, 128, 96);
    const closed = bay >= 6;
    const shutterBottom = closed ? 94 : 13;
    rect(bay === 7 ? '#756960' : '#687477', 3, 0, 122, shutterBottom);
    for (let y = 4; y < shutterBottom; y += 5) {
      rect('#4b5151', 3, y, 122, 1);
      rect('#8b8a81', 3, y + 1, 122, 1);
    }
    rect('#aaa094', 3, shutterBottom - 2, 122, 2);
    if (closed) {
      rect('#322b25', 56, 78, 16, 5);
      g.restore();
      continue;
    }

    rect('#654e3a', 20, 27, 88, 47);
    poly('#47392f', [3, 13], [20, 27], [20, 74], [3, 94]);
    poly('#47392f', [125, 13], [108, 27], [108, 74], [125, 94]);
    poly('#816348', [3, 13], [125, 13], [108, 27], [20, 27]);
    poly('#a47b58', [20, 74], [108, 74], [125, 94], [3, 94]);
    const light = g.createRadialGradient(64, 27, 2, 64, 35, 52);
    light.addColorStop(0, '#ffdb8bbd');
    light.addColorStop(1, '#ffdb8b00');
    rect(light, 20, 26, 88, 49);
    rect('#fff0b4', 47, 21, 34, 2);
    rect('#493126', 22, 54, 84, 3);
    rect('#4c3224', 22, 73, 84, 4);
    rect('#b88356', 18, 73, 92, 2);

    if (bay === 0) {
      for (const [x, y] of [[28, 55], [54, 56], [41, 69], [74, 68], [18, 76]]) {
        poly('#c89d58', [x + 4, y], [x + 18, y], [x + 23, y + 11], [x + 20, y + 17], [x + 2, y + 17], [x, y + 11]);
        rect('#eac17a', x + 4, y + 2, 14, 2);
        rect('#755039', x + 6, y + 11, 11, 2);
      }
    } else if (bay === 1 || bay === 3) {
      const fabric = ['#d84c4e', '#d7a44e', '#48a593', '#557bbb', '#bf6896', '#ea8a47'];
      for (const [i, color] of fabric.entries()) {
        const x = 23 + (i % 3) * 27, y = i < 3 ? 46 : 65;
        rect(color, x + 4, y - 5, 17, 10);
        oval('#e5c38d', x + 4, y, 5, 5);
        oval(color, x + 4, y, 3, 3);
        rect('#eac67a', x + 14, y - 5, 1, 10);
      }
      if (bay === 3) {
        for (let x = 85; x <= 106; x += 7) {
          oval('#eeb749', x, 81, 4, 6);
          oval('#705146', x, 81, 2.5, 4);
        }
      }
    } else if (bay === 2) {
      const goods = ['#bc602a', '#dcab35', '#858641', '#ad4430'];
      for (const [i, color] of goods.entries()) {
        const x = 25 + i * 18, y = i % 2 ? 71 : 53;
        rect('#ead4a0', x, y - 13, 13, 13);
        rect(color, x + 1, y - 9, 11, 8);
        rect('#ce4e34', x - 1, y - 15, 15, 3);
        rect('#f1d27e', x + 2, y - 7, 8, 2);
      }
    } else {
      for (const [x, y, r] of [[36, 53, 8], [61, 53, 10], [84, 52, 7], [42, 74, 12], [76, 73, 13], [95, 88, 10]]) {
        poly('#aba69a', [x - r, y - 11], [x + r, y - 11], [x + r - 3, y], [x - r + 3, y]);
        oval('#e1d7be', x, y - 11, r, 3);
        oval('#76685a', x, y - 11, r - 2, 1.5);
      }
    }
    rect('#62564b', 0, 93, 128, 3);
    g.restore();
  }
}

/** Wall tiles use a neutral plaster ground. The building supplies the paint color. */
export function paintSampleWalls(g: CanvasRenderingContext2D): void {
  g.save();
  for (let bay = 0; bay < 8; bay++) {
    for (const kind of ['wood', 'worn', 'porch', 'terrace', 'balcony'] as const) {
      g.save();
      g.translate(bay * 64, (ATLAS_ROWS - 1 - SAMPLE_ROWS[kind]) * 64);
      const rect = (c: string, x: number, y: number, w: number, h: number): void => {
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
      };
      const window = (x: number, y: number, w: number, h: number): void => {
        rect('#d7d3ca', x, y, w, h);
        rect('#3f4547', x + 2, y + 3, w - 4, h - 6);
        for (let dx = 5; dx < w - 3; dx += 5) rect('#a6a39a', x + dx, y + 3, 1, h - 6);
      };
      const door = (x: number, y: number, w: number): void => {
        rect('#c5b8a6', x - 2, y - 2, w + 4, 66 - y);
        rect('#674332', x, y, w, 64 - y);
        for (let stripe = 2; stripe < w; stripe += 4) rect('#92674c', x + stripe, y + 1, 2, 63 - y);
        rect('#bf9b53', x + w - 6, y + 20, 2, 3);
      };
      const shutter = (x: number, y: number, w: number): void => {
        rect('#343438', x, y, w, 64 - y);
        const end = 63;
        rect('#697277', x + 1, y, w - 2, end - y);
        for (let n = y + 3; n < end; n += 3) rect('#444a4b', x + 1, n, w - 2, 1);
        rect('#aaa19a', x + 1, end - 1, w - 2, 1.5);
        rect('#be9f74', x + w / 2 - 2, end - 5, 4, 2);
      };
      rect('#ffffff', 0, 0, 64, 64);
      if (kind === 'porch') {
        rect('#e2dfd7', 0, 3, 64, 5);
        rect('#cdc8c0', 0, 56, 64, 8);
        window(5, 22, 25, 29);
        door(38, 16, 18);
      } else if (kind === 'terrace') {
        rect('#e2dfd7', 0, 3, 64, 5);
        if (bay === 4) {
          rect('#8daba2', 13, 0, 38, 64);
          rect('#35595b', 18, 0, 28, 64);
          for (const y of [5, 22, 39, 56]) rect('#a4b7a5', 18, y, 28, 2);
        } else if (bay >= 5) {
          window(5, 19, 54, 28);
          rect('#aaa89e', 0, 55, 64, 3);
        } else {
          window(7, 15, 20, 28);
          window(37, 15, 20, 28);
        }
      } else {
        // Uneven plaster washes at the base and under the eaves, tinted with the wall.
        if (kind === 'wood' || bay >= 4) {
          const patch = (x: number, y: number, flip: number): void => {
            g.fillStyle = '#d8d3c9';
            g.beginPath();
            for (const [i, [dx, dy]] of [[0, 0], [15, -2], [21, 1], [25, 5], [15, 8], [4, 6]].entries()) {
              if (i === 0) g.moveTo(x + dx * flip, y + dy);
              else g.lineTo(x + dx * flip, y + dy);
            }
            g.closePath();
            g.fill();
          };
          patch(2 + bay * 3, kind === 'wood' ? 57 : 4, 1);
          if (kind === 'wood') patch(58, 53, -1);
        }
        if (kind === 'wood') {
          if (bay % 3 === 1) shutter(18, 22, 28);
          else {
            door(bay % 2 ? 27 : 12, 20, 20);
            window(bay % 2 ? 7 : 43, 29, 12, 14);
          }
        } else if (kind === 'balcony') {
          door(24, 15, 16);
          window(6, 23, 13, 21);
          window(45, 23, 13, 21);
        } else window(17, 16, 30, 30);
      }
      g.restore();
    }
  }
  g.restore();
}
