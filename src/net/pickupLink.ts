/** What a friend's `down` change means for the pick-up ambulance (nothing extra is sent). */
export function pickupEdge(wasDown: boolean, down: boolean): 'start' | 'stop' | null {
  if (down === wasDown) return null;
  return down ? 'start' : 'stop';
}
