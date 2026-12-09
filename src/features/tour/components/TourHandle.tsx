import React from 'react';
import { Pressable, Text, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { dispatchTour } from '../store';
import { TOUR_LENGTH } from '../steps';
import { tourStyles as styles } from '../tourStyles';

/** Where the person last left the handle, for the next time it shows. */
let handleTop: number | null = null;
const rememberTop = (top: number) => {
  handleTop = top;
};

/**
 * The tour put aside while the person works: a tab at the right edge, which they can slide up or
 * down out of the way of whatever is under it. A tap brings the card back. It ticks when the step is
 * done, rather than bringing the card back over a form the person may still be in.
 */
export function TourHandle({ index, isDone }: { index: number; isDone: boolean }) {
  const { height } = useWindowDimensions();
  const y = useSharedValue(handleTop ?? height * 0.55);
  const start = useSharedValue(0);
  const lo = 80;
  const hi = height - 140;
  // Only a drag up or down moves it; a tap goes through to the button.
  const pan = Gesture.Pan()
    .activeOffsetY([-6, 6])
    .onBegin(() => {
      start.value = y.value;
    })
    .onUpdate((event) => {
      y.value = Math.min(Math.max(start.value + event.translationY, lo), hi);
    })
    .onEnd(() => {
      scheduleOnRN(rememberTop, y.value);
    });
  const place = useAnimatedStyle(() => ({ top: y.value }));
  const label = index >= TOUR_LENGTH ? 'Done' : `${index + 1}/${TOUR_LENGTH}`;
  return (
    <GestureDetector gesture={pan}>
      <Animated.View entering={FadeIn.duration(160)} style={[styles.handle, place]}>
        <Pressable
          onPress={() => dispatchTour({ type: 'expand' })}
          style={({ pressed }) => [styles.handleInner, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={isDone ? 'Reviewer tour, done. Open' : `Reviewer tour, step ${Math.min(index + 1, TOUR_LENGTH)} of ${TOUR_LENGTH}. Open`}
        >
          <Icon name={isDone ? 'check' : 'guide'} size={18} color={color.onPrimary} />
          <Text style={styles.handleLabel} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}
