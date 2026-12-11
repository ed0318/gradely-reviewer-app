import { router } from 'expo-router';
import { logAction } from '@/devLog/actionLog';
import type { ExamFlashcardEntry } from './examFlashcardEntry';

/** Pushes the topic's flashcards over the exam detail; `from: 'exam'` makes the header Back say "Exam". Free, nothing starts. */
export function openExamFlashcards(entry: ExamFlashcardEntry): void {
  logAction('Exam › Review with flashcards', { cards: entry.cardCount });
  router.push({ pathname: '/topic/[id]/flashcards', params: { id: entry.topicId, from: 'exam' } });
}
