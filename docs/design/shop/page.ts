// All screens of the shop sample side by side; each one can be tapped through.
import { RoadGraph } from '../../../src/ai/graph';
import { loadMap } from '../../../src/map/loadMap';
import { h } from '../../../src/ui/menu';
import { ShopSample, type Way } from './screens';
import { wayTo } from './way';

function phone(title: string, s: ShopSample): HTMLElement {
  const fig = h('figure'), root = h('div'), frame = h('div', 'pframe'), top = h('div', 'pstatus'), right = h('span', 'pright'), bars = h('span', 'pbars'), batt = h('span', 'pbatt'), main = h('div', 'mmain'), nav = h('div', 'pnav');
  root.id = 'menu';
  bars.append(h('i'), h('i'), h('i'), h('i'));
  batt.append(h('i'));
  right.append(bars, batt);
  top.append(h('b', '', '21:59'), h('span', 'pisland'), right);
  main.append(s.root);
  nav.append(h('button', 'phomebtn'));
  frame.append(top, main, nav);
  root.append(frame);
  fig.append(h('figcaption', '', title), root);
  return fig;
}

const map = await loadMap('/map/kurnool.json');
const way: Way = wayTo(new RoadGraph(map), map, map.spawn.x, map.spawn.z);
const make = (view: 'shop' | 'cart' | 'track', tab: ShopSample['tab'], things: [string, number][]): ShopSample => {
  const s = new ShopSample(view, way);
  s.tab = tab;
  for (const [id, n] of things) s.cart.set(id, n);
  s.draw();
  return s;
};
const bag: [string, number][] = [['balloon', 2], ['slipper', 1], ['ragi', 1]];
await document.fonts.load("800 20px 'Baloo 2'");
document.getElementById('stage')!.append(
  phone('1. Shop', make('shop', 'weapon', bag)),
  phone('2. Cart', make('cart', 'weapon', bag)),
  phone('3. Tracking', make('track', 'weapon', bag)),
  phone('4. Ammo', make('shop', 'ammo', [])),
  phone('5. Food', make('shop', 'food', [['ragi', 1]])),
  phone('6. Vehicles', make('shop', 'vehicle', [])),
);
document.body.dataset.ready = '1';
