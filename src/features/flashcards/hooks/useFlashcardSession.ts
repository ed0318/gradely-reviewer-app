import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import type { TopicQuestion } from '@/db/records';
import { clearFlashcardMarks, saveFlashcardPrefs } from '@/features/study/studyFiles';
import type { FlashcardDeckPrefs, FlashcardState } from '@/features/study/studyTypes';
import { buildDeck, countCards } from '../flashcardDeck';
import { useFlashcardRun } from './useFlashcardRun';

export type FlashcardPhase = 'setup' | 'deck' | 'end';

/**
 * Everything the flashcards screen does once the questions are read: the order and subset the
 * student picks (remembered per topic), starting a deck, marking cards, studying what is left,
 * and clearing marks. The marks and choices are saved as they are made.
 */
export function useFlashcardSession(topicId: string, questions: readonly TopicQuestion[], initial: FlashcardState, random: () => number = Math.random) {
  const [knownIds, setKnownIds] = useState(initial.knownIds);
  const [prefs, setPrefs] = useState<FlashcardDeckPrefs>(initial.prefs);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const changeKnown = useCallback((questionId: string, isKnown: boolean) => {
    setKnownIds((previous) => {
      const next = new Set(previous);
      if (isKnown) next.add(questionId);
      else next.delete(questionId);
      return next;
    });
  }, []);
  const { run, isMarkUnsaved, begin, leave, mark } = useFlashcardRun(topicId, changeKnown);

  const counts = useMemo(() => countCards(questions, knownIds), [questions, knownIds]);
  const phase: FlashcardPhase = !run ? 'setup' : run.index >= run.cards.length ? 'end' : 'deck';

  const choose = useCallback(
    (next: FlashcardDeckPrefs) => {
      setPrefs(next);
      saveFlashcardPrefs(topicId, next).catch((error: unknown) => console.warn('[reviewer] flashcard choice not saved', error));
    },
    [topicId],
  );
  const setOrder = useCallback((order: FlashcardDeckPrefs['order']) => choose({ ...prefs, order }), [choose, prefs]);
  const setSubset = useCallback((subset: FlashcardDeckPrefs['subset']) => choose({ ...prefs, subset }), [choose, prefs]);

  const start = useCallback(() => {
    const cards = buildDeck(questions, knownIds, prefs, random);
    if (cards.length > 0) begin(cards);
  }, [questions, knownIds, prefs, random, begin]);

  /** From the end summary: a deck of what is still unknown, and the choice saved so Start picks it next time. */
  const studyStillLearning = useCallback(() => {
    const next: FlashcardDeckPrefs = { ...prefs, subset: 'still_learning' };
    choose(next);
    const cards = buildDeck(questions, knownIds, next, random);
    if (cards.length > 0) begin(cards);
  }, [prefs, choose, questions, knownIds, random, begin]);

  const clearMarks = useCallback(() => {
    clearFlashcardMarks(topicId).then(
      () => {
        if (!isMountedRef.current) return;
        setKnownIds(new Set());
        AccessibilityInfo.announceForAccessibility('Marks cleared');
      },
      (error: unknown) => {
        console.warn('[reviewer] flashcard marks not cleared', error);
        Alert.alert('Could not clear your marks', 'Nothing has changed. Try again.');
      },
    );
  }, [topicId]);

  const askToClearMarks = useCallback(() => {
    Alert.alert('Clear your marks?', counts.known === 1 ? 'The 1 card goes back to still learning.' : `All ${counts.known} cards go back to still learning.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear marks', style: 'destructive', onPress: clearMarks },
    ]);
  }, [counts.known, clearMarks]);

  return { phase, counts, prefs, run, isMarkUnsaved, setOrder, setSubset, start, studyStillLearning, startOver: leave, mark, askToClearMarks };
}
