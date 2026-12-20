import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { router } from 'expo-router';
import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { addBlankQuestion } from '../actions';
import { TOPIC_FULL_MESSAGE } from '../topicLimitWords';
import { NEXT_QUESTION_ERROR, NEXT_QUESTION_SWAP_PARAM, QUESTION_SAVE_ERROR, describeNextQuestionAdded, didSaveFail, shouldAddNextQuestion } from '../nextQuestionPlan';

/**
 * Next question: saves the one being written, adds a blank question of the same type to the same topic and swaps to
 * it, so Back still returns to the topic. One tap, one question: a second tap while it works does nothing. A question
 * with nothing typed keeps the cursor and makes no new draft. If the save fails nothing is added and the screen stays
 * with a save error; if adding fails the current question stays, saved. A topic that holds its limit adds nothing and says it is full.
 */
export function useNextQuestion(question: TopicQuestion | null, place: QuestionPlace | null, flush: () => Promise<unknown>) {
  const [isAdding, setIsAdding] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const isAddingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const addNext = useCallback(async () => {
    if (isAddingRef.current || !question || !shouldAddNextQuestion(question)) return;
    isAddingRef.current = true;
    setIsAdding(true);
    setErrorText(null);
    try {
      if (didSaveFail(await flush())) {
        if (isMountedRef.current) setErrorText(QUESTION_SAVE_ERROR);
        return;
      }
      const added = await addBlankQuestion(question.topicId, undefined, question.type);
      if (added === null) {
        // The current question is saved; the topic holds its limit, so no blank one is opened.
        if (isMountedRef.current) setErrorText(TOPIC_FULL_MESSAGE);
        AccessibilityInfo.announceForAccessibility(TOPIC_FULL_MESSAGE);
        return;
      }
      router.replace({ pathname: '/question/[id]', params: { id: added.id, swap: NEXT_QUESTION_SWAP_PARAM } });
      AccessibilityInfo.announceForAccessibility(describeNextQuestionAdded(place));
    } catch (error) {
      console.warn('[reviewer] next question not added', error);
      if (isMountedRef.current) setErrorText(NEXT_QUESTION_ERROR);
    } finally {
      isAddingRef.current = false;
      if (isMountedRef.current) setIsAdding(false);
    }
  }, [question, place, flush]);

  return { isAdding, hasFailed: errorText !== null, errorText, addNext };
}
