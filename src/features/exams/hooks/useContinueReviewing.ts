import { useCallback, useState } from 'react';
import type { ReviewedExam } from '@/db/repositories/exams';
import { useLocalQuery } from '@/lib/query';
import { examsQueryKeys } from '../examsQueryKeys';
import { readReviewedExams } from '../queries';

/** `retrying` is Try again after a failed read: the section shows it inline, so Home never goes back to its skeleton. */
export type ContinueReviewingState = { status: 'loading' | 'ready' | 'error' | 'retrying'; exams: ReviewedExam[] };
export type ContinueReviewing = ContinueReviewingState & { retry: () => void };

const NO_EXAMS: ReviewedExam[] = [];

/**
 * The few exams taken most recently, with best score and attempt count (`['exams','reviewed',{limit}]`). Read when
 * Home opens and again only when an exam change marks it stale. Rows already shown stay when a later read fails.
 */
export function useContinueReviewing(limit: number): ContinueReviewing {
  const [isRetrying, setIsRetrying] = useState(false);
  const { data, lastFailure, refetch } = useLocalQuery<ReviewedExam[]>({
    queryKey: examsQueryKeys.reviewed(limit),
    queryFn: () => readReviewedExams(limit),
    onAnswer: () => setIsRetrying(false),
  });
  const retry = useCallback(() => {
    setIsRetrying(true);
    refetch();
  }, [refetch]);

  // A failed read keeps the rows on screen; with nothing to keep, it is an error.
  let status: ContinueReviewingState['status'] = 'loading';
  if (data && (data.length > 0 || lastFailure === null)) status = 'ready';
  else if (isRetrying) status = 'retrying';
  else if (lastFailure !== null) status = 'error';
  return { status, exams: data ?? NO_EXAMS, retry };
}
