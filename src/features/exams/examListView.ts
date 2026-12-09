import type { AttemptStatus } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import { normalizeForSearch } from '@/lib/searchText';

/** The Exams tab's rules: which status an exam is in, and how a list is narrowed and put in order. Pure, so they are tested. */

export type ExamSort = 'newestMade' | 'oldestMade' | 'lastTaken';
export type ExamStatusFilter = 'all' | 'notStarted' | 'inProgress' | 'finished';
export type ExamStatusBucket = Exclude<ExamStatusFilter, 'all'>;
/** The word on the right of a row. Finer than the bucket: a scheduled or waiting exam is still "not started". */
export type ExamStatusWord = 'finished' | 'inProgress' | 'notStarted' | 'scheduled' | 'waiting';

/** One rule everywhere: the latest attempt decides. An exam with no attempt at all counts as not started. */
export function statusWordOf(latestStatus: AttemptStatus | null): ExamStatusWord {
  switch (latestStatus) {
    case 'finished':
      return 'finished';
    case 'in_progress':
      return 'inProgress';
    case 'scheduled':
      return 'scheduled';
    case 'charging':
      return 'waiting';
    case 'ready':
    // The list never reads an unconfirmed attempt as the latest one; if it did, there would be nothing to continue or start.
    case 'unconfirmed':
    case null:
      return 'notStarted';
  }
}

/** The segment an exam falls under: ready, scheduled, waiting for internet and never-started are all "not started". */
export function bucketOf(latestStatus: AttemptStatus | null): ExamStatusBucket {
  const word = statusWordOf(latestStatus);
  if (word === 'finished' || word === 'inProgress') return word;
  return 'notStarted';
}

const compareIds = (a: ExamListItem, b: ExamListItem) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function filterByStatus(exams: readonly ExamListItem[], filter: ExamStatusFilter): ExamListItem[] {
  return filter === 'all' ? [...exams] : exams.filter((exam) => bucketOf(exam.latestStatus) === filter);
}

/** Exams whose name holds `searchTerm`, any case, accents composed the same way. A blank term keeps everything. */
export function filterBySearch(exams: readonly ExamListItem[], searchTerm: string): ExamListItem[] {
  const needle = normalizeForSearch(searchTerm);
  return needle === '' ? [...exams] : exams.filter((exam) => normalizeForSearch(exam.name).includes(needle));
}

/**
 * The three orders. The id settles every tie, so two exams made in the same millisecond never swap places.
 * Last taken: taken exams by when they were last finished, newest first, then exams never taken by when they were made.
 */
export function sortExams(exams: readonly ExamListItem[], sort: ExamSort, lastTakenById: ReadonlyMap<string, number> | null): ExamListItem[] {
  const copy = [...exams];
  if (sort === 'newestMade') return copy.sort((a, b) => b.createdAt - a.createdAt || compareIds(a, b));
  if (sort === 'oldestMade') return copy.sort((a, b) => a.createdAt - b.createdAt || compareIds(a, b));
  return copy.sort((a, b) => {
    const takenA = lastTakenById?.get(a.id);
    const takenB = lastTakenById?.get(b.id);
    if (takenA !== undefined && takenB !== undefined) return takenB - takenA || compareIds(a, b);
    if (takenA !== undefined) return -1;
    if (takenB !== undefined) return 1;
    return b.createdAt - a.createdAt || compareIds(a, b);
  });
}

export type ExamListQuery = {
  searchTerm: string;
  status: ExamStatusFilter;
  sort: ExamSort;
  lastTakenById: ReadonlyMap<string, number> | null;
};

/** Whether the view needs every exam on the phone before it can be right: the default view pages as it scrolls. */
export function needsEveryExam({ searchTerm, status, sort }: Pick<ExamListQuery, 'searchTerm' | 'status' | 'sort'>): boolean {
  return searchTerm !== '' || status !== 'all' || sort !== 'newestMade';
}

/** The loaded exams, narrowed by the status segment and the search, in the chosen order. */
export function arrangeExams(exams: readonly ExamListItem[], query: ExamListQuery): ExamListItem[] {
  return sortExams(filterBySearch(filterByStatus(exams, query.status), query.searchTerm), query.sort, query.lastTakenById);
}
