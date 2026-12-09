import React, { memo, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import { describeAttemptRow } from '../examDetailText';
import type { HistoryRow } from '../examDetailView';

export const ATTEMPT_COLUMNS = { number: 32, score: 64, time: 56, chevron: 16 } as const;

type Props = { row: HistoryRow; onOpen: (attemptId: string) => void };

/** "3   Dec 8, 2026   24/30   12:34  >": one finished attempt. A 44 pt button that opens that attempt's results. */
export const AttemptRow = memo(function AttemptRow({ row, onOpen }: Props) {
  const open = useCallback(() => onOpen(row.attemptId), [onOpen, row.attemptId]);
  const text = describeAttemptRow(row);
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={text.accessibilityLabel}
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <Text style={[styles.number, { width: ATTEMPT_COLUMNS.number }]}>{row.attemptNumber}</Text>
      <Text style={styles.date} numberOfLines={1}>
        {text.date}
      </Text>
      <Text style={[styles.score, { width: ATTEMPT_COLUMNS.score }]}>{text.score}</Text>
      <Text style={[styles.time, { width: ATTEMPT_COLUMNS.time }]}>{text.time}</Text>
      <Icon name="chevronRight" size={16} color={color.chevron} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, paddingVertical: 4, borderTopWidth: 1, borderTopColor: color.rule },
  pressed: { backgroundColor: color.paper },
  number: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted },
  date: { flex: 1, minWidth: 0, fontFamily: font.uiRegular, fontSize: 13, color: color.ink },
  score: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
  time: { fontFamily: font.mono, fontSize: 13, color: color.inkMuted },
});
