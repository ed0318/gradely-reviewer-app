import React, { useCallback, useContext, useEffect, useRef } from 'react';
import { Dimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useIsFocused } from 'expo-router';
import { dispatchTour, setTargetRect, useTour } from './store';
import { isTargetOnScreen } from './isTargetOnScreen';
import { TOUR_STEPS, type TargetId } from './steps';
import { TourScrollContext } from './TourScrollContext';

/** Space left above a target scrolled into view. */
const SCROLL_MARGIN = 24;

/**
 * Wraps something the tour can point at. Does nothing at all until the tour's Show me asks for it on
 * the screen in front: then it says where it is, and a tap on it (the real button, which still does its
 * job) moves the tour out of the way.
 */
export function TourTarget({ id, children, style }: { id: TargetId; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const tour = useTour();
  const isFocused = useIsFocused();
  const isWanted = tour.running && tour.mode === 'spotlight' && TOUR_STEPS[tour.step]?.target === id && isFocused;
  const ref = useRef<View>(null);
  const scrollRef = useContext(TourScrollContext);
  // Where this sits in its scroll view's content, to scroll to it.
  const layoutTop = useRef<number | null>(null);

  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y, width, height) => {
      if (width <= 0 || height <= 0) return;
      const rect = { x, y, width, height };
      setTargetRect(id, rect);
      // Below the fold: bring it into view; the next measure (the timers below) finds it where it stops.
      if (!isTargetOnScreen(rect, Dimensions.get('window')) && scrollRef?.current && layoutTop.current !== null) {
        scrollRef.current.scrollTo({ y: Math.max(0, layoutTop.current - SCROLL_MARGIN), animated: false });
      }
    });
  }, [id, scrollRef]);

  useEffect(() => {
    if (!isWanted) return;
    // Again as the screen finishes sliding in: a measure taken mid-transition is where the button was, not where it stops.
    measure();
    const timers = [150, 400, 750].map((ms) => setTimeout(measure, ms));
    return () => {
      timers.forEach(clearTimeout);
      setTargetRect(id, null);
    };
  }, [isWanted, measure, id]);

  return (
    <View
      ref={ref}
      collapsable={false}
      style={style}
      onLayout={(event) => {
        layoutTop.current = event.nativeEvent.layout.y;
        if (isWanted) measure();
      }}
      // Touches bubble up from the button inside, so this hears the tap without taking it from the button.
      onTouchEnd={isWanted ? () => dispatchTour({ type: 'targetPressed' }) : undefined}
    >
      {children}
    </View>
  );
}
