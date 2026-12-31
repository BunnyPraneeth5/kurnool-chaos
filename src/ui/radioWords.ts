import { h } from './menu';
import { dock } from './dock';

let box: HTMLElement | null = null;

/** What the vehicle radio is saying (A.13), at the bottom of the screen; null takes it away. */
export function showRadioWords(text: string | null): void {
  if (!box) {
    if (!text) return;
    box = h('div');
    box.id = 'radiowords';
    box.setAttribute('role', 'status');
    dock().append(box);
  }
  box.hidden = !text;
  if (text) box.replaceChildren(h('b', '', '📻 Kaburulu FM'), h('span', '', text));
}
