import { calculateExamCostUnits, findMaxExamItems } from '@/lib/pointUnits';

/** The create-exam form's rules: how many items (fixed by the topic), what they cost, what is left. All integer units. */

/** An exam uses every question of its topic, so the count is not chosen: the topic's questions, up to the 100 an exam can hold. */
export function fixedItemCount(questionCount: number): number {
  return findMaxExamItems(questionCount);
}

/** Said while the topic has no questions: nothing can be made from it yet. */
export const NO_QUESTIONS_MESSAGE = 'This topic has no questions yet';

/** What the exam costs: one unit an item. Zero while the topic has no questions (nothing can be made then). */
export function costOfExam(itemCount: number): number {
  return itemCount > 0 ? calculateExamCostUnits(itemCount) : 0;
}

/** The balance once the exam is paid for. Null while no balance has been reported. */
export function balanceAfterUnits(balanceUnits: number | null, costUnits: number): number | null {
  return balanceUnits === null ? null : balanceUnits - costUnits;
}

/** "Topic title #3" for a topic that already has two exams; just the title for the first. */
export function suggestExamName(topicTitle: string, examsMadeFromTopic: number): string {
  const title = topicTitle.trim();
  return examsMadeFromTopic > 0 ? `${title} #${examsMadeFromTopic + 1}` : title;
}

export const MAX_EXAM_NAME_LENGTH = 120;
