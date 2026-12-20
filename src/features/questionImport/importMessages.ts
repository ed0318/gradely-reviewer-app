import { QUESTION_TYPES, TYPE_LABEL } from '@/features/questions/questionRules';
import type { ImportedQuestion, ParsedQuestions } from './questionSheet';

/** What the import screen says when something other than the sheet itself goes wrong. */
export const IMPORT_NOTICE = {
  pickerMissing: 'This version of the app cannot open files yet. Update the app, or paste your rows below.',
  tooLarge: 'That file is too large to be a list of questions. Pick a smaller one.',
  unreadable: 'That file could not be opened. Try another one.',
  pasteEmpty: 'Paste the rows first, starting with the header row.',
  templateUnavailable: 'This device cannot share files.',
  templateFailed: 'The template could not be created.',
  saveFailed: 'The questions could not be saved. Nothing was added. Try again.',
} as const;

/** The ⋮ menu row on a topic, and the button in an empty topic. */
export const IMPORT_MENU = {
  label: 'Import questions from Excel',
  hint: 'Fill in a spreadsheet once instead of typing each question.',
} as const;

export const ANNOUNCE_READING = 'Reading the file.';
export const ANNOUNCE_TOPIC_GONE = 'Topic not found. It may have been deleted.';

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

export const describeQuestions = (count: number): string => plural(count, 'question', 'questions');

/** "2 rows need a fix", "1 row needs a fix". */
export const describeIssueCount = (count: number): string => `${count} ${count === 1 ? 'row needs' : 'rows need'} a fix`;

/** "2 multiple choice · 1 true or false", for the types the sheet holds. */
export function describeTypeCounts(questions: readonly ImportedQuestion[]): string {
  return QUESTION_TYPES.map((type) => ({ type, count: questions.filter((question) => question.type === type).length }))
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.count} ${TYPE_LABEL[entry.type].toLowerCase()}`)
    .join(' · ');
}

/** The Import button: only what will really be added, no words in brackets. Off when there is nothing, or when the topic is full. */
export function describeImportButton(landing: number, skipped = 0, isTopicFull = false): string {
  if (landing === 0) return skipped > 0 && !isTopicFull ? 'Nothing new to import' : 'Nothing to import';
  return `Import ${describeQuestions(landing)}`;
}

/** The preview line when any question is already in the topic or repeated in the file. */
export const describeSkippedLine = (count: number): string =>
  count === 1 ? '1 already in this topic or repeated in the file. It will be skipped.' : `${count} already in this topic or repeated in the file. They will be skipped.`;

/** Spoken after a read: a sheet's result, in the words of the preview. */
export function describeReadResult({ questions, issues }: ParsedQuestions, skipped = 0): string {
  if (questions.length === 0) {
    const wholeFile = issues.find((issue) => issue.row === 0);
    if (wholeFile) return `No questions ready. ${wholeFile.message}`;
    return issues.length > 0 ? `No questions ready, ${describeIssueCount(issues.length)}.` : 'No questions ready.';
  }
  const ready = `${describeQuestions(questions.length)} ready`;
  const spoken = issues.length > 0 ? `${ready}, ${describeIssueCount(issues.length)}.` : `${ready}.`;
  return skipped > 0 ? `${spoken} ${skipped} will be skipped.` : spoken;
}

/** Spoken after the screen closes: there is no toast. */
export const describeImportDone = (count: number, topicTitle: string): string => `${plural(count, 'question added', 'questions added')} to ${topicTitle}.`;
