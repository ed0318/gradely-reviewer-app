import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { isUntouchedQuestion } from './questionRules';

/** The words a screen reader hears for each type, in "Saves this one and opens a new {type} question". */
export const NEXT_QUESTION_TYPE_WORDS: Record<TopicQuestion['type'], string> = {
  multiple: 'multiple choice',
  truefalse: 'true or false',
  identification: 'identification',
  essay: 'essay',
};

export const NEXT_QUESTION_ERROR = 'Could not add the next question. Your question is saved. Try again.';

/** Set on the `replace` from Next question, so that swap does not slide in; opening the editor from the topic still does (`questionScreenAnimation`). */
export const NEXT_QUESTION_SWAP_PARAM = '1';

/** The save itself failed, so nothing is claimed saved and the screen stays. Shown for Next question and for Done. */
export const QUESTION_SAVE_ERROR = 'Could not save your question. Try again.';

/** `flush` resolves `false` when the newest save failed. Anything else (including no answer) counts as saved. */
export const didSaveFail = (flushResult: unknown): boolean => flushResult === false;

/** A question with no wording and no answer text stays put: another blank beside it would only pile up empty drafts. */
export const shouldAddNextQuestion = (question: TopicQuestion): boolean => !isUntouchedQuestion(question);

/** A new question goes to the end of its section, so its number is the section's last number plus one. */
export function describeNextQuestionAdded(place: QuestionPlace | null): string {
  if (!place) return 'Question added';
  const lastInSection = place.number + (place.sectionSize - 1 - place.indexInSection);
  return `Question ${lastInSection + 1} added`;
}
