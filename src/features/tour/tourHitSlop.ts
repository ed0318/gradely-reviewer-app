import type { DimensionValue, ViewStyle } from 'react-native';
import type { Rect } from './store';

/** The same shapes `hitSlop` takes on a Pressable. */
export type TourHitSlop = number | { top?: number; right?: number; bottom?: number; left?: number };

export type SlopInsets = { top: number; right: number; bottom: number; left: number };

export const NO_SLOP: SlopInsets = { top: 0, right: 0, bottom: 0, left: 0 };

export function resolveHitSlop(hitSlop: TourHitSlop | undefined): SlopInsets {
  if (hitSlop === undefined) return NO_SLOP;
  if (typeof hitSlop === 'number') return { top: hitSlop, right: hitSlop, bottom: hitSlop, left: hitSlop };
  return { top: hitSlop.top ?? 0, right: hitSlop.right ?? 0, bottom: hitSlop.bottom ?? 0, left: hitSlop.left ?? 0 };
}

const hasSlop = (insets: SlopInsets) => insets.top > 0 || insets.right > 0 || insets.bottom > 0 || insets.left > 0;

/**
 * A touch never reaches a child outside its parent's bounds, so a wrapper that is exactly as big as the
 * control clips the control's `hitSlop`. The wrapper takes the slop as padding and gives the space back as a
 * negative margin: it grows to hold the whole touch area and the layout around it does not move.
 * Null when there is no slop, so a wrapper without one is drawn as it always was.
 */
export function hitSlopStyle(insets: SlopInsets): ViewStyle | null {
  if (!hasSlop(insets)) return null;
  const margin = (value: number): DimensionValue => -value;
  return {
    paddingTop: insets.top,
    paddingRight: insets.right,
    paddingBottom: insets.bottom,
    paddingLeft: insets.left,
    marginTop: margin(insets.top),
    marginRight: margin(insets.right),
    marginBottom: margin(insets.bottom),
    marginLeft: margin(insets.left),
  };
}

/** The control's own rectangle, out of the wrapper's: the dim's hole is cut around the control, not around its slop. */
export function insetRect(rect: Rect, insets: SlopInsets): Rect {
  return { x: rect.x + insets.left, y: rect.y + insets.top, width: rect.width - insets.left - insets.right, height: rect.height - insets.top - insets.bottom };
}
