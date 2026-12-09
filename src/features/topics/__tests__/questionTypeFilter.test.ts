import { describe, expect, it } from 'vitest';
import { countForFilter, describeNarrowedCount, filterRowsByType, isFilterLoaded } from '../questionTypeFilter';
import { buildTopicRows, countsOf } from './questionFixtures';

const SIZES = { multiple: 3, truefalse: 2, identification: 2, essay: 1 };
const rows = buildTopicRows(SIZES);

describe('filterRowsByType', () => {
  it('All keeps every row, in order (the same array)', () => {
    expect(filterRowsByType(rows, 'all')).toBe(rows);
  });

  it('a type keeps only its rows, in order', () => {
    expect(filterRowsByType(rows, 'truefalse').map((row) => row.question.id)).toEqual(['truefalse-1', 'truefalse-2']);
  });

  it('keeps the whole-topic number of each row', () => {
    expect(filterRowsByType(rows, 'essay').map((row) => row.number)).toEqual([8]);
    expect(filterRowsByType(rows, 'identification').map((row) => row.number)).toEqual([6, 7]);
  });

  it('gives nothing for a type that is not among the rows', () => {
    expect(filterRowsByType(rows.slice(0, 3), 'essay')).toEqual([]);
  });
});

describe('countForFilter', () => {
  const counts = countsOf({ multiple: 24, truefalse: 6, identification: 7, essay: 3 });

  it('All is the sum of the counts, a type is its own count', () => {
    expect(countForFilter(counts, 'all')).toBe(40);
    expect(countForFilter(counts, 'essay')).toBe(3);
  });

  it('follows the counts under a search (they already match it)', () => {
    expect(countForFilter(countsOf({ multiple: 1, essay: 1 }), 'all')).toBe(2);
    expect(countForFilter(countsOf({ multiple: 1, essay: 1 }), 'truefalse')).toBe(0);
  });
});

describe('isFilterLoaded', () => {
  it('All never needs a fill', () => {
    expect(isFilterLoaded([], countsOf({ essay: 5 }), 'all')).toBe(true);
  });

  it('is incomplete while fewer rows of the type are loaded than the count says', () => {
    expect(isFilterLoaded(rows.slice(0, 5), countsOf(SIZES), 'essay')).toBe(false);
    expect(isFilterLoaded(rows.slice(0, 4), countsOf(SIZES), 'truefalse')).toBe(false);
  });

  it('is complete once the loaded rows of the type reach the count, wherever the other rows are', () => {
    expect(isFilterLoaded(rows.slice(0, 5), countsOf(SIZES), 'multiple')).toBe(true);
    expect(isFilterLoaded(rows, countsOf(SIZES), 'essay')).toBe(true);
    expect(isFilterLoaded([...rows].reverse(), countsOf(SIZES), 'essay')).toBe(true);
  });

  it('is complete for a type with none', () => {
    expect(isFilterLoaded([], countsOf({ multiple: 4 }), 'essay')).toBe(true);
  });
});

describe('describeNarrowedCount', () => {
  it('search only: "2 of 40 questions"', () => {
    expect(describeNarrowedCount({ shown: 2, total: 40, filter: 'all' })).toBe('2 of 40 questions');
  });

  it('type only: "6 of 40 questions · essay"', () => {
    expect(describeNarrowedCount({ shown: 6, total: 40, filter: 'essay' })).toBe('6 of 40 questions · essay');
    expect(describeNarrowedCount({ shown: 24, total: 40, filter: 'multiple' })).toBe('24 of 40 questions · multiple choice');
  });

  it('a type that is the whole topic: "6 questions · essay"', () => {
    expect(describeNarrowedCount({ shown: 6, total: 6, filter: 'essay' })).toBe('6 questions · essay');
  });

  it('one question reads in the singular', () => {
    expect(describeNarrowedCount({ shown: 1, total: 1, filter: 'essay' })).toBe('1 question · essay');
    expect(describeNarrowedCount({ shown: 1, total: 40, filter: 'truefalse' })).toBe('1 of 40 questions · true or false');
  });

  it('is hidden when nothing narrows the list', () => {
    expect(describeNarrowedCount({ shown: 40, total: 40, filter: 'all' })).toBeNull();
    expect(describeNarrowedCount({ shown: 1, total: 1, filter: 'all' })).toBeNull();
  });

  it('is hidden when nothing shows: the empty state says it', () => {
    expect(describeNarrowedCount({ shown: 0, total: 40, filter: 'essay' })).toBeNull();
    expect(describeNarrowedCount({ shown: 0, total: 40, filter: 'all' })).toBeNull();
  });
});
