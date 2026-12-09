import React, { memo, useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { LARGE_TEXT } from '@/layout/useLayout';
import { color, font } from '@/theme/theme';
import type { MostMissedQuestion } from '../weakSpots';
import { describeMissedRow, formatRowMeta } from '../weakSpotsText';

/** One question the student keeps missing. Tap to read it whole, tap again to clamp it. */
export const MostMissedRow = memo(function MostMissedRow({ question }: { question: MostMissedQuestion }) {
  const isLargeText = useWindowDimensions().fontScale > LARGE_TEXT;
  const [isOpen, setIsOpen] = useState(false);
  const toggle = useCallback(() => setIsOpen((current) => !current), []);
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={describeMissedRow(question)}
      accessibilityHint={isOpen ? 'Shows fewer lines' : 'Shows the whole question'}
      accessibilityState={{ expanded: isOpen }}
      style={styles.row}
    >
      <Text style={styles.question} numberOfLines={isOpen ? undefined : isLargeText ? 3 : 2}>
        {question.questionText}
      </Text>
      <Text style={styles.meta}>{formatRowMeta(question)}</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 18, paddingVertical: 12, gap: 4 },
  question: { fontFamily: font.rowTitle, fontSize: 14, lineHeight: 20, color: color.ink },
  meta: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
});
