import React, { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

type Props = {
  children: React.ReactNode;
  delayMs: number;
  durationMs: number;
  /** Starts this far below, or above (negative), its place. */
  fromY?: number;
  /** Starts this far to the right, or left (negative), of its place. */
  fromX?: number;
  /** Starts at this scale (0.96) and grows to 1. */
  fromScale?: number;
  style?: StyleProp<ViewStyle>;
};

/** Fades in with a small slide. With reduced motion on it is a plain View, drawn at its final state in the first frame. */
export function InspirationEntrance({ children, delayMs, durationMs, fromY = 0, fromX = 0, fromScale = 1, style }: Props) {
  const isReducedMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (isReducedMotion) return;
    progress.value = withDelay(delayMs, withTiming(1, { duration: durationMs, easing: Easing.out(Easing.cubic) }));
    return () => cancelAnimation(progress);
  }, [isReducedMotion, progress, delayMs, durationMs]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateX: (1 - progress.value) * fromX },
      { translateY: (1 - progress.value) * fromY },
      { scale: fromScale + (1 - fromScale) * progress.value },
    ],
  }));

  if (isReducedMotion) return <View style={style}>{children}</View>;
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
