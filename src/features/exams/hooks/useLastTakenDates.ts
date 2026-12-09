import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { openDatabase } from '@/db/client';
import { listReviewedExamsPage } from '@/db/repositories/exams';
import { useExamsChangeVersion } from '../examsChangeSignal';

/** Every exam with a finished attempt: one summary row each, so one read holds them all. */
const EVERY_REVIEWED_EXAM = 100_000;

type Read = { byExamId: ReadonlyMap<string, number> | null; hasFailed: boolean };

/**
 * When each exam was last finished, for the Last taken order. Read only while `isWanted`, so the other orders
 * never pay for it: exam id to the finish time of its newest finished attempt. `byExamId` is null until the read lands.
 */
export function useLastTakenDates(isWanted: boolean) {
  const changeVersion = useExamsChangeVersion();
  const [retryCount, setRetryCount] = useState(0);
  const [read, setRead] = useState<Read>({ byExamId: null, hasFailed: false });

  useFocusEffect(
    useCallback(() => {
      if (!isWanted) return undefined;
      let isActive = true;
      void openDatabase()
        .then((database) => listReviewedExamsPage(database, { limit: EVERY_REVIEWED_EXAM, offset: 0 }))
        .then((reviewed) => {
          if (isActive) setRead({ byExamId: new Map(reviewed.map((exam) => [exam.examId, exam.lastFinishedAt])), hasFailed: false });
        })
        .catch((error: unknown) => {
          console.warn('[reviewer] last taken dates not read', error);
          if (isActive) setRead((previous) => ({ ...previous, hasFailed: true }));
        });
      return () => {
        isActive = false;
      };
      // `changeVersion` and `retryCount` are the triggers: an exam finished elsewhere, and Try again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isWanted, changeVersion, retryCount]),
  );

  const retry = useCallback(() => {
    setRead((previous) => ({ ...previous, hasFailed: false }));
    setRetryCount((count) => count + 1);
  }, []);

  return { byExamId: read.byExamId, hasFailed: read.hasFailed, retry };
}
