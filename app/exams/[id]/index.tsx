import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Screen } from '@/components/Screen';
import { ExamDetailMessage } from '@/features/examDetail/components/ExamDetailMessage';
import { ExamDetailReady } from '@/features/examDetail/components/ExamDetailReady';
import { ExamDetailSkeleton } from '@/features/examDetail/components/ExamDetailSkeleton';
import { useExamDetail } from '@/features/examDetail/hooks/useExamDetail';

/**
 * Exam detail: everything about one exam and the one next action. `id` is the exam's id (the attempt screens under
 * `exam/[id]` take an attempt's id). Read from the phone, so it works offline; only a retake's charge needs internet.
 */
export default function ExamDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { load, scores, view, reload, retryExam, retryScores } = useExamDetail(id);

  if (load.status === 'ready' && view) {
    return <ExamDetailReady exam={load.exam} topicTitle={load.topicTitle} view={view} scores={scores} onReload={reload} onRetryScores={retryScores} />;
  }
  return (
    <Screen>
      {load.status === 'loading' && <ExamDetailSkeleton />}
      {(load.status === 'error' || load.status === 'missing') && <ExamDetailMessage kind={load.status} onRetry={retryExam} />}
    </Screen>
  );
}
