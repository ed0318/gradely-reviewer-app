import { useEffect, useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { cancelAnimation, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { resolveSwipe } from '../flashcardDeck';

const FLY_MS = 180;
const FADE_MS = 150;

type Options = {
  /** How wide the card can be dragged, for the distance that counts as a swipe. */
  width: number;
  isReducedMotion: boolean;
  /** Called once, on the JS thread, when the card has left. */
  onSwipe: (isKnown: boolean) => void;
};

/**
 * The card's swipe: right marks it known, left marks it still learning. The card follows the
 * finger with a small tilt and a label that fades in; past a quarter of the width, or on a flick,
 * it leaves. With reduce motion on it stays put and fades out. Vertical drags fail the pan, so a
 * long answer can still scroll inside the card.
 */
export function useFlashcardGesture({ width, isReducedMotion, onSwipe }: Options) {
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(0);
  const isLeaving = useSharedValue(false);

  // The card fades in when it arrives, and its animations stop with it.
  useEffect(() => {
    opacity.set(withTiming(1, { duration: FADE_MS }));
    return () => {
      cancelAnimation(translateX);
      cancelAnimation(opacity);
    };
  }, [opacity, translateX]);

  const swipe = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-20, 20])
        .failOffsetY([-12, 12])
        .onUpdate((event) => {
          if (!isReducedMotion && !isLeaving.get()) translateX.set(event.translationX);
        })
        .onEnd((event) => {
          if (isLeaving.get()) return;
          const outcome = resolveSwipe(event.translationX, event.velocityX, width);
          if (!outcome) {
            translateX.set(withTiming(0, { duration: FADE_MS }));
            return;
          }
          isLeaving.set(true);
          const isKnown = outcome === 'known';
          const done = (finished?: boolean) => {
            'worklet';
            if (finished) scheduleOnRN(onSwipe, isKnown);
          };
          if (isReducedMotion) opacity.set(withTiming(0, { duration: FADE_MS }, done));
          else translateX.set(withTiming((isKnown ? 1 : -1) * width * 1.2, { duration: FLY_MS }, done));
        }),
    [width, isReducedMotion, onSwipe, translateX, opacity, isLeaving],
  );

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }, { rotate: `${interpolate(translateX.value, [-width, 0, width], [-8, 0, 8], Extrapolation.CLAMP)}deg` }],
  }));
  const knownLabelStyle = useAnimatedStyle(() => ({ opacity: interpolate(translateX.value, [20, width * 0.25], [0, 1], Extrapolation.CLAMP) }));
  const learningLabelStyle = useAnimatedStyle(() => ({ opacity: interpolate(translateX.value, [-width * 0.25, -20], [1, 0], Extrapolation.CLAMP) }));

  return { swipe, cardStyle, knownLabelStyle, learningLabelStyle };
}
