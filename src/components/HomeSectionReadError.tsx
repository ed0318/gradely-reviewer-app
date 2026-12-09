import React from 'react';
import { StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { color, font } from '@/theme/theme';
import { Button } from './Button';
import { Card } from './Card';

/** A Home section whose phone read failed: one short line and Try again (busy while the new read runs), rather than the section quietly missing. */
export function HomeSectionReadError({ message, isRetrying, onRetry, style }: { message: string; isRetrying: boolean; onRetry: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Card style={[styles.card, style]}>
      <Text style={styles.message}>{message}</Text>
      <Button label="Try again" variant="outline" onPress={onRetry} isBusy={isRetrying} isDisabled={isRetrying} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12 },
  message: { fontFamily: font.rowSubtitle, fontSize: 13, color: color.inkMuted },
});
