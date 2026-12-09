import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { openDatabase } from '@/db/client';
import { listReviewedExamsPage, type ReviewedExam } from '@/db/repositories/exams';
import { useExamsChangeVersion } from '../examsChangeSignal';

/** `retrying` is Try again after a failed read: the section shows it inline, so Home never goes back to its skeleton. */
export type ContinueReviewingState = { status: 'loading' | 'ready' | 'error' | 'retrying'; exams: ReviewedExam[] };
export type ContinueReviewing = ContinueReviewingState & { retry: () => void };

/** The few exams taken most recently, with best score and attempt count. Re-read when the screen comes into view or an exam changes. */
export function useContinueReviewing(limit: number): ContinueReviewing {
  const changeVersion = useExamsChangeVersion();
  const [retryCount, setRetryCount] = useState(0);
  const [state, setState] = useState<ContinueReviewingState>({ status: 'loading', exams: [] });
  const retry = useCallback(() => {
    setState({ status: 'retrying', exams: [] });
    setRetryCount((count) => count + 1);
  }, []);
  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      void openDatabase()
        .then((database) => listReviewedExamsPage(database, { limit, offset: 0 }))
        .then((exams) => {
          if (isActive) setState({ status: 'ready', exams });
        })
        .catch((error: unknown) => {
          console.warn('[reviewer] reviewed exams not read', error);
          if (isActive) setState((previous) => ({ ...previous, status: previous.exams.length > 0 ? previous.status : 'error' }));
        });
      return () => {
        isActive = false;
      };
      // `changeVersion` and `retryCount` are the triggers: an exam changed elsewhere, or the person asked again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [limit, changeVersion, retryCount]),
  );
  return { ...state, retry };
}
