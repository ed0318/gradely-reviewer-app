import React from 'react';
import { Eyebrow } from '@/components/Eyebrow';
import { EXAM_DETAIL } from '../examDetailText';
import type { HistoryRow } from '../examDetailView';
import { useAttemptsPaging } from '../hooks/useAttemptsPaging';
import { openAttemptResults } from '../openAttemptResults';
import { AttemptsTable } from './AttemptsTable';

/** ATTEMPTS: the finished attempts, each opening its results. */
export function ExamAttemptsSection({ rows }: { rows: readonly HistoryRow[] }) {
  const paging = useAttemptsPaging(rows);
  return (
    <>
      <Eyebrow label={EXAM_DETAIL.attempts} />
      <AttemptsTable paging={paging} onOpenAttempt={openAttemptResults} />
    </>
  );
}
