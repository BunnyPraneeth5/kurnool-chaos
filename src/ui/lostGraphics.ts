import { showNotice } from './status';

// The phone can take the graphics away (little memory, or the game was in the background):
// the picture freezes for good and nothing says why. Three.js asks for them back and rebuilds
// everything if the phone agrees, usually in a moment. If it takes longer, say so and offer a
// reload; a room link stays in the address, so the reload goes back to the same room.

/** Wait this long for the graphics to come back by themselves before saying anything. */
const WAIT_MS = 1500;

/** `onChange(true)` when the graphics go, `onChange(false)` when they are back. */
export function watchGraphics(canvas: HTMLCanvasElement, roomCode: () => string, onChange: (lost: boolean) => void): void {
  let timer = 0;
  let close: (() => void) | null = null;
  canvas.addEventListener('webglcontextlost', () => {
    onChange(true);
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const code = roomCode();
      close = showNotice(
        'Graphics stopped',
        `Your device stopped the 3D picture, usually because memory ran low. Close other apps, then reload.${code ? ` You will go back to room ${code}.` : ''}`,
        [{ label: 'Reload', run: () => location.reload() }],
      );
    }, WAIT_MS);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(timer);
    close?.();
    close = null;
    onChange(false);
  });
}
