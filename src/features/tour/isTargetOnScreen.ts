import type { Rect } from './store';

/**
 * Whether a measured target can be pointed at: its centre is inside the window. A button scrolled out of
 * view (Settings' Study goals group on a small phone) has a rect, but a hole cut there would be off screen,
 * so it counts as missing and the spotlight falls back to the card.
 */
export function isTargetOnScreen(rect: Rect, window: { width: number; height: number }): boolean {
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return centerX >= 0 && centerX <= window.width && centerY >= 0 && centerY <= window.height;
}
