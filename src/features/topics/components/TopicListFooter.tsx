import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';

/** The end of the Topics list: a count once everything is loaded, a small gap while more may come. */
export function TopicListFooter({ isExhausted, count }: { isExhausted: boolean; count: number }) {
  if (!isExhausted) return <View style={styles.thin} />;
  return <Text style={styles.label}>{`That's everyone · ${count.toLocaleString()} ${count === 1 ? 'topic' : 'topics'}`}</Text>;
}

const styles = StyleSheet.create({
  thin: { height: 12 },
  label: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted, textAlign: 'center', paddingTop: 4, paddingBottom: 18 },
});
