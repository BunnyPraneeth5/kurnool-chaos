import { TELUGU_FONT } from '../util/fonts';

export const SAMPLE_ROWS = { wood: 8, worn: 9, porch: 10, shop: 11, terrace: 12, balcony: 13, sign: 14 } as const;
export const ATLAS_ROWS = SAMPLE_ROWS.sign;
export const SIGN_HEIGHT = 256;

// All names are fictional. Each Telugu line names the same shop as the English line.
const shops = [
  ['Sri Vennela Kirana', 'శ్రీ వెన్నెల కిరాణా'],
  ['Siri Cloth Stores', 'సిరి వస్త్ర దుకాణం'],
  ['Navaruchi Tiffins', 'నవరుచి టిఫిన్లు'],
  ['Sri Tulasi Bangles', 'శ్రీ తులసి గాజులు'],
  ['Navadeepam Electricals', 'నవదీపం ఎలక్ట్రికల్స్'],
  ['Madhura Sweets', 'మధుర స్వీట్స్'],
  ['Harivillu Stationery', 'హరివిల్లు స్టేషనరీ'],
  ['Sri Sravani Footwear', 'శ్రీ శ్రావణి ఫుట్‌వేర్'],
] as const;
const boards = ['#246d51', '#b73d37', '#285488', '#913864', '#e8ad3d', '#ad452c', '#f1cc58', '#257979'];

export function paintSampleSigns(g: CanvasRenderingContext2D, telugu: boolean): void {
  g.save();
  for (const [i, [english, label]] of shops.entries()) {
    const x = (i % 2) * 256, y = ATLAS_ROWS * 64 + Math.floor(i / 2) * 64;
    g.fillStyle = boards[i];
    g.fillRect(x, y, 256, 64);
    const ink = i === 4 || i === 6 ? '#352721' : '#fff4d6';
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.strokeRect(x + 5, y + 5, 246, 54);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = ink;
    g.font = 'bold 20px sans-serif';
    g.fillText(english, x + 128, y + 52, 231);
    if (telugu) {
      g.font = 'bold 21px "' + TELUGU_FONT + '"';
      g.fillText(label, x + 128, y + 29, 231);
    }
  }
  g.restore();
}

/** Wall tiles use a neutral plaster ground. The building supplies the paint color. */
export function paintSampleWalls(g: CanvasRenderingContext2D): void {
  g.save();
  for (let bay = 0; bay < 8; bay++) {
    for (const kind of ['wood', 'worn', 'shop', 'porch', 'terrace', 'balcony'] as const) {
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
      const shutter = (x: number, y: number, w: number, half: boolean): void => {
        rect('#343438', x, y, w, 64 - y);
        const end = half ? 39 : 63;
        if (half) {
          rect('#6b4f38', x + 1, 52, w - 2, 10);
          for (let n = 0; n < 6; n++) rect(['#aa7e54', '#749080', '#c0a35d'][n % 3], x + 3 + n * (w - 5) / 6, 49 + n % 2 * 3, 4, 4);
        }
        rect('#697277', x + 1, y, w - 2, end - y);
        for (let n = y + 3; n < end; n += 3) rect('#444a4b', x + 1, n, w - 2, 1);
        rect('#aaa19a', x + 1, end - 1, w - 2, 1.5);
        rect('#be9f74', x + w / 2 - 2, end - 5, 4, 2);
      };
      rect('#ffffff', 0, 0, 64, 64);
      if (kind === 'shop') {
        shutter(0, 0, 64, bay % 3 !== 1);
      } else if (kind === 'porch') {
        rect('#e2dfd7', 0, 3, 64, 5);
        rect('#cdc8c0', 0, 56, 64, 8);
        window(5, 22, 25, 29);
        door(38, 16, 18);
      } else if (kind === 'terrace') {
        rect('#e2dfd7', 0, 3, 64, 5);
        window(7, 15, 20, 28);
        window(37, 15, 20, 28);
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
          if (bay % 3 === 1) shutter(18, 22, 28, false);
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
