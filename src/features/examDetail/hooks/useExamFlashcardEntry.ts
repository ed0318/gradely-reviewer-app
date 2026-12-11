import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { openDatabase } from '@/db/client';
import { countQuestionsByTopic } from '@/db/repositories/questions';
import { decideFlashcardEntry, isBeforeStart, type ExamFlashcardEntry } from '../examFlashcardEntry';
import type { FooterAction } from '../examDetailView';

/**
 * Whether the exam detail offers the topic's flashcards: one question count, read when the screen comes into view and
 * only while the exam is not started and its topic exists. The old count stays up while it reads again; a failed read
 * leaves the entry hidden, and the exam detail carries on. Late results of a read that was left are dropped.
 */
export function useExamFlashcardEntry(topicId: string | null, footer: FooterAction): ExamFlashcardEntry | null {
  const [questionCount, setQuestionCount] = useState<number | null>(null);
  const shouldRead = topicId !== null && isBeforeStart(footer);

  useFocusEffect(
    useCallback(() => {
      if (!shouldRead) return undefined;
      const controller = new AbortController();
      const isCurrent = () => !controller.signal.aborted;
      void (async () => {
        const database = await openDatabase();
        const total = await countQuestionsByTopic(database, topicId);
        if (isCurrent()) setQuestionCount(total);
      })().catch((error: unknown) => {
        console.warn('[reviewer] exam flashcard count not read', error);
        if (isCurrent()) setQuestionCount(null);
      });
      return () => controller.abort();
    }, [shouldRead, topicId]),
  );

  return useMemo(() => decideFlashcardEntry(footer, topicId, questionCount), [footer, topicId, questionCount]);
}
