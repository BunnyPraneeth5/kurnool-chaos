import { block } from '../police/stations';
import type { Builder } from './plans';

const plain: Builder = (p, s) => {
  const [w, d] = s.plot;
  p.house.box(w * 0.7, 6, d * 0.5, 0xeadfc6, [0, 3, -d * 0.6], undefined, 0);
  p.yard.box(1, 1, 1, 0x8d857a, [w / 2 - 2, 0.5, -2], undefined, 0);
  block(p, -w * 0.35, w * 0.35, -d * 0.85, -d * 0.35, 6);
};

export const OFFICES = {
  collectorate: plain,
  municipal: plain,
  court: plain,
  post: plain,
  parishad: plain,
  museum: plain,
  science: plain,
  library: plain,
} satisfies Record<string, Builder>;
