import React, { memo, useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Row } from '@/components/Row';
import type { ReviewedExam } from '@/db/repositories/exams';
import { color, font } from '@/theme/theme';
import { formatScorePoints } from '../formatExam';

/** "80%  Civil Service — Numerical drill · 30 items · 22 attempts · last 24/30". Opens Progress on this exam. */
export const ReviewedExamRow = memo(function ReviewedExamRow({ exam }: { exam: ReviewedExam }) {
  const open = useCallback(() => router.navigate({ pathname: '/progress', params: { examId: exam.examId } }), [exam.examId]);
  const best = exam.bestFraction === null ? '–' : `${Math.round(exam.bestFraction * 100)}%`;
  const attempts = `${exam.finishedAttemptCount} ${exam.finishedAttemptCount === 1 ? 'attempt' : 'attempts'}`;
  const meta = `${exam.itemCount} items · ${attempts} · last ${formatScorePoints(exam.lastScore)}/${formatScorePoints(exam.lastTotalPoints)}`;
  return (
    <Row
      title={exam.name}
      subtitle={meta}
      minHeight={68}
      showChevron
      onPress={open}
      leading={
        <View style={styles.best}>
          <Text style={styles.bestText}>{best}</Text>
        </View>
      }
    />
  );
});

const styles = StyleSheet.create({
  best: { width: 52, height: 44, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: color.paper },
  bestText: { fontFamily: font.monoStrong, fontSize: 14, color: color.primary },
});
