// The bill after an arrest (a police challan) or a knock-out (a hospital bill), task F.3: a small
// paper slip that goes away by itself and never takes a tap.

import type { Bill } from '../economy/rules';
import { h } from './menu';

const SHOW_MS = 7000;
let el: HTMLElement | null = null;
let timer = 0;

export function showBill(b: Bill, paid: number, place: string | null, lost: string | null): void {
  if (!el) {
    el = h('div');
    el.id = 'bill';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  const challan = b.kind === 'challan';
  el.className = b.kind;
  el.replaceChildren(h('b', 'bt', challan ? 'Police challan' : 'Hospital bill'));
  // The same hospital bill at every hospital; the toast says which one it was.
  if (challan && place) el.append(h('small', '', place));
  const row = (label: string, value: string, cls = ''): void => {
    const r = h('p', cls);
    r.append(h('span', '', label), h('em', '', value));
    el!.append(r);
  };
  for (const [label, n] of b.lines) row(label, n === 0 ? '–' : String(n));
  row(paid < b.due ? 'Paid all you had' : 'Paid', `🪙 ${paid}`, 'sum');
  if (lost) row('Lost', lost);
  el.hidden = false;
  clearTimeout(timer);
  timer = window.setTimeout(() => (el!.hidden = true), SHOW_MS);
}
