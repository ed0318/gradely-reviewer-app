import React from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { HomeSectionEmpty } from '@/components/HomeSectionEmpty';
import { HomeSectionReadError } from '@/components/HomeSectionReadError';
import { ShowAllLink } from '@/components/ShowAllLink';
import { space } from '@/theme/theme';
import type { ContinueReviewing } from '../hooks/useContinueReviewing';
import { ReviewedExamRow } from './ReviewedExamRow';

const openAllExams = () => router.navigate('/exams');

/**
 * "Continue reviewing." The few most recent exams, with "Show all" for the rest.
 * Only a handful are ever given to it, so plain rows are enough. Once the phone
 * has been read and holds no exam, a small "No exams yet" card stands in, with
 * "Show all" dimmed. If the phone could not be read, a short note with Try again
 * stands in, rather than the section quietly missing.
 */
export function ContinueReviewingList({ reviewing }: { reviewing: ContinueReviewing }) {
  if (reviewing.status === 'error' || reviewing.status === 'retrying') {
    return (
      <>
        <Eyebrow label="CONTINUE REVIEWING" />
        <HomeSectionReadError message="Couldn't read your exams from this phone." isRetrying={reviewing.status === 'retrying'} onRetry={reviewing.retry} style={styles.section} />
      </>
    );
  }
  if (reviewing.exams.length === 0) {
    if (reviewing.status !== 'ready') return null;
    return (
      <>
        <Eyebrow label="CONTINUE REVIEWING" trailing={<ShowAllLink onPress={openAllExams} accessibilityLabel="Show all exams" disabled />} />
        <HomeSectionEmpty icon="exam" title="No exams yet" body="Start an exam above and it shows up here." style={styles.section} />
      </>
    );
  }
  return (
    <>
      <Eyebrow label="CONTINUE REVIEWING" trailing={<ShowAllLink onPress={openAllExams} accessibilityLabel="Show all exams" />} />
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
});
