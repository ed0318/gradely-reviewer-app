import React from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LARGE_TEXT } from '@/layout/useLayout';
import { color, font, radius } from '@/theme/theme';

type Props = { onKnown: () => void; onLearning: () => void };

/**
 * "Still learning" and "Knew it", in the same left-right order as the swipe. Outlined like the
 * "I got it right" / "Not quite" marks on Results. At large text they stack.
 */
export function FlashcardMarkButtons({ onKnown, onLearning }: Props) {
  const { fontScale } = useWindowDimensions();
  const isStacked = fontScale > LARGE_TEXT;
  return (
    <View style={[styles.row, isStacked && styles.stacked]}>
      <Pressable
        onPress={onLearning}
        style={[styles.button, styles.learning]}
        accessibilityRole="button"
        accessibilityLabel="Still learning"
        accessibilityHint="Saves this card as still learning and shows the next card."
      >
        <Text style={[styles.label, { color: color.rust }]}>Still learning</Text>
      </Pressable>
      <Pressable
        onPress={onKnown}
        style={[styles.button, styles.known]}
        accessibilityRole="button"
        accessibilityLabel="Knew it"
        accessibilityHint="Saves this card as known and shows the next card."
      >
        <Text style={[styles.label, { color: color.ok }]}>Knew it</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  stacked: { flexDirection: 'column' },
  button: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.field, borderWidth: 1, backgroundColor: color.surface },
  learning: { borderColor: color.rust },
  known: { borderColor: color.ok },
  label: { fontFamily: font.rowTitle, fontSize: 14 },
});
