import { useMemo } from 'react';
import { useLocalQuery } from '@/lib/query';
import { decideFlashcardEntry, isBeforeStart, type ExamFlashcardEntry } from '../examFlashcardEntry';
import type { FooterAction } from '../examDetailView';
import { flashcardCountKey, readFlashcardCount } from '../flashcardCountQuery';

/**
 * Whether the exam detail offers the topic's flashcards: one question count (under the topic's flashcard deck key),
 * read when the screen opens and only while the exam is not started and its topic exists. It is read again when a
 * question is added, removed or imported (that marks the deck stale), not on every return. The old count stays up
 * while it reads again; a failed read hides the entry, and the exam detail carries on. Late results of a read that
 * was left are dropped.
 */
export function useExamFlashcardEntry(topicId: string | null, footer: FooterAction): ExamFlashcardEntry | null {
  const shouldRead = topicId !== null && isBeforeStart(footer);
  const { data, lastFailure } = useLocalQuery<number>({
    queryKey: flashcardCountKey(topicId ?? ''),
    queryFn: () => readFlashcardCount(topicId ?? ''),
    enabled: shouldRead,
  });
  // A failed read, first or later, leaves no count to trust.
  const questionCount = lastFailure === null && data !== undefined ? data : null;
  return useMemo(() => decideFlashcardEntry(footer, topicId, questionCount), [footer, topicId, questionCount]);
}
