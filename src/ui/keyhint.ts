// Laptop key hints (U.3): "W/S walk · E get in" drawn as small keycaps with their action.
// Only touches the DOM when the text changes.

const KEY = /^(?:[A-Z]|Esc|Space|Shift)(?:[/+](?:[A-Z]|Shift|Space))*$/;

export function setKeyHint(el: HTMLElement, text: string): void {
  if (el.dataset.t === text) return;
  el.dataset.t = text;
  el.replaceChildren();
  for (const part of text.split(' · ')) {
    const item = document.createElement('span');
    const sp = part.indexOf(' ');
    const first = sp > 0 ? part.slice(0, sp) : part;
    if (sp > 0 && KEY.test(first)) {
      const k = document.createElement('kbd');
      k.textContent = first;
      item.append(k, document.createTextNode(part.slice(sp + 1)));
    } else {
      item.textContent = part;
    }
    el.append(item);
  }
}
