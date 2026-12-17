import { useCallback } from 'react';
import { savePendingRetake } from '@/features/exams/actions';
import { useChargeFlow } from '@/features/exams/hooks/useChargeFlow';
import { useSpendConfirmation } from '@/features/exams/hooks/useSpendConfirmation';
import { openAttemptToTake } from '../openAttemptToTake';

/**
 * Retake on the detail: the whole exam, shuffled, copied from the source attempt (attempt 1), through the same charge
 * flow and sheets as a new exam, after asking (`source.itemCount` is what it would charge for). On success the take screen is pushed over the detail. Every way the flow ends
 * without it (keep for later, dismissed) reads the exam again, because "keep for later" saves a waiting attempt
 * the card must show. `sheetsFlow` goes to `ChargeSheets`.
 */
export function useExamRetake(source: { attemptId: string; itemCount: number } | null, reload: () => void) {
  const flow = useChargeFlow(openAttemptToTake);
  const confirmation = useSpendConfirmation();
  const { begin, dismiss } = flow;
  const { ask } = confirmation;
  const sourceAttemptId = source?.attemptId ?? null;
  const itemCount = source?.itemCount ?? 0;

  const retake = useCallback(() => {
    if (sourceAttemptId === null) return;
    ask('retake', itemCount, () => void begin(() => savePendingRetake({ sourceAttemptId, mode: 'shuffled' })));
  }, [ask, begin, itemCount, sourceAttemptId]);

  const dismissAndReload = useCallback(() => {
    dismiss();
    reload();
  }, [dismiss, reload]);

  return { retake, confirmation, isBusy: flow.isBusy, sheetsFlow: { ...flow, dismiss: dismissAndReload }, dismissAndReload };
}
