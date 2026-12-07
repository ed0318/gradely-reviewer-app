import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { formatPoints } from '@/lib/pointUnits';
import { color, font, space } from '@/theme/theme';
import type { RetakeOptions } from '../retakeOptions';

type Props = { options: RetakeOptions; isBusy: boolean; onRetake: (mode: 'shuffled' | 'missed') => void };

/** "Retake, shuffled" and "Retake only the N I missed", each with what it will cost. Both are charged. */
export function ResultsFooter({ options, isBusy, onRetake }: Props) {
  const shuffledPrice = `${formatPoints(options.shuffled.costUnits)} points`;
  return (
    <View style={styles.root}>
      <Button
        label="Retake, shuffled"
        accessibilityLabel={`Retake, shuffled, ${shuffledPrice}`}
        onPress={() => onRetake('shuffled')}
        isBusy={isBusy}
        leading={<Icon name="shuffle" size={18} color={color.onPrimary} />}
        trailing={
          <View style={styles.pill}>
            <Text style={styles.pillText}>{shuffledPrice}</Text>
          </View>
        }
      />
      {options.missed && (
        <Button
          variant="quiet"
          label={`Retake only the ${options.missed.itemCount} I missed`}
          accessibilityLabel={`Retake only the ${options.missed.itemCount} I missed, ${formatPoints(options.missed.costUnits)} points`}
          onPress={() => onRetake('missed')}
          isDisabled={isBusy}
          trailing={<Text style={styles.quietPrice}>{formatPoints(options.missed.costUnits)} {options.missed.costUnits === 4 ? 'point' : 'points'}</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 30 },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: color.highlight },
  pillText: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
  quietPrice: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted },
});
