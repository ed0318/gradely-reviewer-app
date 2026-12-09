import React, { useCallback } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle, useWindowDimensions } from 'react-native';
import { Button } from '@/components/Button';
import { LARGE_TEXT } from '@/layout/useLayout';
import { color, font } from '@/theme/theme';
import type { MostMissedGroup } from '../mostMissedGroups';
import type { MostMissedQuestion } from '../weakSpots';
import { describeRetake, formatRetakeLabel, formatRetakePrice } from '../weakSpotsText';

type Props = {
  group: MostMissedGroup;
  /** The source attempt of the retake whose charge is running, if any: every button of that exam's group shows it. */
  busyKey: string | null;
  isRetakeBusy: boolean;
  onRetake: (question: MostMissedQuestion) => void;
  style?: StyleProp<ViewStyle>;
};

/**
 * The paid retake of one exam's misses, price in view. A retake is busy under its source
 * attempt, so every button for that exam (the summary's, and each page's piece of the group)
 * spins together and every other retake button waits.
 */
export function GroupRetakeButton({ group, busyKey, isRetakeBusy, onRetake, style }: Props) {
  const isLargeText = useWindowDimensions().fontScale > LARGE_TEXT;
  const lead = group.questions[0];
  const retake = useCallback(() => onRetake(lead), [onRetake, lead]);
  const isBusy = busyKey === group.sourceAttemptId;
  const price = formatRetakePrice(group);
  return (
    <View style={style}>
      <Button
        variant="outline"
        label={formatRetakeLabel(group)}
        accessibilityLabel={describeRetake(group)}
        onPress={retake}
        isBusy={isBusy}
        isDisabled={isRetakeBusy && !isBusy}
        style={styles.button}
        // At large text the price goes under the button rather than squeezing the label.
        trailing={isLargeText ? undefined : <Text style={styles.price}>{price}</Text>}
      />
      {isLargeText && <Text style={styles.priceBelow}>{price}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44 },
  price: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted },
  priceBelow: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted, textAlign: 'center', marginTop: 6 },
});
