import React, { memo, useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { formatDateAndTime } from '@/lib/formatDateTime';
import { openExamDetail } from '@/features/examDetail/openExamDetail';
import type { ReviewedExam } from '@/db/repositories/exams';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color, font } from '@/theme/theme';
import { EXAMS_ROW_HINT } from '../examListText';
import { formatScorePoints, fractionToPercent } from '../formatExam';

/**
 * "80%  Civil Service — Numerical drill", then when it was last taken, then
 * "30 items · 22 attempts · last 24/30". Opens the exam. Drawn like
 * a `Row` (a third line made it a row of its own); the list or card around it is
 * the caller's.
 */
export const ReviewedExamRow = memo(function ReviewedExamRow({ exam }: { exam: ReviewedExam }) {
  // As `Row`: one line at ordinary sizes. At large text the name shows in full and the other lines take up to three.
  const isLargeText = useIsLargeText();
  const lines = isLargeText ? 3 : 1;
  const open = useCallback(() => openExamDetail(exam.examId), [exam.examId]);
  const best = exam.bestFraction === null ? '–' : `${fractionToPercent(exam.bestFraction)}%`;
  const attempts = `${exam.finishedAttemptCount} ${exam.finishedAttemptCount === 1 ? 'attempt' : 'attempts'}`;
  const meta = `${exam.itemCount} items · ${attempts} · last ${formatScorePoints(exam.lastScore)}/${formatScorePoints(exam.lastTotalPoints)}`;
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityHint={EXAMS_ROW_HINT}
      android_ripple={{ color: color.ripple }}
      style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
    >
      <View style={styles.best}>
        <Text style={styles.bestText}>{best}</Text>
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={isLargeText ? undefined : 1}>
          {exam.name}
        </Text>
        <Text style={styles.subtitle} numberOfLines={lines}>
          {formatDateAndTime(exam.lastFinishedAt)}
        </Text>
        <Text style={styles.subtitle} numberOfLines={lines}>
          {meta}
        </Text>
      </View>
      <Icon name="chevronRight" size={19} color={color.chevron} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // The same box, gap and type as `Row`.
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingHorizontal: 18, paddingVertical: 10 },
  pressed: { backgroundColor: color.paper },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  subtitle: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
  best: { width: 52, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: color.paper },
  bestText: { fontFamily: font.monoStrong, fontSize: 14, color: color.primary },
});
