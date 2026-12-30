// Bright light (Bunny, 2026-12-30). With high graphics the picture is first drawn into a buffer
// that can hold light far brighter than white (glow.ts), and lamps are drawn that bright, so they
// glow. Without it (phones) a lamp brighter than white would only lose its colour, so it stays as
// it was. Materials ask here which of the two it is.

let on = false;
const listeners: ((on: boolean) => void)[] = [];
/** For shaders: 1 when lamps may be brighter than white, else 0. */
export const hdrUniform = { value: 0 };

export function setHdr(value: boolean): void {
  on = value;
  hdrUniform.value = value ? 1 : 0;
  for (const cb of listeners) cb(value);
}

/** Calls back now, and again if it changes (a slow device turns it off while playing). */
export function whenHdr(cb: (on: boolean) => void): void {
  listeners.push(cb);
  cb(on);
}

/** `bright` when lamps may be brighter than white, else 1: multiply a lamp's colour by it. */
export function lampBoost(bright: number): number {
  return on ? bright : 1;
}
