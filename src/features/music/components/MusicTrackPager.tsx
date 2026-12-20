import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Divider } from '@/components/Divider';
import { PagerButton } from '@/components/PagerButton';
import { color, font, radius } from '@/theme/theme';

type Props = {
  rangeText: string;
  spokenRangeText: string;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
};

/** "Prev   1–5 of 13   Next" as the last slice of the "Your tracks" card: the track above it does not close the card, this row does. */
export function MusicTrackPager({ rangeText, spokenRangeText, hasPrevious, hasNext, onPrevious, onNext }: Props) {
  return (
    <View style={styles.frame}>
      <Divider />
      <View style={styles.row}>
        <PagerButton label="Prev" direction="previous" isDisabled={!hasPrevious} onPress={onPrevious} accessibilityLabel="Previous page" />
        <Text style={styles.range} accessibilityLabel={spokenRangeText} accessibilityLiveRegion="polite">
          {rangeText}
        </Text>
        <PagerButton label="Next" direction="next" isDisabled={!hasNext} onPress={onNext} accessibilityLabel="Next page" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Closes the card the rows above draw in slices (the same frame as the rows in app/settings/music.tsx).
  frame: { backgroundColor: color.surface, borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderColor: color.line, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 12 },
  range: { flexShrink: 1, textAlign: 'center', fontFamily: font.monoStrong, fontSize: 12.5, color: color.ink },
});
