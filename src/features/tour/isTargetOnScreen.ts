import type { Rect } from './store';
import { isTabPath } from './tourScreens';

/**
 * Whether a measured target can be pointed at: its centre is inside the window, above whatever covers the
 * bottom of it (the tab bar, on a tab screen). A button scrolled out of view (Settings' Study goals group on a
 * small phone), or one that sits under the tab bar, has a rect, but a hole cut there would be off screen or
 * over the bar, so it counts as missing and the spotlight falls back to the card.
 */
export function isTargetOnScreen(rect: Rect, window: { width: number; height: number }, coveredBottom = 0): boolean {
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return centerX >= 0 && centerX <= window.width && centerY >= 0 && centerY <= window.height - coveredBottom;
}

/** How much of the window's bottom the tab bar covers for this target: nothing off the tabs, and nothing for a tab itself, which is the bar. */
export function tabBarCover(pathname: string, target: string, tabBarHeight: number): number {
  return isTabPath(pathname) && !target.startsWith('tab.') ? tabBarHeight : 0;
}
