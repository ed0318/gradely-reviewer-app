import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme/theme';

/**
 * The title block of a pushed screen, under its BackBar, as gradely-app's
 * new-class and profile screens draw it: a small eyebrow over a 30pt title.
 */
export function PushedScreenHeader({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.header}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  title: { fontFamily: font.title, fontSize: 30, letterSpacing: -0.6, color: color.ink, marginTop: 6 },
});
