import React, { memo, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Icon } from '@/components/Icon';
import type { ExamListItem } from '@/db/repositories/exams';
import { LARGE_TEXT } from '@/layout/useLayout';
import { color, font } from '@/theme/theme';
import { EXAMS_ROW_HINT, describeExamRow, type ExamRowTone } from '../examListText';

type Props = {
  exam: ExamListItem;
  /** When the exam was last finished, while the Last taken order is on and the exam has been taken. */
  takenAt: number | null;
  onOpen: (examId: string) => void;
};

const TONE_COLOR: Record<ExamRowTone, string> = { primary: color.primary, clay: color.clay, muted: color.inkMuted };

/**
 * One exam: its name, "30 items · Made Dec 8, 2026", a line for its state, and the status as a word on the right
 * (never colour alone). Drawn like a `Row`; the card around it is the list's. At large text the word moves under
 * the lines and the name may wrap to three.
 */
export const ExamListRow = memo(function ExamListRow({ exam, takenAt, onOpen }: Props) {
  const isLargeText = useWindowDimensions().fontScale > LARGE_TEXT;
  const open = useCallback(() => onOpen(exam.id), [onOpen, exam.id]);
  const text = describeExamRow(exam, takenAt);
  const status = <Text style={[styles.status, isLargeText && styles.statusStacked, { color: TONE_COLOR[text.tone] }]}>{text.statusWord}</Text>;
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={text.accessibilityLabel}
      accessibilityHint={EXAMS_ROW_HINT}
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={isLargeText ? 3 : 1}>
          {text.name}
        </Text>
        <Text style={styles.subtitle} numberOfLines={isLargeText ? 3 : 1}>
          {text.summary}
        </Text>
        <Text style={styles.subtitle} numberOfLines={isLargeText ? 3 : 1}>
          {text.stateLine}
        </Text>
        {isLargeText && status}
      </View>
      {!isLargeText && status}
      <Icon name="chevronRight" size={19} color={color.chevron} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // The same box, gap and type as `Row` and the old reviewed-exam row.
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingHorizontal: 18, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  status: { fontFamily: font.ui, fontSize: 12.5 },
  statusStacked: { marginTop: 4 },
});
