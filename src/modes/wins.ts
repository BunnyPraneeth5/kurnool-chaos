// Bosses you have beaten, kept on this phone (Bunny, 2026-12-30: "win saved on that phone").
// Only the names are kept: { "old-city": true }.

const KEY = 'kc-wins';

function read(): Record<string, boolean> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function hasWon(area: string): boolean {
  return read()[area] === true;
}

/** Remember a win. `first`: not won before on this phone; `saved`: this browser could keep it. */
export function saveWin(area: string): { first: boolean; saved: boolean } {
  const all = read();
  if (all[area] === true) return { first: false, saved: true };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [area]: true }));
    return { first: true, saved: true };
  } catch {
    return { first: true, saved: false };
  }
}
