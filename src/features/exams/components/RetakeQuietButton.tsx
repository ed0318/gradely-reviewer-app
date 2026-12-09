import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button } from '@/components/Button';
import { formatPointsWithUnit } from '@/lib/pointUnits';
import { color, font } from '@/theme/theme';
import type { RetakeOption } from '../retakeOptions';

type Props = {
  /** The words on the button, without the price. */
  label: string;
  option: RetakeOption;
  onPress: () => void;
  /** This button's own charge is running: it shows the spinner. */
  isBusy: boolean;
  /** Another charge is running, so this one waits. */
  isDisabled: boolean;
  leading?: React.ReactNode;
};

/** A secondary retake button with its price on the right, and the price in the spoken label. */
export function RetakeQuietButton({ label, option, onPress, isBusy, isDisabled, leading }: Props) {
  const price = formatPointsWithUnit(option.costUnits);
  return (
    <Button
      variant="quiet"
      label={label}
      accessibilityLabel={`${label}, ${price}`}
      onPress={onPress}
      isBusy={isBusy}
      isDisabled={isDisabled}
      leading={leading}
      trailing={<Text style={styles.price}>{price}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  price: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted },
});
