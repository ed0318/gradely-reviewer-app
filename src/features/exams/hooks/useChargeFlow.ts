import { useCallback, useEffect, useRef, useState } from 'react';
import { runCharge } from '../actions';
import type { SavedRetake } from '../actions';
import type { PendingCharge } from '../chargeFlow';
import { calculateExamCostUnits } from '@/lib/pointUnits';
import { usePoints } from '@/state/PointsProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { logAction } from '@/devLog/actionLog';

export type ChargeFlowState =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'insufficient'; itemCount: number; neededUnits: number }
  /** No answer from the server: the attempt waits, and Try again sends the same key. */
  | { kind: 'offline'; pending: PendingCharge; reason: 'offline' | 'unavailable'; isRetrying: boolean }
  | { kind: 'failed'; title: string; message: string };

const OTHER_RETAKE_WAITING: ChargeFlowState = {
  kind: 'failed',
  title: 'Another retake is still waiting',
  message: 'Another retake of this exam is saved and waiting for the internet. Go online and let it finish, then try again. Nothing new was charged.',
};

const FAILED_UNEXPECTEDLY: ChargeFlowState = { kind: 'failed', title: 'Something went wrong', message: "Couldn't make the exam. Nothing was charged. Try again." };

/**
 * What the screen shows while an exam or a retake is being charged for and
 * made: working, the Not enough points sheet, the offline sheet, or a failure.
 * The rules themselves are in `chargeFlow.ts`; this only turns them into state.
 * `begin` takes a function that saves the attempt as `charging` (step 1), so the
 * same hook serves a new exam and a retake.
 */
export function useChargeFlow(onReady: (attemptId: string) => void) {
  const { applyServerBalance } = usePoints();
  const [state, setState] = useState<ChargeFlowState>({ kind: 'idle' });
  const isMountedRef = useIsMountedRef();
  const controllerRef = useRef<AbortController | null>(null);
  // Set from the first tap until the attempt is saved and settled, so a second tap (on another retake button) cannot save and charge a second attempt.
  const isBeginningRef = useRef(false);
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  });
  // Leaving the screen drops the request; the attempt stays `charging` and is settled the next time the app opens.
  useEffect(() => () => controllerRef.current?.abort(), []);

  const settle = useCallback(
    async (pending: PendingCharge) => {
      const controller = new AbortController();
      controllerRef.current = controller;
      const outcome = await runCharge(pending, { onBalance: applyServerBalance, signal: controller.signal });
      if (!isMountedRef.current) return;
      switch (outcome.kind) {
        case 'ready':
          setState({ kind: 'idle' });
          onReadyRef.current(outcome.attemptId);
          return;
        case 'insufficient_points':
          setState({ kind: 'insufficient', itemCount: outcome.itemCount, neededUnits: calculateExamCostUnits(outcome.itemCount) });
          return;
        case 'offline':
        case 'unavailable':
          setState({ kind: 'offline', pending: { ...pending, itemCount: outcome.itemCount }, reason: outcome.kind, isRetrying: false });
          return;
        case 'rejected':
          setState({ kind: 'failed', title: "The server couldn't take this exam", message: 'Nothing was charged. Check the exam details and try again.' });
          return;
        case 'source_missing':
          setState({ kind: 'failed', title: 'The topic has no questions left', message: 'The points for this exam were used, but there is nothing left in the topic to build it from.' });
          return;
        case 'topic_empty':
          setState({ kind: 'failed', title: 'The topic has no questions left', message: 'Nothing was charged. Add questions to the topic and make the exam again.' });
          return;
        case 'topic_gone':
          setState({ kind: 'failed', title: 'The topic was deleted', message: 'Nothing was charged. Make the exam again from another topic.' });
          return;
        case 'unconfirmed':
          setState({ kind: 'failed', title: 'Charge not confirmed', message: "We could not confirm this exam's charge. Check your points history before you make it again." });
          return;
        case 'settled':
          // Another run (the app opening) already made it: same as ready.
          setState({ kind: 'idle' });
          onReadyRef.current(outcome.attemptId);
          return;
        case 'gone':
          setState({
            kind: 'failed',
            title: 'This exam is no longer saved',
            message: outcome.mayHaveCharged
              ? 'It was removed from this phone. We could not confirm whether it was charged. Check your points history before you make it again.'
              : 'It was removed from this phone. Nothing was charged.',
          });
          return;
        case 'cancelled':
          setState({ kind: 'idle' });
      }
    },
    [applyServerBalance, isMountedRef],
  );

  const begin = useCallback(
    async (savePending: () => Promise<SavedRetake>) => {
      if (isBeginningRef.current) return;
      isBeginningRef.current = true;
      setState({ kind: 'working' });
      try {
        const pending = await savePending();
        if (!isMountedRef.current) return;
        if (!pending) {
          setState({ kind: 'failed', title: 'Nothing to retake', message: 'That exam has no questions to retake.' });
          return;
        }
        if ('kind' in pending) {
          setState(OTHER_RETAKE_WAITING);
          return;
        }
        await settle(pending);
      } catch (error) {
        console.warn('[reviewer] exam not made', error);
        if (isMountedRef.current) setState(FAILED_UNEXPECTEDLY);
      } finally {
        isBeginningRef.current = false;
      }
    },
    [isMountedRef, settle],
  );

  const retry = useCallback(async () => {
    if (state.kind !== 'offline') return;
    logAction('Exam › Try charge again');
    setState({ ...state, isRetrying: true });
    try {
      await settle(state.pending);
    } catch (error) {
      console.warn('[reviewer] charge not retried', error);
      if (isMountedRef.current) setState(FAILED_UNEXPECTEDLY);
    }
  }, [isMountedRef, settle, state]);

  const dismiss = useCallback(() => setState({ kind: 'idle' }), []);

  return { state, isBusy: state.kind === 'working' || (state.kind === 'offline' && state.isRetrying), begin, retry, dismiss };
}
