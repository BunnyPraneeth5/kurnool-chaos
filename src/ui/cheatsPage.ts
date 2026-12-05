// The Maayalu (cheats) app on SeemaFonu (task F.11): type a code, pay, and it happens. The host
// switches cheats on or off for the room; solo they are always on. All text is set with
// textContent.

import type { Game } from '../game';
import { btn, h, type MenuPage } from './menu';
import { CHEATS } from '../modes/cheats';
import { price } from '../economy/wallet';

export function cheatsPage(game: Game, refresh: () => void): MenuPage {
  let msg = '';
  let bad = false;
  let typed = '';
  return {
    id: 'cheats',
    title: 'Maayalu (Cheats)',
    render() {
      const fr = game.freeRound;
      const solo = !fr.myId;
      const out: HTMLElement[] = [];

      const sw = h('div', 'card chsw');
      const st = h('div');
      st.append(h('small', '', solo ? 'Solo' : 'Cheats in this room'), h('b', fr.cheatsOn ? 'on' : 'off', fr.cheatsOn ? 'On' : 'Off'));
      sw.append(st);
      if (!solo) {
        if (fr.isHost()) {
          const t = btn(fr.cheatsOn ? 'Turn off' : 'Turn on', fr.cheatsOn ? '' : 'primary', () => {
            fr.setCheats(!fr.cheatsOn);
            refresh();
          });
          t.setAttribute('aria-pressed', String(fr.cheatsOn));
          sw.append(t);
        } else sw.append(h('span', 'note', 'The host decides'));
      } else sw.append(h('span', 'note', 'Always on'));
      out.push(sw);

      const form = h('form', 'chform');
      const input = h('input');
      Object.assign(input, { type: 'text', value: typed, placeholder: 'Type a code', autocomplete: 'off', spellcheck: false, maxLength: 20, enterKeyHint: 'go' });
      input.setAttribute('autocapitalize', 'characters');
      input.setAttribute('aria-label', 'Cheat code');
      input.addEventListener('input', () => (typed = input.value));
      const go = btn('Use', 'primary');
      go.type = 'submit';
      form.append(input, go);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const r = game.cheats.enter(input.value);
        msg = r.msg;
        bad = !r.ok;
        if (r.ok) typed = '';
        refresh();
        if (!r.ok) document.querySelector<HTMLInputElement>('#menu .chform input')?.focus();
      });
      out.push(form);
      if (msg) out.push(h('p', bad ? 'shopmsg bad' : 'shopmsg', msg));

      const head = h('h3', '', 'Codes ');
      head.append(h('span', 'te', 'మాయ మాటలు'));
      out.push(head);
      const list = h('ul', 'shoplist');
      for (const c of CHEATS) {
        const li = h('li', 'shopitem');
        const text = h('div', 'si');
        const name = h('b', '', `${c.name} `);
        name.append(h('span', 'te', c.te));
        text.append(name, h('span', '', c.about), h('kbd', '', c.code));
        li.append(text, h('em', 'chprice', price(c.price)));
        list.append(li);
      }
      out.push(list);
      out.push(h('p', 'note', 'Each code costs money every time. Big heads show on every friend’s screen; tomato rain splashes whoever is near you.'));
      return out;
    },
  };
}
