// SeemaFonu Shop and Garage apps (task F.5). The shop sells weapons and ammo (a delivery rider
// brings them) and vehicles (left on a road near you); the garage lists the vehicles you
// bought that are still in one piece and brings one to you. All text is set with textContent.

import type { Game } from '../game';
import { btn, h, type MenuPage } from './menu';
import { SHOP, cannotBuy, priceFor, type ShopKind } from '../economy/shop';
import { moneyName, price } from '../economy/wallet';

const SECTIONS: { kind: ShopKind; title: string; te: string; note: string }[] = [
  { kind: 'weapon', title: 'Weapons', te: 'ఆయుధాలు', note: 'A rider on a green scooter brings them. Anyone can knock the rider off and take your parcel.' },
  { kind: 'ammo', title: 'Ammo', te: 'తూటాలు', note: '' },
  { kind: 'food', title: 'Food', te: 'భోజనం', note: 'Hot from the stall, by the same rider.' },
  { kind: 'vehicle', title: 'Vehicles', te: 'వాహనాలు', note: 'Left on the road ahead of you. Yours until it blows up.' },
];

export function shopPage(game: Game, refresh: () => void): MenuPage {
  let msg = '';
  let bad = false;
  return {
    id: 'shop',
    title: 'Shop',
    render() {
      const out: HTMLElement[] = [];
      const top = h('div', 'shoptop');
      const wallet = h('p', 'wallet');
      wallet.append(h('span', '', 'Wallet'), h('b', '', `🪙 ${game.econ.wallet.money} ${moneyName(game.econ.wallet.money)}`));
      top.append(wallet);
      const me = game.car ?? game.player;
      const away = game.econ.deliveries.nearestOnWay(me.x, me.z);
      if (away !== null) top.append(h('p', 'onway', `🛵 Rider on the way: ${Math.round(away)} m`));
      if (msg) top.append(h('p', bad ? 'shopmsg bad' : 'shopmsg', msg));
      out.push(top);
      for (const s of SECTIONS) {
        const head = h('h3', '', s.title);
        head.append(h('span', 'te', ` ${s.te}`));
        out.push(head);
        if (s.note) out.push(h('p', 'note', s.note));
        const list = h('ul', 'shoplist');
        for (const item of SHOP.filter((i) => i.kind === s.kind)) {
          const li = h('li', 'shopitem');
          const text = h('div', 'si');
          text.append(h('b', '', item.name), h('span', '', item.about));
          const why = cannotBuy(item, game.econ.wallet.money, game.combat.inv);
          const cost = priceFor(item, game.combat.inv);
          const buy = btn(cost ? price(cost) : 'Free', 'buy', () => {
            const r = game.econ.buy(item);
            msg = r.msg;
            bad = !r.ok;
            refresh();
          });
          buy.disabled = !!why;
          if (why) buy.title = why;
          li.append(text, buy);
          list.append(li);
        }
        out.push(list);
      }
      return out;
    },
  };
}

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
        out.push(h('p', 'note', 'Nothing here yet. Vehicles you buy in the Shop stay yours until they blow up, even after you are knocked out.'));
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
