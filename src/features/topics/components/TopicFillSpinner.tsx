import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme/theme';

/** A small spinner with words, for a type's questions still arriving: "Loading essay questions". */
export function TopicFillSpinner({ text }: { text: string }) {
  return (
    <View style={styles.root} accessible accessibilityLabel={text} accessibilityState={{ busy: true }}>
      <ActivityIndicator size="small" color={color.primary} />
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: space.gutter, paddingVertical: 18 },
  text: { flexShrink: 1, fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
});
