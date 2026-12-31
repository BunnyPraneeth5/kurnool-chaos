// Small pictures of everything Chitikelo sells, in one image (public/shop/pictures.webp). They are
// taken from the game's own models by docs/design/shop/index.html: open it and save the image again
// when a model changes or the shop sells something new.
import { h } from './menu';

/** The cells of the image in reading order. */
export const PICTURES = [
  'slipper', 'tomato', 'balloon', 'bat', 'lathi', 'coconut',
  'grease', 'cracker', 'karam', 'pistol', 'grenade', 'shotgun',
  'rifle', 'rocket', 'ammo-pistol', 'ammo-shotgun', 'ammo-rifle', 'ammo-rocket',
  'ragi', 'pulusu', 'bicycle', 'bullockCart', 'bike', 'auto',
  'car', 'suv', 'lorry', 'bus', 'sports', 'rider',
] as const;
export const PICTURE_COLS = 6;
export const PICTURE_ROWS = PICTURES.length / PICTURE_COLS;

/** One picture, as a square that fills its box. */
export function shopPicture(id: string): HTMLElement {
  const i = (PICTURES as readonly string[]).indexOf(id);
  if (i < 0) throw new Error(`No shop picture of ${id}`);
  const s = h('span', 'ck-im');
  s.style.backgroundPosition = `${((i % PICTURE_COLS) / (PICTURE_COLS - 1)) * 100}% ${(Math.floor(i / PICTURE_COLS) / (PICTURE_ROWS - 1)) * 100}%`;
  return s;
}
