import type { FilterMenuOption } from '@/components/FilterMenuButton';
import type { ExamListItem } from '@/db/repositories/exams';
import { manilaParts } from '@/lib/manilaDay';
import { formatScorePoints } from './formatExam';
import type { ExamSort, ExamStatusFilter, ExamStatusWord } from './examListView';
import { statusWordOf } from './examListView';

/** The words of the Exams tab, from docs/specs/reviewer-exams-navigation.md (Strings). Pure, so they are tested. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Dec 8, 2026": always with the year, so a made date and a taken date never look alike across years. Manila time. */
export function formatDateMade(timestamp: number): string {
  const { year, month, day } = manilaParts(timestamp);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export const EXAM_SORT_MENU_TITLE = 'SORT BY';
export const EXAM_SORT_OPTIONS: ReadonlyArray<FilterMenuOption<ExamSort>> = [
  { value: 'newestMade', label: 'Newest made' },
  { value: 'oldestMade', label: 'Oldest made' },
  { value: 'lastTaken', label: 'Last taken' },
];

export const EXAMS_LOADING_LABEL = 'Loading your exams';
export const EXAMS_LOADING_MORE = 'Loading more exams';
export const EXAMS_FILL_ERROR = 'Could not read the rest of your exams';
export const EXAMS_FILL_RETRY = 'Try again';
export const EXAMS_EMPTY_TITLE = 'No exams yet';
export const EXAMS_EMPTY_BODY = 'Make an exam from one of your topics and it shows up here.';
export const EXAMS_SHOW_ALL = 'Show all exams';
export const EXAMS_ROW_HINT = 'Opens the exam';

const pluralExams = (count: number) => (count === 1 ? 'exam' : 'exams');
const describeItems = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

export type ExamCountInput = {
  /** Rows the view shows. */
  shown: number;
  /** Rows read so far. */
  loaded: number;
  /** A short page has come back: nothing more is on the phone. */
  isComplete: boolean;
  /** A search or a status segment is on. */
  isNarrowed: boolean;
};

/**
 * The count line without its order (the search bar adds " · newest made") and what a screen reader says
 * for it, without the order too. "14 exams", "3 of 14 exams", "50+ exams", "3 of 50+ exams".
 */
export function describeExamCount({ shown, loaded, isComplete, isNarrowed }: ExamCountInput): { text: string; spoken: string } {
  const isSameAsLoaded = !isNarrowed || (isComplete && shown === loaded);
  if (isSameAsLoaded) {
    if (isComplete) return { text: `${loaded} ${pluralExams(loaded)}`, spoken: `${loaded} ${pluralExams(loaded)}` };
    return { text: `${loaded}+ exams`, spoken: `${loaded} or more exams` };
  }
  if (isComplete) return { text: `${shown} of ${loaded} ${pluralExams(loaded)}`, spoken: `${shown} of ${loaded} ${pluralExams(loaded)}` };
  return { text: `${shown} of ${loaded}+ exams`, spoken: `${shown} of ${loaded} or more exams` };
}

export type ExamRowTone = 'primary' | 'clay' | 'muted';

const STATUS_TEXT: Record<ExamStatusWord, { word: string; tone: ExamRowTone }> = {
  finished: { word: 'Finished', tone: 'primary' },
  inProgress: { word: 'In progress', tone: 'clay' },
  notStarted: { word: 'Not started', tone: 'muted' },
  scheduled: { word: 'Scheduled', tone: 'clay' },
  waiting: { word: 'Waiting', tone: 'clay' },
};

function describeStateLine(exam: ExamListItem, word: ExamStatusWord): string {
  switch (word) {
    case 'finished': {
      const attempts = `${exam.attemptCount} ${exam.attemptCount === 1 ? 'attempt' : 'attempts'}`;
      return `${attempts} · last ${formatScorePoints(exam.latestScore ?? 0)}/${formatScorePoints(exam.latestTotalPoints ?? 0)}`;
    }
    case 'inProgress':
      return `Attempt ${exam.attemptCount} started`;
    case 'notStarted':
      return 'Not taken yet';
    case 'scheduled':
      return 'Open to see the start time';
    case 'waiting':
      return 'Waiting for internet';
  }
}

export type ExamRowText = {
  name: string;
  statusWord: string;
  tone: ExamRowTone;
  /** "30 items · Made Dec 8, 2026", or "Taken ..." under the Last taken order for an exam that has been taken. */
  summary: string;
  stateLine: string;
  accessibilityLabel: string;
};

/** What one row of the Exams tab says. `takenAt` is set only while the Last taken order is on, and only for a taken exam. */
export function describeExamRow(exam: ExamListItem, takenAt: number | null): ExamRowText {
  const word = statusWordOf(exam.latestStatus);
  const { word: statusWord, tone } = STATUS_TEXT[word];
  const items = describeItems(exam.itemCount);
  const stateLine = describeStateLine(exam, word);
  const dateWord = takenAt === null ? 'Made' : 'Taken';
  const date = formatDateMade(takenAt ?? exam.createdAt);
  return {
    name: exam.name,
    statusWord,
    tone,
    summary: `${items} · ${dateWord} ${date}`,
    stateLine,
    accessibilityLabel: `${exam.name}, ${statusWord}, ${items}, ${dateWord.toLowerCase()} ${date}. ${stateLine}`,
  };
}

const SEGMENT_NAMES: Record<Exclude<ExamStatusFilter, 'all'>, string> = { notStarted: 'Not started', inProgress: 'In progress', finished: 'Finished' };
const SEGMENT_EMPTY_TITLES: Record<Exclude<ExamStatusFilter, 'all'>, string> = {
  notStarted: 'No exams to start',
  inProgress: 'No exams in progress',
  finished: 'No finished exams',
};

/** The words for a status segment that holds nothing, with or without a search typed. */
export function describeSegmentEmpty(filter: Exclude<ExamStatusFilter, 'all'>, searchTerm: string): { title: string; body: string } {
  if (searchTerm === '') return { title: SEGMENT_EMPTY_TITLES[filter], body: 'Try another filter, or show every exam.' };
  return { title: `No matches in ${SEGMENT_NAMES[filter]}`, body: `Nothing in this filter matches “${searchTerm}”. Show all exams to search every one.` };
}

export const describeNoSearchMatch = (searchTerm: string): string => `Nothing matches “${searchTerm}”.`;
