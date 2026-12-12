import React from 'react';
import { Text, View } from 'react-native';
import { TOUR_LENGTH, TOUR_STEPS, type StepHint, type TourStep } from '../steps';
import { dispatchTour, type Rect } from '../store';
import { BUBBLE_SIDE, tourStyles as styles } from '../tourStyles';
import { TourOutlineButton } from './TourOutlineButton';

/** What to tap, over (or under) the lit control. Back goes to the card, Next to the next step. */
export function TourSpotlightBubble({
  step,
  hint,
  hole,
  window,
}: {
  step: TourStep;
  hint: StepHint;
  hole: Rect;
  window: { width: number; height: number };
}) {
  // Below the control when there is room for the bubble, otherwise above it.
  const isBelow = hole.y + hole.height + 180 < window.height;
  const arrowX = Math.min(Math.max(hole.x + hole.width / 2, 40), window.width - 40);
  return (
    <View style={[styles.bubbleWrap, isBelow ? { top: hole.y + hole.height + 14 } : { bottom: window.height - hole.y + 14 }]} pointerEvents="box-none">
      <View style={[styles.arrow, isBelow ? styles.arrowUp : styles.arrowDown, { left: arrowX - 10 - BUBBLE_SIDE }]} />
      <View style={styles.bubble}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>{`STEP ${TOUR_STEPS.indexOf(step) + 1} OF ${TOUR_LENGTH} · ${step.title.toUpperCase()}`}</Text>
        </View>
        <Text style={styles.bubbleTitle}>{hint.title}</Text>
        <Text style={styles.why}>{hint.body}</Text>
        <View style={styles.bubbleButtons}>
          <TourOutlineButton label="Back" onPress={() => dispatchTour({ type: 'expand' })} />
          <TourOutlineButton label="Next" onPress={() => dispatchTour({ type: 'next' })} />
        </View>
      </View>
    </View>
  );
}
