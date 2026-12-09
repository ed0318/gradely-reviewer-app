import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { savePendingRetake } from '@/features/exams/actions';
import { useChargeFlow } from '@/features/exams/hooks/useChargeFlow';
import type { MostMissedQuestion } from '../weakSpots';

/**
 * Retaking the missed items from a most-missed card: the same charge flow, saved
 * retake and sheets as Results ("missed" mode), opening the new attempt when it is
 * made. `busyKey` is the source attempt whose charge is running (every button for that exam spins); every other button waits.
 */
export function useWeakSpotRetake() {
  const flow = useChargeFlow(useCallback((attemptId: string) => router.push({ pathname: '/exam/[id]/take', params: { id: attemptId } }), []));
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const { begin, isBusy } = flow;

  const retake = useCallback(
    (question: MostMissedQuestion) => {
      setChosenKey(question.retake.sourceAttemptId);
      void begin(() => savePendingRetake({ sourceAttemptId: question.retake.sourceAttemptId, mode: 'missed' }));
    },
    [begin],
  );

  return { flow, retake, isRetakeBusy: isBusy, busyKey: isBusy ? chosenKey : null };
}
