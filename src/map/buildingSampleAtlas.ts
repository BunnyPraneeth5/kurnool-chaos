import { TELUGU_FONT } from '../util/fonts';

export const SAMPLE_ROWS = { wood: 8, worn: 9, porch: 10, shop: 11, terrace: 12 };
export const ATLAS_ROWS = 13;

const shops = [
  ['MATTI POTS', 'మట్టి కుండలు'], ['JONNA GRAIN', 'జొన్న గింజలు'], ['MOGGA CLOTH', 'మొగ్గ వస్త్రాలు'], ['CHIGURU BITES', 'చిగురు తినుబండారాలు'],
  ['GAMPA GOODS', 'గంప సరుకులు'], ['VELUGU LAMPS', 'వెలుగు దీపాలు'], ['ERUPU SNACKS', 'ఎరుపు చిరుతిళ్లు'], ['CHETTU GOODS', 'చెట్టు సరుకులు'],
];
const paints = ['#d8b79a', '#a7bcb2', '#d3ac9f', '#e0cc9e', '#b4b2cc', '#c89a81', '#bcc0a0', '#dbd5bc'];
const boards = ['#335749', '#944138', '#355776', '#773c57', '#465342', '#88562c', '#9f4a37', '#355d63'];

/** Extra bays in the city's shared wall atlas. Tile coordinates have a two-pixel gutter for mip filtering. */
export function paintBuildingSamples(g: CanvasRenderingContext2D, telugu: boolean): void {
  g.save();
  for (let bay = 0; bay < 8; bay++) {
    for (const [kind, row] of Object.entries(SAMPLE_ROWS)) {
      if (telugu && kind !== 'shop') continue;
      g.save();
      g.translate(bay * 64, (ATLAS_ROWS - 1 - row) * 64);
      const rect = (c: string, x: number, y: number, w: number, h: number): void => {
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
      };
      if (kind === 'shop') {
        rect('#dfc8a2', 0, 0, 64, 64);
        rect('#857563', 0, 24, 64, 40);
        rect('#242529', 4, 26, 56, 38);
        rect(boards[bay], 2, 2, 60, 16);
        rect('#e7c280', 2, 18, 60, 2);
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        g.fillStyle = '#fff2d0';
        g.font = 'bold 7.5px sans-serif';
        g.fillText(shops[bay][0], 32, 16, 54);
        if (telugu) {
          g.font = 'bold 8px "' + TELUGU_FONT + '"';
          g.fillText(shops[bay][1], 32, 9, 54);
        }
        const half = bay % 3 !== 1;
        if (half) {
          rect('#573e32', 6, 53, 52, 9);
          rect('#856b4e', 7, 47, 50, 2);
          for (let n = 0; n < 6; n++) rect(['#a77652', '#627c69', '#b19557'][n % 3], 9 + n * 8, 49 + n % 2 * 2, 5, 5);
        }
        const end = half ? 43 : 62;
        rect(half ? '#655a53' : '#54646b', 6, 26, 52, end - 25);
        for (let y = 28; y < end; y += 3) rect('#3e4344', 6, y, 52, 1);
        rect('#958a77', 6, end - 1, 52, 2);
        rect('#af9270', 19, end - 5, 4, 2);
      } else if (kind === 'terrace') {
        rect(paints[(bay + 3) % 8], 0, 0, 64, 64);
        rect('#e8d3b7', 0, 3, 64, 6);
        rect('#d0b49d', 0, 56, 64, 8);
        for (const x of [7, 37]) {
          rect('#ebd7bb', x, 14, 20, 27);
          rect('#595b61', x + 2, 18, 16, 20);
          for (let dx = 4; dx < 18; dx += 3) rect('#9a8e83', x + dx, 18, 1, 20);
          rect('#c4a891', x - 2, 41, 24, 3);
        }
      } else if (kind === 'porch') {
        rect(paints[(bay + 3) % 8], 0, 0, 64, 64);
        rect('#e9d2b7', 0, 2, 64, 5);
        rect('#e8d9ca', 0, 55, 64, 9);
        rect('#917475', 4, 22, 26, 29);
        rect('#48372e', 7, 25, 20, 25);
        for (let y = 28; y < 49; y += 5) rect('#a28872', 7, y, 20, 1);
        rect('#6e7167', 36, 17, 20, 46);
        rect('#4d645e', 38, 20, 16, 43);
        rect('#c2ad85', 50, 43, 2, 3);
        rect('#b3987e', 34, 16, 24, 3);
      } else {
        rect(paints[bay], 0, 0, 64, 64);
        rect('#c39d87', 0, 60, 64, 4);
        rect('#e2c6aa', 0, 1, 64, 3);
        for (let i = 0; i < 17; i++) {
          const x = (i * 23 + bay * 11) % 59, y = (i * 17 + bay * 5) % 55;
          rect(i % 3 ? '#b59b88' : '#cfae91', x, y, 2 + i % 7, 1 + i % 3);
        }
        if (kind === 'wood') {
          const x = bay % 2 ? 27 : 12;
          rect('#926e5a', x - 3, 17, 26, 47);
          rect('#5c392d', x, 20, 20, 44);
          for (let n = 0; n < 5; n++) rect(n % 2 ? '#8d5b40' : '#724a37', x + 1 + n * 4, 21, 2, 42);
          rect('#ad8b58', x + 14, 44, 3, 3);
          rect('#8c7564', x - 4, 60, 28, 4);
          rect('#54443c', bay % 2 ? 7 : 43, 30, 11, 14);
        } else {
          rect('#ab826b', 15, 15, 34, 32);
          rect('#604338', 18, 18, 28, 26);
          rect(bay % 2 ? '#52695d' : '#536778', 20, 20, 11, 22);
          rect('#3b3637', 32, 20, 11, 22);
          rect('#dec4a7', 13, 46, 38, 4);
        }
      }
      g.restore();
    }
  }
  g.restore();
}
