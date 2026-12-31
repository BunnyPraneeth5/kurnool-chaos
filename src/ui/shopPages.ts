// Garage app (task F.5): the vehicles you bought that are still in one piece; brings one to you.
// The shop is in chitikelo.ts. All text is set with textContent.

import type { Game } from '../game';
import { btn, h, type MenuPage } from './menu';

export function garagePage(game: Game, refresh: () => void): MenuPage {
  let msg = '';
  return {
    id: 'garage',
    title: 'Garage',
    render() {
      game.econ.garageNews = false;
      const out: HTMLElement[] = [];
      const cars = game.econ.garage;
      if (!cars.length) {
        out.push(h('p', 'note', 'Okka bandi kuda ledu ra. Vehicles you buy in the Shop stay yours until they blow up, even after you are knocked out. Park up to three in the garage of your home in Seema Villas and they are there next time you play alone.'));
        return out;
      }
      if (msg) out.push(h('p', 'shopmsg', msg));
      const list = h('ul', 'shoplist');
      const me = game.car ?? game.player;
      for (const v of cars) {
        const li = h('li', 'shopitem');
        const text = h('div', 'si');
        const where = game.car === v ? 'You are driving it' : `${Math.round(Math.hypot(v.x - me.x, v.z - me.z))} m away`;
        text.append(h('b', '', v.t.name), h('span', '', `${where} · health ${Math.round(v.hp)}`));
        const bring = btn('Bring here', 'buy', () => {
          msg = game.econ.bringHere(v);
          refresh();
        });
        bring.disabled = game.car === v;
        li.append(text, bring);
        list.append(li);
      }
      out.push(list);
      return out;
    },
  };
}
