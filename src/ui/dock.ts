/**
 * The bottom middle of the screen (Bunny, 2026-12-31): every message and mission line stacks up here,
 * small, so none covers the road ahead or another one. How they stack is in style.css (#dock).
 */
export function dock(): HTMLElement {
  const el = document.getElementById('dock');
  if (!el) throw new Error('No #dock in index.html');
  return el;
}
