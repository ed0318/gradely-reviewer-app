import type { FooterAction } from './examDetailView';

export type ExamFlashcardEntry = { topicId: string; cardCount: number };

/** True while the exam has not been started: the footer is Start (ready) or Start now (scheduled). */
export const isBeforeStart = (footer: FooterAction): boolean => footer.kind === 'start' || footer.kind === 'startNow';

/**
 * The flashcards entry under the primary button. Shown only before the exam starts, for a topic that still exists
 * and has at least one question. `questionCount` is null while it is not read yet or when the read failed.
 */
export function decideFlashcardEntry(footer: FooterAction, topicId: string | null, questionCount: number | null): ExamFlashcardEntry | null {
  if (!isBeforeStart(footer) || topicId === null) return null;
  if (questionCount === null || questionCount < 1) return null;
  return { topicId, cardCount: questionCount };
}
