import React from 'react';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { FocusGatedTourTarget } from './FocusGatedTourTarget';
import type { TargetId } from './steps';
import type { TourHitSlop } from './tourHitSlop';
import { TourTargetView } from './TourTargetView';

/**
 * Wraps something the tour can point at. Does nothing at all until Show me asks for it on the screen in front.
 *
 * `isFocusGated` is on by default: the target reports only while its own screen is in front. The tab bar turns
 * it off: it is drawn once for every tab, and a navigator's `tabBar` has no screen focus of its own. The
 * resolver only asks for a tab there on a tab screen, so the path already says it is in front.
 *
 * `hitSlop` is the wrapped control's own: the wrapper grows by it (and takes the space back with a negative
 * margin), so the control's whole touch area still sits inside its parent and still answers.
 *
 * `isEnabled` turns the target off without changing what is drawn, for a control that can be pointed at only
 * sometimes: the wrapper stays, so the control is never remounted when it switches.
 */
export function TourTarget({
  id,
  children,
  style,
  onLayout,
  isFocusGated = true,
  hitSlop,
  isEnabled = true,
}: {
  id: TargetId;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** For a screen that also needs where this sits (a fold that scrolls back to its header). */
  onLayout?: (event: LayoutChangeEvent) => void;
  isFocusGated?: boolean;
  hitSlop?: TourHitSlop;
  isEnabled?: boolean;
}) {
  if (!isFocusGated) {
    return (
      <TourTargetView id={id} isFocused={isEnabled} style={style} onLayout={onLayout} hitSlop={hitSlop}>
        {children}
      </TourTargetView>
    );
  }
  return (
    <FocusGatedTourTarget id={id} isEnabled={isEnabled} style={style} onLayout={onLayout} hitSlop={hitSlop}>
      {children}
    </FocusGatedTourTarget>
  );
}
