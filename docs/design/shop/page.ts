// Makes the image with all the shop's pictures (public/shop/pictures.webp) from the game's models.
import { PICTURES, PICTURE_COLS, PICTURE_ROWS } from '../../../src/ui/shopPictures';
import { picture, riderPicture } from './pictures';

const CELL = 192;
const c = document.createElement('canvas');
c.width = PICTURE_COLS * CELL;
c.height = PICTURE_ROWS * CELL;
const g = c.getContext('2d')!;
g.imageSmoothingQuality = 'high';
for (const [i, id] of PICTURES.entries()) {
  const im = new Image();
  im.src = id === 'rider' ? riderPicture() : picture(id);
  await im.decode();
  g.drawImage(im, (i % PICTURE_COLS) * CELL + 2, Math.floor(i / PICTURE_COLS) * CELL + 2, CELL - 4, CELL - 4);
}
const out = new Image();
out.src = c.toDataURL('image/webp', 0.86);
document.body.append(out);
document.body.dataset.ready = '1';
