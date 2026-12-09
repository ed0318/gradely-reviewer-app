import React from 'react';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { EXAM_DETAIL } from '../examDetailText';

/** The exam could not be read ("Could not open this exam", with Try again) or no longer exists ("Exam not found"), under a Back bar. */
export function ExamDetailMessage({ kind, onRetry }: { kind: 'error' | 'missing'; onRetry: () => void }) {
  return (
    <>
      <BackBar label={EXAM_DETAIL.back} />
      {kind === 'error' ? (
        <EmptyStateWithAction icon="error" title={EXAM_DETAIL.errorTitle} subtitle={EXAM_DETAIL.errorBody} actionLabel={EXAM_DETAIL.retry} onAction={onRetry} />
      ) : (
        <EmptyState icon="exam" title={EXAM_DETAIL.goneTitle} subtitle={EXAM_DETAIL.goneBody} />
      )}
    </>
  );
}
