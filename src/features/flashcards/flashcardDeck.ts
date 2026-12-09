import type { QuestionType, TopicQuestion } from '@/db/records';
import type { FlashcardDeckPrefs } from '@/features/study/studyTypes';

export const NO_GUIDE_TEXT = 'No answer guide for this question.';

export type CardCounts = { total: number; known: number; learning: number };

/** Known cards are counted over the topic's current questions only, so a deleted question's old mark never shows. */
export function countCards(questions: readonly TopicQuestion[], knownIds: ReadonlySet<string>): CardCounts {
  const known = questions.filter((question) => knownIds.has(question.id)).length;
  return { total: questions.length, known, learning: questions.length - known };
}

/** Fisher-Yates on a copy. `random` returns a number in [0, 1), so a test can fix the order. */
export function shuffleCards<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(random() * (index + 1));
    [copy[index], copy[swapWith]] = [copy[swapWith], copy[index]];
  }
  return copy;
}

/** The cards of one run: the chosen subset of the topic's questions, in order or shuffled once. */
export function buildDeck(
  questions: readonly TopicQuestion[],
  knownIds: ReadonlySet<string>,
  prefs: FlashcardDeckPrefs,
  random: () => number = Math.random,
): TopicQuestion[] {
  const subset = prefs.subset === 'still_learning' ? questions.filter((question) => !knownIds.has(question.id)) : [...questions];
  return prefs.order === 'shuffled' ? shuffleCards(subset, random) : subset;
}

/** What the back of the card shows. */
export function describeCardAnswer(question: TopicQuestion): string {
  switch (question.type) {
    case 'multiple':
      return question.choices
        .filter((choice) => choice.isCorrect)
        .map((choice) => choice.choiceText)
        .join('; ');
    case 'truefalse':
      return question.answerIsTrue ? 'True' : 'False';
    case 'identification':
      return question.answer;
    case 'essay':
      return question.answerGuide?.trim() ? question.answerGuide.trim() : NO_GUIDE_TEXT;
  }
}

const TYPE_WORDS: Record<QuestionType, { label: string; spoken: string }> = {
  multiple: { label: 'MULTIPLE CHOICE', spoken: 'multiple choice' },
  truefalse: { label: 'TRUE OR FALSE', spoken: 'true or false' },
  identification: { label: 'IDENTIFICATION', spoken: 'identification' },
  essay: { label: 'ESSAY', spoken: 'essay' },
};

export const describeCardType = (type: QuestionType) => TYPE_WORDS[type];

export function pluralCards(count: number): string {
  return count === 1 ? '1 card' : `${count} cards`;
}

/** Whether a drag of `translationX` (with `velocityX`) marks the card, and which way. Right = known. */
export function resolveSwipe(translationX: number, velocityX: number, width: number): 'known' | 'learning' | null {
  'worklet'; // Called from the gesture's UI-thread handler.
  const isFlick = Math.abs(velocityX) > 800;
  const distance = isFlick ? velocityX : translationX;
  const isFarEnough = isFlick || Math.abs(translationX) > width * 0.25;
  if (!isFarEnough) return null;
  return distance > 0 ? 'known' : 'learning';
}
