import { space } from '@/theme/theme';
import { useSystemInsets } from './useLayout';

/** The air between a floating button and the footer gap beneath it. */
const FLOATING_LIFT = 8;

/**
 * How far above the screen's bottom edge a floating element sits.
 *
 * The system bar's own height, plus the gap pinned footers leave, plus a little lift so the element reads as
 * floating over the list rather than sitting on the footer line. Pure so a test can check the arithmetic.
 */
export function floatingBottomOffset(systemBottom: number, footerGap: number): number {
  return systemBottom + footerGap + FLOATING_LIFT;
}

/**
 * The `bottom` of anything absolutely positioned over a screen: the Add question button, the undo toast.
 *
 * Absolute children ignore `Screen`'s padding, so on Android a bare `bottom: 24` sat under the navigation
 * bar (up to 48 dp with three buttons). This is the one place such an element takes its offset from; no
 * screen sets its own number. It lives beside, not inside, `useLayout.ts`, which is shared with gradely-app.
 */
export function useFloatingBottom(): number {
  return floatingBottomOffset(useSystemInsets().bottom, space.footerBottom);
}
