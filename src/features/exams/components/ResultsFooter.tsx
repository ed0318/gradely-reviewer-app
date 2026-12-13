import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { formatPointsWithUnit } from '@/lib/pointUnits';
import { color, font, space } from '@/theme/theme';
import type { RetakeMode } from '../actions';
import type { RetakeOptions } from '../retakeOptions';
import { RetakeQuietButton } from './RetakeQuietButton';

type Props = {
  options: RetakeOptions;
  /** A charge is running: every button waits. */
  isBusy: boolean;
  /** The retake the student tapped; only its button shows the spinner. */
  busyMode: RetakeMode | null;
  onRetake: (mode: RetakeMode) => void;
};

/** "Retake, shuffled", "Retake the N I missed" and "Retake the N I flagged", each with what it will cost. All are charged. */
export function ResultsFooter({ options, isBusy, busyMode, onRetake }: Props) {
  const shuffledPrice = formatPointsWithUnit(options.shuffled.costUnits);
  const isBusyWith = (mode: RetakeMode) => isBusy && busyMode === mode;
  return (
    <View style={styles.root}>
      <Button
        label="Retake, shuffled"
        accessibilityLabel={`Retake, shuffled, ${shuffledPrice}`}
        onPress={() => onRetake('shuffled')}
        isBusy={isBusyWith('shuffled')}
        isDisabled={isBusy}
        leading={<Icon name="shuffle" size={18} color={color.onPrimary} />}
        trailing={
          <View style={styles.pill}>
            <Text style={styles.pillText}>{shuffledPrice}</Text>
          </View>
        }
      />
      {options.missed && (
        <RetakeQuietButton
          label={`Retake the ${options.missed.itemCount} I missed`}
          option={options.missed}
          onPress={() => onRetake('missed')}
          isBusy={isBusyWith('missed')}
          isDisabled={isBusy}
        />
      )}
      {options.flagged && (
        <RetakeQuietButton
          label={`Retake the ${options.flagged.itemCount} I flagged`}
          option={options.flagged}
          onPress={() => onRetake('flagged')}
          isBusy={isBusyWith('flagged')}
          isDisabled={isBusy}
          leading={<Icon name="flag" size={18} color={color.inkMuted} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: color.highlight },
  pillText: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
});
