import React, { useEffect } from 'react';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';
import type { ConfettiPieceSpec } from '../confettiPieces';

type Props = { spec: ConfettiPieceSpec; areaWidth: number; areaHeight: number };

/** One falling piece: an svg shape on a reanimated view, driven by one 0 to 1 value on the UI thread. */
export function ConfettiPiece({ spec, areaWidth, areaHeight }: Props) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(spec.delayMs, withTiming(1, { duration: spec.durationMs, easing: Easing.in(Easing.quad) }));
    return () => cancelAnimation(progress);
  }, [progress, spec.delayMs, spec.durationMs]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.value < 0.75 ? 1 : (1 - progress.value) / 0.25,
    transform: [
      { translateX: progress.value * spec.driftX },
      { translateY: progress.value * (areaHeight + 40) },
      { rotate: `${progress.value * spec.turns * 360}deg` },
    ],
  }));

  const half = spec.size / 2;
  return (
    <Animated.View style={[{ position: 'absolute', top: -24, left: spec.startX * (areaWidth - spec.size) }, animatedStyle]}>
      <Svg width={spec.size} height={spec.size}>
        {spec.isRound ? <Circle cx={half} cy={half} r={half} fill={spec.fill} /> : <Rect x={0} y={half / 2} width={spec.size} height={half} rx={1.5} fill={spec.fill} />}
      </Svg>
    </Animated.View>
  );
}
