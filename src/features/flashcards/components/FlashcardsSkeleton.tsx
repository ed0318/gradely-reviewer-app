import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color, radius, space } from '@/theme/theme';

/** The deck's loading shape: a card block and two button blocks, as the deck will draw them. */
export function FlashcardsSkeleton() {
  return (
    <View style={styles.root} accessible accessibilityLabel="Loading flashcards">
      <View style={styles.card} />
      <View style={styles.button} />
      <View style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, paddingHorizontal: space.gutter, paddingTop: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  card: { height: 320, borderRadius: radius.card, backgroundColor: color.rule },
  button: { height: 52, borderRadius: radius.field, backgroundColor: color.rule },
});
