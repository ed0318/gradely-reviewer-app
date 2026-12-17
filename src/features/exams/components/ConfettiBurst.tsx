import React, { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { ConfettiPiece } from './ConfettiPiece';
import { makeConfettiPieces } from '../confettiPieces';

const CONFETTI_MS = 3200;

/**
 * A burst of confetti over the screen, once, about 2.5 seconds of falling. Touches pass through it and nothing stays
 * after it ends or the screen goes. Draws nothing when the phone asks for reduced motion.
 */
export function ConfettiBurst() {
  const { width, height } = useWindowDimensions();
  const isReducedMotion = useReducedMotion();
  const [pieces] = useState(makeConfettiPieces);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsDone(true), CONFETTI_MS);
    return () => clearTimeout(timer);
  }, []);

  if (isReducedMotion || isDone) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pieces.map((spec) => (
        <ConfettiPiece key={spec.id} spec={spec} areaWidth={width} areaHeight={height} />
      ))}
    </View>
  );
}
