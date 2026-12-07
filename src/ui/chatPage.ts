// The Kaburulu (Chat) app on SeemaFonu, in a room (Phase L): a box to type in, ready-made lines
// for thumbs (the keyboard covers a phone held sideways) and the last messages. Players open
// from here too. All text is set with textContent.

import { CHAT_MAX, EMOTES } from '../net/roomTypes';
import type { ChatUi } from './chat';
import { btn, h, type MenuPage } from './menu';

const QUICK = ['Ekkadunnav ra?', 'Ikkadiki ra!', 'Help cheyyi ra!', 'Police vacharu!', 'Dammunte ra!', 'Sorry ra 😂'];

export function chatPage(chat: ChatUi, share: () => void, refresh: () => void): MenuPage {
  const log = h('div', 'ctlog');
  // Messages land in the list on their own, so a half-typed line is never disturbed.
  const drawLog = (): void => {
    log.replaceChildren(
      ...[...chat.log].reverse().map((l) => {
        const p = h('p', l.nick ? '' : 'note');
        if (l.nick) {
          const who = h('b', '', l.nick);
          who.style.color = l.colour;
          p.append(who, ' ');
        }
        p.append(l.text);
        return p;
      }),
    );
  };
  chat.onLog = drawLog;
  let typed = '';
  let bad = false;
  const send = (text: string, emote: boolean): void => {
    bad = !chat.say(text, emote);
    if (!bad && !emote && text === typed) typed = '';
    refresh();
  };
  return {
    id: 'chat',
    title: 'Chat',
    render() {
      const old = document.activeElement;
      const typing = old instanceof HTMLInputElement && !!old.closest('#menu .ctform');
      const form = h('form', 'chform ctform');
      const input = h('input');
      Object.assign(input, { type: 'text', value: typed, placeholder: 'Em chepthav?', autocomplete: 'off', spellcheck: false, maxLength: CHAT_MAX, enterKeyHint: 'send' });
      input.setAttribute('aria-label', 'Chat message');
      input.addEventListener('input', () => (typed = input.value));
      const go = btn('Send', 'primary');
      go.type = 'submit';
      form.append(input, go);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        typed = input.value.trim();
        if (typed) send(typed, false);
      });
      if (typing) queueMicrotask(() => input.focus({ preventScroll: true }));

      const emotes = h('div', 'ctemotes');
      for (const e of EMOTES) emotes.append(btn(e, '', () => send(e, true)));
      const quick = h('div', 'ctquick');
      for (const q of QUICK) quick.append(btn(q, '', () => send(q, false)));
      drawLog();
      const out: HTMLElement[] = [form];
      if (bad) out.push(h('p', 'shopmsg bad', 'Not sent: wait a moment (or you are reconnecting)'));
      out.push(quick, emotes, log, btn('Invite friends', 'primary ctshare', share));
      return out;
    },
  };
}
