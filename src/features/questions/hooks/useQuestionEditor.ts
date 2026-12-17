import { useCallback, useEffect, useRef, useState } from 'react';
import type { TopicQuestion } from '@/db/records';
import { updateQueryData, useLocalQuery } from '@/lib/query';
import { createId } from '@/lib/ids';
import { useDebouncedSave } from '@/state/useDebouncedSave';
import { deleteQuestionAndRefreshLists, moveQuestion, saveQuestion } from '../actions';
import { placeKnownInDetail } from '../cache';
import { questionDetailKey, readQuestionDetail, readQuestionPlace, type QuestionDetailRead } from '../queries';
import { applyDraftChange, type DraftChange } from '../questionDraft';
import { isUntouchedQuestion } from '../questionRules';

/**
 * The question screen's copy of one question: read once, changed here, and
 * written a moment after typing pauses. Its number and place in its section
 * are read from the database, so a Move or a change of type shows once it has
 * landed. A question from a template is `locked`: it is shown, never written, and only Move works on it. Leaving the screen writes what is waiting, and sweeps away a question
 * nobody typed into. Nothing marks its read stale (the topics signal leaves it out), so what was typed is never overwritten.
 */
export function useQuestionEditor(questionId: string) {
  const detail = useLocalQuery({ queryKey: questionDetailKey(questionId), queryFn: (signal) => readQuestionDetail(questionId, signal) });
  const { data, error, isFetching, refetch } = detail;
  // What was typed here: it wins over what was read, which is only where the editor starts.
  const [draft, setDraft] = useState<TopicQuestion | null>(null);
  const read = data?.question ?? null;
  const question = draft ?? read;
  const questionRef = useRef<TopicQuestion | null>(null);
  const saver = useDebouncedSave(saveQuestion);
  const { schedule, flush } = saver;

  // The question as first read is the one the editor owns from then on; a later answer (a save's, a place) never replaces it.
  useEffect(() => {
    if (questionRef.current === null) questionRef.current = read;
  }, [read]);

  const loadStatus = data ? (data.question ? (data.question.templateItemId === undefined ? 'ready' : 'locked') : 'missing') : error !== null && !isFetching ? 'error' : 'loading';

  // Declared after the saver, so on leaving its flush is queued before this delete.
  useEffect(
    () => () => {
      const current = questionRef.current;
      if (current && current.templateItemId === undefined && isUntouchedQuestion(current)) void deleteQuestionAndRefreshLists(current.id).catch((error: unknown) => console.warn('[reviewer] blank question kept', error));
    },
    [],
  );

  const refreshPlace = useCallback(async () => {
    try {
      const next = await readQuestionPlace(questionId);
      updateQueryData<QuestionDetailRead>(questionDetailKey(questionId), placeKnownInDetail(next));
    } catch (error) {
      console.warn('[reviewer] place not read', error);
    }
  }, [questionId]);

  const change = useCallback(
    (draftChange: DraftChange) => {
      const previous = questionRef.current;
      if (!previous || previous.templateItemId !== undefined) return;
      const next = applyDraftChange(previous, draftChange, createId);
      if (next === previous) return;
      questionRef.current = next;
      setDraft(next);
      schedule(next);
      // A new type moves the question to another section: write now, then show where it landed.
      if (draftChange.kind === 'type') void flush().then(refreshPlace);
    },
    [schedule, flush, refreshPlace],
  );

  /** Moves once whatever was typed has landed, so the move reads the question as it now is. */
  const move = useCallback(
    async (direction: -1 | 1) => {
      await flush();
      try {
        if (await moveQuestion(questionId, direction)) await refreshPlace();
      } catch (error) {
        console.warn('[reviewer] question not moved', error);
      }
    },
    [questionId, flush, refreshPlace],
  );

  /** Deletes this question once whatever was typed has landed. The screen is left by the caller. */
  const deleteThisQuestion = useCallback(async () => {
    await flush();
    await deleteQuestionAndRefreshLists(questionId);
  }, [questionId, flush]);

  return { question, place: data?.place ?? null, loadStatus, saveStatus: saver.status, change, move, flush, deleteThisQuestion, retry: refetch };
}
