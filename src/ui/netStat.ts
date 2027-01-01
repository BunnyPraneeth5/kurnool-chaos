import { sendHz } from '../net/interp';
import type { Room } from '../net/room';

// The delay display on test links (not in the real game): one small line, once a second.
//   room 92 ms (SIN)   there and back to the room, and the city it runs in
//   friends 246 ms     how late we see them, roughly: the smoothing (the friend with the worst
//                      network) plus one trip through the room
//   up 4 KB/s          what this phone sends (each friend's phone receives it)

export function showNetStat(room: Room): void {
  const el = document.createElement('div');
  el.id = 'netstat';
  document.body.append(el);
  let worst = 0;
  let bytes = 0, up = 0;
  window.setInterval(() => {
    up += ((room.sentBytes - bytes) / 1000 - up) * 0.2;
    bytes = room.sentBytes;
    const ping = room.cloud?.pingMs ?? null;
    if (room.status !== 'online' || ping === null) {
      el.textContent = 'room: connecting';
      return;
    }
    worst = Math.max(worst, ping);
    const n = room.players.length;
    const drawn = Math.max(0, ...room.players.filter((p) => p.id !== room.myId).map((p) => room.drawDelay(p.id)));
    const late = n > 1 ? ` · friends ${Math.round(drawn + ping)} ms · ${sendHz(n)}/s · up ${up.toFixed(1)} KB/s` : '';
    el.textContent = `room ${Math.round(ping)} ms (${room.cloud?.place || '?'}, worst ${Math.round(worst)})${late}`;
  }, 1000);
}
