import React from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { dispatchTour } from '../store';
import { TOUR_LENGTH, TOUR_MISSED_NOTE, type TourStep } from '../steps';
import { todoNumberWidth } from '../todoNumberWidth';
import { tourStyles as styles } from '../tourStyles';
import { TourCardHeader } from './TourCardHeader';
import { TourOutlineButton } from './TourOutlineButton';
import { TourSegments } from './TourSegments';

/** One step: title (with Done once earned), why, the numbered things to do, and Show me, Back, Next. */
export function TourStepCard({
  index,
  step,
  isDone,
  isMissed,
  screenReaderHint,
  onShowMe,
  onClose,
}: {
  index: number;
  step: TourStep;
  isDone: boolean;
  /** Show me could not find its control on this screen (D17). */
  isMissed: boolean;
  /** The hint for a screen reader, which hears it instead of seeing the dim. Null when none is on. */
  screenReaderHint: string | null;
  onShowMe: () => void;
  onClose: () => void;
}) {
  const isLast = index === TOUR_LENGTH - 1;
  const numberWidth = todoNumberWidth(useWindowDimensions().fontScale);
  return (
    <>
      <TourCardHeader label={`STEP ${index + 1} OF ${TOUR_LENGTH}`} onClose={onClose} />
      <TourSegments index={index} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} bounces={false}>
        <View style={styles.titleRow}>
          <Text style={styles.title} accessibilityRole="header">
            {step.title}
          </Text>
          {isDone && (
            <View style={styles.doneBadge} accessible accessibilityLabel="Done">
              <Icon name="check" size={13} color={color.ok} />
              <Text style={styles.doneLabel}>Done</Text>
            </View>
          )}
        </View>
        <Text style={styles.why}>{step.why}</Text>
        <View style={styles.todo}>
          {step.todo.map((line, position) => (
            <View key={line} style={styles.todoRow}>
              <Text style={[styles.todoNumber, { width: numberWidth }]} numberOfLines={1}>{`${position + 1}.`}</Text>
              <Text style={styles.todoText}>{line}</Text>
            </View>
          ))}
        </View>
        {/* The dim is not drawn for a screen reader, so the hint is read here instead. */}
        {screenReaderHint && <Text style={styles.note}>{screenReaderHint}</Text>}
        {isMissed && <Text style={styles.note}>{TOUR_MISSED_NOTE}</Text>}
      </ScrollView>
      <View style={styles.buttons}>
        <Pressable style={({ pressed }) => [styles.primary, styles.grow, pressed && styles.pressed]} onPress={onShowMe} accessibilityRole="button">
          <Text style={styles.primaryLabel}>Show me</Text>
        </Pressable>
        {index > 0 && <TourOutlineButton label="Back" onPress={() => dispatchTour({ type: 'back' })} />}
        <TourOutlineButton label={isLast ? 'Finish' : 'Next'} onPress={() => dispatchTour({ type: 'next' })} />
      </View>
    </>
  );
}
