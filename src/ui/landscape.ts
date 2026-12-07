// Landscape on mobiles (Phase L, Bunny 2026-12-08): the game is played sideways. The start
// screen works upright too (friends open the link from WhatsApp); Play or Join goes full screen
// and locks landscape where the browser allows it (Android). Where it does not (iPhones, or the
// player left full screen), an upright phone shows "turn your phone" over the game.

type LockableOrientation = ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> };

const portraitPhone = window.matchMedia('(pointer: coarse) and (orientation: portrait)');

/** This browser can go full screen (iPhones cannot). */
export const canFullScreen = !!document.documentElement.requestFullscreen && document.fullscreenEnabled;

/** Go full screen and lock landscape. Call from a tap. False: the player has to turn the phone. */
export async function goLandscape(): Promise<boolean> {
  if (!window.matchMedia('(pointer: coarse)').matches) return true; // laptops are already wide
  if (!canFullScreen) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const o = screen.orientation as LockableOrientation | undefined;
    if (!o?.lock) return false;
    await o.lock('landscape');
    return true;
  } catch {
    return false; // refused: the "turn your phone" screen takes over
  }
}

/** The "turn your phone" screen. onChange: an upright phone covers the game (hold the player still). */
export function watchLandscape(onChange: (upright: boolean) => void): void {
  const box = document.createElement('div');
  box.id = 'rotate';
  box.setAttribute('role', 'alert');
  const icon = Object.assign(document.createElement('i'), { className: 'rotphone' });
  const big = Object.assign(document.createElement('b'), { textContent: 'Phone thippu ra!' });
  const en = Object.assign(document.createElement('p'), { textContent: 'Turn your phone sideways to play. If nothing happens, switch on auto-rotate.' });
  box.append(icon, big, en);
  if (canFullScreen) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Turn it for me' });
    b.addEventListener('click', () => {
      void goLandscape().then((ok) => {
        if (!ok) en.textContent = 'This browser cannot turn the screen. Switch on auto-rotate and turn your phone sideways.';
      });
    });
    box.append(b);
  }
  document.body.append(box);
  const check = (): void => {
    box.hidden = !portraitPhone.matches;
    onChange(portraitPhone.matches);
  };
  portraitPhone.addEventListener('change', check);
  check();
}
