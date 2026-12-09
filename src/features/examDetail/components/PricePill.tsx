import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';

/** The price beside "Retake", in the pill style of the Results retake button. */
export function PricePill({ text }: { text: string }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: color.highlight },
  text: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
});
