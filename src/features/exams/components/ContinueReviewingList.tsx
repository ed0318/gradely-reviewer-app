import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { color, font, space } from '@/theme/theme';
import type { ContinueReviewingState } from '../hooks/useContinueReviewing';
import { ReviewedExamRow } from './ReviewedExamRow';

/**
 * "Continue reviewing." The few most recent exams. Only a handful are ever given
 * to it, so plain rows are enough (Progress holds the long list). Nothing is
 * drawn until there is an exam taken, so a new phone's Home stays short.
 */
export function ContinueReviewingList({ reviewing }: { reviewing: ContinueReviewingState }) {
  if (reviewing.exams.length === 0) return null;
  // The first is the one taken most recently, which is also where Progress opens by itself.
  const openProgress = () => router.navigate({ pathname: '/progress', params: { examId: reviewing.exams[0].examId } });
  return (
    <>
      <Eyebrow
        label="CONTINUE REVIEWING"
        trailing={
          <Pressable onPress={openProgress} hitSlop={14} accessibilityRole="link" accessibilityLabel="Open Progress">
            <Text style={styles.linkLabel}>Progress</Text>
          </Pressable>
        }
      />
      <Card style={styles.section}>
        {reviewing.exams.map((exam, index) => (
          <React.Fragment key={exam.examId}>
            {index > 0 && <Divider />}
            <ReviewedExamRow exam={exam} />
          </React.Fragment>
        ))}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space.section },
  linkLabel: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
});
