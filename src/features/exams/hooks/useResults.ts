import { useCallback, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { STALE, updateQueryData, useLocalQuery } from '@/lib/query';
import { markEssay } from '../attemptActions';
import { readResults } from '../attemptQueries';
import { savePendingRetake, type RetakeMode } from '../actions';
import { markEssayInResults, type ResultsData, type ResultsReady } from '../cache';
import { examsQueryKeys } from '../examsQueryKeys';
import { describeScoreChange, isBestSoFar } from '../formatExam';
import { buildResultItems, selectItemsToReview } from '../resultItems';
import { buildRetakeOptions } from '../retakeOptions';
import { scoreAttempt } from '../scoreAttempt';
import { useChargeFlow } from './useChargeFlow';
import { useSpendConfirmation } from './useSpendConfirmation';

export type ResultsState = { status: 'loading' } | { status: 'error' } | { status: 'missing' } | ({ status: 'ready' } & Omit<ResultsReady, 'kind'>);

/**
 * Everything the results screen shows and does: the score (counting essays as
 * they are marked), the change from last time, what to review, the three retakes
 * (shuffled, missed, flagged) through the same charge flow as a new exam, and deleting the exam.
 */
export function useResults(attemptId: string) {
  const { data, lastFailure, isFetching, refetch } = useLocalQuery<ResultsData>({
    queryKey: examsQueryKeys.results(attemptId),
    queryFn: () => readResults(attemptId),
  });
  const [showAll, setShowAll] = useState(false);
  // Which retake button was tapped last, so only that one shows the spinner while the charge runs.
  const [busyMode, setBusyMode] = useState<RetakeMode | null>(null);

  // Not taken yet, or half taken: that is the take screen's job.
  const isNotFinished = data?.kind === 'notFinished';
  useEffect(() => {
    if (isNotFinished) router.replace({ pathname: '/exam/[id]/take', params: { id: attemptId } });
  }, [isNotFinished, attemptId]);

  // Try again shows the spinner again until its answer comes.
  const isError = data === undefined && lastFailure !== null && !isFetching;
  const state = useMemo<ResultsState>(() => {
    if (data === undefined) return isError ? { status: 'error' } : { status: 'loading' };
    if (data.kind === 'missing') return { status: 'missing' };
    if (data.kind === 'notFinished') return { status: 'loading' };
    return { status: 'ready', ...data };
  }, [data, isError]);

  const flow = useChargeFlow(
    useCallback((newAttemptId: string) => router.replace({ pathname: '/exam/[id]/take', params: { id: newAttemptId } }), []),
  );
  const { begin } = flow;
  const confirmation = useSpendConfirmation();
  const { ask } = confirmation;

  const ready = state.status === 'ready' ? state : null;
  const items = useMemo(() => (ready ? buildResultItems(ready.questions, ready.answers) : []), [ready]);
  const summary = useMemo(() => (ready ? scoreAttempt(ready.questions, ready.answers) : null), [ready]);
  const retakeOptions = useMemo(() => (ready ? buildRetakeOptions(ready.questions, ready.answers) : null), [ready]);
  const toReview = useMemo(() => selectItemsToReview(items), [items]);

  const markEssayRight = useCallback(
    (questionId: string, isCorrect: boolean) => {
      if (!ready) return;
      // Shown at once, with no read; the score is saved behind it. The score is worked out from what the screen holds
      // after this mark (not the answers of the render the tap came from), so two marks before a render both count.
      const held: { data: ResultsData | null } = { data: null };
      const mark = markEssayInResults(questionId, isCorrect);
      updateQueryData<ResultsData>(examsQueryKeys.results(attemptId), (data, key) => {
        const next = mark(data, key);
        if (next !== STALE) held.data = next;
        return next;
      });
      const latest = held.data?.kind === 'ready' ? held.data : ready;
      void markEssay(attemptId, latest.questions, latest.answers, questionId, isCorrect).catch((error: unknown) => console.warn('[reviewer] essay mark not saved', error));
    },
    [attemptId, ready],
  );

  // Asks first, with the item count of the retake that was tapped; only a Yes starts the charge.
  const retake = useCallback(
    (mode: RetakeMode) => {
      const itemCount = retakeOptions?.[mode]?.itemCount;
      if (itemCount === undefined) return;
      ask('retake', itemCount, () => {
        setBusyMode(mode);
        void begin(() => savePendingRetake({ sourceAttemptId: attemptId, mode }));
      });
    },
    [ask, attemptId, begin, retakeOptions],
  );

  const current = summary ? { score: summary.score, totalPoints: summary.totalPoints } : null;
  return {
    state,
    retry: refetch,
    summary,
    items: showAll ? items : toReview,
    reviewCount: toReview.length,
    totalCount: items.length,
    showAll,
    toggleShowAll: () => setShowAll((value) => !value),
    changeText: ready && current ? describeScoreChange(ready.previous, current) : null,
    isBest: ready && current ? isBestSoFar(ready.best, current) : false,
    retakeOptions,
    retake,
    busyMode,
    markEssay: markEssayRight,
    flow,
    confirmation,
  };
}
