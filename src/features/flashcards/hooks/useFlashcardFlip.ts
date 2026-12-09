import { useCallback, useState } from 'react';
import { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const FLIP_MS = 320;
const FADE_MS = 150;

/**
 * Flipping a card. Normally the two faces turn on their vertical edge; with reduce motion on,
 * they cross-fade over 150 ms and nothing turns.
 */
export function useFlashcardFlip(isReducedMotion: boolean) {
  const [isFlipped, setIsFlipped] = useState(false);
  const progress = useSharedValue(0);

  const flip = useCallback(() => {
    const next = !isFlipped;
    setIsFlipped(next);
    progress.set(withTiming(next ? 1 : 0, { duration: isReducedMotion ? FADE_MS : FLIP_MS }));
  }, [isFlipped, isReducedMotion, progress]);

  const frontStyle = useAnimatedStyle(() =>
    isReducedMotion
      ? { opacity: 1 - progress.value }
      : { transform: [{ perspective: 1200 }, { rotateY: `${interpolate(progress.value, [0, 1], [0, 180])}deg` }] },
  );
  const backStyle = useAnimatedStyle(() =>
    isReducedMotion
      ? { opacity: progress.value }
      : { transform: [{ perspective: 1200 }, { rotateY: `${interpolate(progress.value, [0, 1], [180, 360])}deg` }] },
  );

  return { isFlipped, flip, frontStyle, backStyle };
}
