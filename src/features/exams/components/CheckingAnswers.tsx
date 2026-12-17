import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';

/** "Checking your answers…" in the middle of the screen while Results waits; the screen decides how long. */
export function CheckingAnswers() {
  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={color.primary} accessibilityLabel="Checking your answers" />
      <Text style={styles.title} accessibilityRole="header">
        Checking your answers…
      </Text>
      <Text style={styles.subtitle}>This only takes a moment.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, gap: 10 },
  title: { fontFamily: font.title, fontSize: 22, color: color.ink, textAlign: 'center', marginTop: 8 },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
});
