import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { TopicQuestion } from '@/db/records';
import { toManilaDay } from '@/features/study/studyCalendar';
import { recordStudyActivity, saveFlashcardMark } from '@/features/study/studyFiles';
import { serverNow } from '@/lib/serverClock';

export type FlashcardRun = { cards: TopicQuestion[]; index: number; knew: number; learning: number };

/**
 * One pass through a deck: which card is up, how many were marked each way, and saving every mark
 * the moment it is made. A mark for any card but the one showing is ignored, so a swipe and a
 * button pressed together cannot mark two cards.
 */
export function useFlashcardRun(topicId: string, onKnownChange: (questionId: string, isKnown: boolean) => void) {
  const [run, setRun] = useState<FlashcardRun | null>(null);
  const [isMarkUnsaved, setIsMarkUnsaved] = useState(false);
  // The latest run, so two marks in one tick both see the card the first one moved to.
  const runRef = useRef<FlashcardRun | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const begin = useCallback((cards: TopicQuestion[]) => {
    const fresh = { cards, index: 0, knew: 0, learning: 0 };
    runRef.current = fresh;
    setRun(fresh);
    setIsMarkUnsaved(false);
  }, []);

  const leave = useCallback(() => {
    runRef.current = null;
    setRun(null);
    setIsMarkUnsaved(false);
  }, []);

  const mark = useCallback(
    (questionId: string, isKnown: boolean) => {
      const current = runRef.current;
      if (!isMountedRef.current || !current || current.cards[current.index]?.id !== questionId) return;
      const next = { ...current, index: current.index + 1, knew: current.knew + (isKnown ? 1 : 0), learning: current.learning + (isKnown ? 0 : 1) };
      runRef.current = next;
      setRun(next);
      setIsMarkUnsaved(false);
      onKnownChange(questionId, isKnown);
      void recordStudyActivity({ day: toManilaDay(serverNow()), cards: 1 });
      saveFlashcardMark(topicId, questionId, isKnown).catch((error: unknown) => {
        console.warn('[reviewer] flashcard mark not saved', error);
        if (isMountedRef.current) setIsMarkUnsaved(true);
      });
      if (next.index < next.cards.length) {
        AccessibilityInfo.announceForAccessibility(`${isKnown ? 'Knew it' : 'Still learning'}. Card ${next.index + 1} of ${next.cards.length}.`);
      }
    },
    [topicId, onKnownChange],
  );

  return { run, isMarkUnsaved, begin, leave, mark };
}
