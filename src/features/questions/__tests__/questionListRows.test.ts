import { describe, expect, it } from 'vitest';
import type { NumberedQuestion } from '@/db/repositories/questionList';
import { buildOneOfEachType } from '@/db/testing/fixtures';
import { addToCount, buildListEntries, canRestoreAmongLoaded, insertRowAndRenumber, removeRowAndRenumber, sumCounts } from '../questionListRows';

const rows: NumberedQuestion[] = buildOneOfEachType().map((question, index) => ({ question, number: index + 1 }));
const counts = { multiple: 52, truefalse: 14, identification: 12, essay: 6 };

describe('question list rows', () => {
  it('puts a header with the whole count before each section', () => {
    const entries = buildListEntries(rows, counts);
    expect(entries.map((entry) => (entry.kind === 'header' ? `${entry.type}:${entry.count}` : entry.key))).toEqual([
      'multiple:52',
      'q-multiple',
      'truefalse:14',
      'q-truefalse',
      'identification:12',
      'q-identification',
      'essay:6',
      'q-essay',
    ]);
  });

  it('shows only the sections that have loaded rows, so an unfinished page ends mid-section', () => {
    expect(buildListEntries(rows.slice(0, 2), counts).filter((entry) => entry.kind === 'header')).toHaveLength(2);
    expect(buildListEntries([], counts)).toEqual([]);
  });

  it('removes a row and renumbers the ones after it', () => {
    const next = removeRowAndRenumber(rows, 'q-truefalse');
    expect(next.map((row) => [row.question.id, row.number])).toEqual([
      ['q-multiple', 1],
      ['q-identification', 2],
      ['q-essay', 3],
    ]);
    expect(removeRowAndRenumber(rows, 'missing')).toBe(rows);
  });

  it('puts a restored row back in its place and renumbers the ones after it', () => {
    const removed = rows[1];
    const without = removeRowAndRenumber(rows, removed.question.id);
    expect(insertRowAndRenumber(without, removed)).toEqual(rows);
    expect(insertRowAndRenumber([], removed)).toEqual([removed]);
    // Restoring the last one appends it.
    const last = rows[3];
    expect(insertRowAndRenumber(removeRowAndRenumber(rows, last.question.id), last)).toEqual(rows);
  });

  it('lets an Undo into the loaded rows only when its place is among them, or right after the last one of a fully loaded list', () => {
    const last = rows[rows.length - 1].number;
    expect(canRestoreAmongLoaded(rows, 1, true)).toBe(true);
    expect(canRestoreAmongLoaded(rows, last, true)).toBe(true);
    // Past the loaded end with more to come: the next page brings it.
    expect(canRestoreAmongLoaded(rows, last + 1, true)).toBe(false);
    expect(canRestoreAmongLoaded(rows, last + 11, true)).toBe(false);
    // Everything is loaded: the end of the list is where it belongs, but nothing further.
    expect(canRestoreAmongLoaded(rows, last + 1, false)).toBe(true);
    expect(canRestoreAmongLoaded(rows, last + 2, false)).toBe(false);
    expect(canRestoreAmongLoaded([], 1, false)).toBe(true);
    expect(canRestoreAmongLoaded([], 15, true)).toBe(false);
  });

  it('adjusts and sums the counts', () => {
    expect(sumCounts(counts)).toBe(84);
    expect(addToCount(counts, 'essay', -1).essay).toBe(5);
    expect(addToCount({ ...counts, essay: 0 }, 'essay', -1).essay).toBe(0);
  });
});
