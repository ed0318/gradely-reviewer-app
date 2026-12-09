import { describe, expect, it } from 'vitest';
import type { AttemptStatus } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import { arrangeExams, bucketOf, filterBySearch, filterByStatus, needsEveryExam, sortExams, statusWordOf } from '../examListView';

const exam = (id: string, name: string, createdAt: number, latestStatus: AttemptStatus | null = 'ready'): ExamListItem => ({
  id,
  topicId: null,
  name,
  itemCount: 10,
  shuffleQuestions: false,
  shuffleChoices: false,
  createdAt,
  attemptCount: latestStatus === null ? 0 : 1,
  latestStatus,
  latestScore: null,
  latestTotalPoints: null,
});
const ids = (exams: readonly ExamListItem[]) => exams.map((item) => item.id);

describe('status of an exam (D1: the latest attempt decides)', () => {
  it.each([
    ['finished', 'finished', 'finished'],
    ['in_progress', 'inProgress', 'inProgress'],
    ['ready', 'notStarted', 'notStarted'],
    [null, 'notStarted', 'notStarted'],
    ['scheduled', 'scheduled', 'notStarted'],
    ['charging', 'waiting', 'notStarted'],
    ['unconfirmed', 'notStarted', 'notStarted'],
  ] as const)('%s is the word %s and the %s segment', (latest, word, bucket) => {
    expect(statusWordOf(latest)).toBe(word);
    expect(bucketOf(latest)).toBe(bucket);
  });

  it('filters by segment, and All keeps every exam', () => {
    const all = [exam('a', 'A', 1, 'finished'), exam('b', 'B', 2, 'in_progress'), exam('c', 'C', 3, 'scheduled'), exam('d', 'D', 4, 'charging'), exam('e', 'E', 5, null)];
    expect(ids(filterByStatus(all, 'all'))).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(ids(filterByStatus(all, 'finished'))).toEqual(['a']);
    expect(ids(filterByStatus(all, 'inProgress'))).toEqual(['b']);
    expect(ids(filterByStatus(all, 'notStarted'))).toEqual(['c', 'd', 'e']);
  });
});

describe('search by name', () => {
  const all = [exam('a', 'Café Français', 1), exam('b', 'Numerical drill', 2), exam('c', 'LET Gen Ed', 3)];

  it('ignores case and spaces round the term', () => {
    expect(ids(filterBySearch(all, '  NUMER '))).toEqual(['b']);
  });

  it('finds an accented name whichever way the accent was typed', () => {
    expect(ids(filterBySearch(all, 'café'))).toEqual(['a']);
    expect(ids(filterBySearch(all, 'café'))).toEqual(['a']);
  });

  it('keeps everything for a blank term and finds nothing for a stranger', () => {
    expect(filterBySearch(all, '')).toHaveLength(3);
    expect(filterBySearch(all, 'zzz')).toEqual([]);
  });
});

describe('the three orders', () => {
  const a = exam('a', 'A', 100);
  const b = exam('b', 'B', 300);
  const c = exam('c', 'C', 200);

  it('newest made first, oldest made first', () => {
    expect(ids(sortExams([a, b, c], 'newestMade', null))).toEqual(['b', 'c', 'a']);
    expect(ids(sortExams([a, b, c], 'oldestMade', null))).toEqual(['a', 'c', 'b']);
  });

  it('settles a tie by id, both ways', () => {
    const x = exam('x', 'X', 50);
    const y = exam('y', 'Y', 50);
    expect(ids(sortExams([y, x], 'newestMade', null))).toEqual(['x', 'y']);
    expect(ids(sortExams([y, x], 'oldestMade', null))).toEqual(['x', 'y']);
  });

  it('last taken puts taken exams first by when they were finished, then never-taken ones by when they were made', () => {
    const taken = new Map([['a', 900], ['c', 500]]);
    expect(ids(sortExams([b, a, c], 'lastTaken', taken))).toEqual(['a', 'c', 'b']);
    const never = [exam('n1', 'N1', 10), exam('n2', 'N2', 20)];
    expect(ids(sortExams([...never, c], 'lastTaken', new Map([['c', 5]])))).toEqual(['c', 'n2', 'n1']);
  });

  it('last taken breaks a tie on the taken time, and on the made time, by id', () => {
    const x = exam('x', 'X', 10);
    const y = exam('y', 'Y', 10);
    expect(ids(sortExams([y, x], 'lastTaken', new Map([['x', 7], ['y', 7]])))).toEqual(['x', 'y']);
    expect(ids(sortExams([y, x], 'lastTaken', new Map()))).toEqual(['x', 'y']);
  });

  it('does not change the list it was given', () => {
    const list = [a, b, c];
    sortExams(list, 'newestMade', null);
    expect(ids(list)).toEqual(['a', 'b', 'c']);
  });
});

describe('arrangeExams and needsEveryExam', () => {
  const all = [exam('a', 'Algebra', 1, 'finished'), exam('b', 'Algebra 2', 2, 'in_progress'), exam('c', 'Biology', 3, 'finished')];

  it('narrows by segment, then search, then orders', () => {
    expect(ids(arrangeExams(all, { searchTerm: 'alg', status: 'finished', sort: 'newestMade', lastTakenById: null }))).toEqual(['a']);
    expect(ids(arrangeExams(all, { searchTerm: 'alg', status: 'all', sort: 'oldestMade', lastTakenById: null }))).toEqual(['a', 'b']);
  });

  it('only the plain newest-first view can page as it scrolls', () => {
    expect(needsEveryExam({ searchTerm: '', status: 'all', sort: 'newestMade' })).toBe(false);
    expect(needsEveryExam({ searchTerm: 'x', status: 'all', sort: 'newestMade' })).toBe(true);
    expect(needsEveryExam({ searchTerm: '', status: 'finished', sort: 'newestMade' })).toBe(true);
    expect(needsEveryExam({ searchTerm: '', status: 'all', sort: 'oldestMade' })).toBe(true);
    expect(needsEveryExam({ searchTerm: '', status: 'all', sort: 'lastTaken' })).toBe(true);
  });
});
