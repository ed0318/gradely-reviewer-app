import { describeQuestions } from '@/features/questionImport/importMessages';

/** The words of "Import from templates" (spec "Copy"). Strings live here, not in the screens. */

export const TEMPLATE_IMPORT_WORDS = {
  /** What the questions are, and are not: shown on the question screen only. */
  disclaimer:
    'Practice questions written by Gradely. Not affiliated with or endorsed by DepEd, CHED, PRC or CSC. They are not actual or past exam questions, and they may have mistakes. Check the answers. You can edit or delete any question. For study only, not medical, tax or legal advice. Laws and rates can change.',
  /** The empty topic's button, and the ⋮ row. */
  emptyButton: { label: 'Import from templates', hint: 'Opens the question templates' },
  menu: { label: 'Import questions from templates', hint: 'Pick practice questions for your level.' },
  subjects: {
    backLabel: 'Topic',
    title: 'Import from templates',
    line: 'Pick a subject. You choose the questions next.',
    boardLabel: 'BOARD EXAM',
    noLevelTitle: 'Pick your level first',
    noLevelSubtitle: 'Templates match what you are studying for. Set your level in Settings, under Education level.',
    otherTitle: 'No templates for this level',
    otherSubtitle: 'Templates are for the school levels and board exams. You can write your own questions or import them from Excel.',
  },
  questions: {
    backLabel: 'Templates',
    selectAll: 'Select all',
    clear: 'Clear',
    alreadyIn: 'Already in this topic',
    writeFailed: 'Could not add the questions. Nothing was changed. Try again.',
    readFailedTitle: 'Could not open this subject',
    readFailedSubtitle: 'Something went wrong reading your topic.',
    tryAgain: 'Try again',
    unknownTitle: 'Subject not found',
    unknownSubtitle: 'It may have been removed in an update.',
  },
} as const;

/** "INTO ALGEBRA", over the title of both screens. */
export const describeIntoTopic = (topicTitle: string): string => `INTO ${(topicTitle.trim() || 'THIS TOPIC').toUpperCase()}`;

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** A subject row: "3 sets · 60 questions". */
export const describeSubjectCounts = (setCount: number, questionCount: number): string => `${plural(setCount, 'set', 'sets')} · ${describeQuestions(questionCount)}`;

export const describeSelected = (count: number): string => `${count} selected`;

/** A set row: "20 questions", "20 questions, 5 already in this topic" or "All 20 already in this topic". */
export function describeSetLine(questionCount: number, alreadyInCount: number): string {
  if (alreadyInCount === 0) return describeQuestions(questionCount);
  if (alreadyInCount >= questionCount) return `All ${questionCount} already in this topic`;
  return `${describeQuestions(questionCount)}, ${alreadyInCount} already in this topic`;
}

export const describeShowSet = (setTitle: string): string => `Show questions in ${setTitle}`;
export const describeHideSet = (setTitle: string): string => `Hide questions in ${setTitle}`;

/** The Import button: off with nothing ticked, and off with "Nothing left to import" when every question is already in. */
export function describeImportButton(selectedCount: number, hasNothingLeft: boolean): string {
  if (hasNothingLeft) return 'Nothing left to import';
  return selectedCount === 0 ? 'Import questions' : `Import ${describeQuestions(selectedCount)}`;
}
