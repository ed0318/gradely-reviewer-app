import React, { useCallback, useContext, useEffect, useRef } from 'react';
import { Dimensions, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { usePathname } from 'expo-router';
import { useTargetWanted } from './hooks/useTargetWanted';
import { isRingInsideScreen, isTargetOnScreen, tabBarCover } from './isTargetOnScreen';
import { scrollTargetIntoView } from './scrollTargetIntoView';
import type { TargetId } from './steps';
import { dispatchTour, getBottomInset, getTabBarHeight, noteScreenLaidOut, setTargetRect } from './store';
import { hitSlopStyle, insetRect, resolveHitSlop, type TourHitSlop } from './tourHitSlop';
import { TourScrollContext } from './TourScrollContext';

/** How often a wanted target says where it is, until Show me is done with it. A target that has not moved reports nothing new. */
export const REMEASURE_MS = 250;

/**
 * The wrapper itself. `isFocused` says whether the screen it is on is in front: a tab screen kept under
 * another, or a screen under a pushed one, never reports a position. Nothing happens at all until Show me
 * wants this target: then it says where it is, again every `REMEASURE_MS` (the screen is still sliding in, a
 * list is still filling, something above it grows), and a tap on it (the real control, which still does its job)
 * moves the tour out of the way, when that tap ends the chain.
 *
 * It reads the tour through `useTargetWanted`, so it renders when its own answer changes and not on every
 * move the tour makes.
 */
export function TourTargetView({
  id,
  isFocused,
  children,
  style,
  onLayout,
  hitSlop,
}: {
  id: TargetId;
  isFocused: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  /** The control's own `hitSlop`: this wrapper makes room for it, so the touch area is not clipped. */
  hitSlop?: TourHitSlop;
}) {
  const pathname = usePathname();
  const wanted = useTargetWanted(id, pathname);
  const isWanted = isFocused && wanted !== 'none';
  const ref = useRef<View>(null);
  const scroller = useContext(TourScrollContext);
  // Counts the times this wrapper stopped being wanted: a measure answered after that belongs to a past ask.
  const askCount = useRef({ value: 0 });
  const { top, right, bottom, left } = resolveHitSlop(hitSlop);

  const measure = useCallback(() => {
    const view = ref.current;
    if (!view) return;
    const askedAt = askCount.current.value;
    view.measureInWindow((x, y, width, height) => {
      if (askedAt !== askCount.current.value || width <= 0 || height <= 0) return;
      const rect = insetRect({ x, y, width, height }, { top, right, bottom, left });
      setTargetRect(id, rect);
      // Out of the window, under the tab bar, or with its ring touching the bottom edge: bring it into view; the next measure finds it where it stops.
      const covered = tabBarCover(pathname, id, getTabBarHeight());
      const window = Dimensions.get('window');
      if (!isTargetOnScreen(rect, window, covered) || !isRingInsideScreen(rect, window, covered, getBottomInset())) scrollTargetIntoView(view, scroller);
    });
  }, [id, scroller, pathname, top, right, bottom, left]);

  useEffect(() => {
    if (!isWanted) return;
    const asks = askCount.current;
    measure();
    const timer = setInterval(measure, REMEASURE_MS);
    return () => {
      clearInterval(timer);
      asks.value += 1;
      setTargetRect(id, null);
    };
  }, [isWanted, measure, id]);

  const slopStyle = hitSlopStyle({ top, right, bottom, left });
  return (
    <View
      ref={ref}
      collapsable={false}
      style={slopStyle ? [style, slopStyle] : style}
      // The padding that holds the slop must not take touches from what sits beside it: only the control inside answers.
      pointerEvents={slopStyle ? 'box-none' : undefined}
      onLayout={(event) => {
        onLayout?.(event);
        if (isFocused) noteScreenLaidOut(pathname);
        if (isWanted) measure();
      }}
      // Touches bubble up from the control inside, so this hears the tap without taking it from the control.
      onTouchEnd={isWanted && wanted === 'ends' ? () => dispatchTour({ type: 'targetPressed' }) : undefined}
    >
      {children}
    </View>
  );
}
