import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';

type Props = { onStudyAll: () => void; onClearMarks: () => void };

/** "Still learning" is chosen and nothing is left: offer all the cards again, or a fresh start. */
export function FlashcardAllKnown({ onStudyAll, onClearMarks }: Props) {
  return (
    <Card style={styles.card}>
      <View style={styles.tile}>
        <Icon name="check" size={21} color={color.primary} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        You know every card
      </Text>
      <Text style={styles.body}>You marked every card in this topic as known. Study them all again, or clear your marks.</Text>
      <View style={styles.actions}>
        <Button label="Study all" onPress={onStudyAll} />
        <Button label="Clear my marks" variant="quiet" onPress={onClearMarks} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: 6, padding: 20 },
  tile: { width: 44, height: 44, borderRadius: 999, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.title, fontSize: 17, color: color.ink, textAlign: 'center' },
  body: { fontFamily: font.rowSubtitle, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: 6, marginTop: 10 },
});
