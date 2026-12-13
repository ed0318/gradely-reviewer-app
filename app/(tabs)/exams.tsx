import React, { useCallback } from 'react';
import { router } from 'expo-router';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PrimaryPill } from '@/components/PrimaryPill';
import { PILL_HIT_SLOP } from '@/components/touchSlop';
import { Screen } from '@/components/Screen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TourTarget } from '@/features/tour/TourTarget';
import { ExamListSkeleton } from '@/features/exams/components/ExamListSkeleton';
import { ExamsListBody } from '@/features/exams/components/ExamsListBody';
import { NoExamsYet } from '@/features/exams/components/NoExamsYet';
import { useExamsList } from '@/features/exams/hooks/useExamsList';

/**
 * Exams: every exam on this phone, newest made first, with a search, three orders and a status filter. A tap opens
 * the exam's detail. Read from the phone, so it works offline.
 */
export default function ExamsScreen() {
  const list = useExamsList();
  const startNewExam = useCallback(() => router.push('/exam/new'), []);
  const hasRows = list.status === 'ready' && !list.hasNoExams;
  return (
    <Screen>
      {/* One New exam at a time: while the list is empty (or loading, or failed) the button in the content is the only one.
          ScreenHeader keeps the action row's height with or without a pill, so the title does not move when it appears. */}
      <ScreenHeader eyebrow="EXAMS" title="Exams" action={hasRows ? (
          <TourTarget id="exams.new" hitSlop={PILL_HIT_SLOP}>
            <PrimaryPill label="New exam" icon="add" onPress={startNewExam} />
          </TourTarget>
        ) : undefined} />
      {list.status === 'loading' && <ExamListSkeleton />}
      {list.status === 'error' && (
        <EmptyStateWithAction icon="error" title="Couldn't read your exams" subtitle="Something went wrong reading them from this phone." actionLabel="Try again" onAction={list.retry} />
      )}
      {list.hasNoExams && <NoExamsYet onNewExam={startNewExam} />}
      {list.status === 'ready' && !list.hasNoExams && <ExamsListBody list={list} />}
    </Screen>
  );
}
