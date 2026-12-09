import { useCallback } from 'react';
import { savePendingRetake } from '@/features/exams/actions';
import { useChargeFlow } from '@/features/exams/hooks/useChargeFlow';
import { openAttemptToTake } from '../openAttemptToTake';

/**
 * Retake on the detail: the whole exam, shuffled, copied from `sourceAttemptId` (attempt 1), through the same charge
 * flow and sheets as a new exam. On success the take screen is pushed over the detail. Every way the flow ends
 * without it (keep for later, dismissed) reads the exam again, because "keep for later" saves a waiting attempt
 * the card must show. `sheetsFlow` goes to `ChargeSheets`.
 */
export function useExamRetake(sourceAttemptId: string | null, reload: () => void) {
  const flow = useChargeFlow(openAttemptToTake);
  const { begin, dismiss } = flow;

  const retake = useCallback(() => {
    if (sourceAttemptId === null) return;
    void begin(() => savePendingRetake({ sourceAttemptId, mode: 'shuffled' }));
  }, [begin, sourceAttemptId]);

  const dismissAndReload = useCallback(() => {
    dismiss();
    reload();
  }, [dismiss, reload]);

  return { retake, isBusy: flow.isBusy, sheetsFlow: { ...flow, dismiss: dismissAndReload }, dismissAndReload };
}
