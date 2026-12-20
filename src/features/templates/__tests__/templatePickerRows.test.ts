import { describe, expect, it } from 'vitest';
import type { Template } from '../templateTypes';
import { buildTemplatePickerRows, type TemplatePickerRow } from '../templatePickerRows';

const item = (setId: string, n: number) => ({ id: `${setId}-000${n}`, type: 'truefalse' as const, competency: 'c', question: `Statement ${n}`, answerIsTrue: true });
const set = (id: string, count: number): Template => ({
  id, level: 'high_school', board: null, subject: 'Mathematics', subjectKey: 'hs-mathematics', title: `Set ${id}`, order: 1, grades: null, version: 1,
  items: Array.from({ length: count }, (_, index) => item(id, index + 1)),
});
const A = set('a', 4);
const B = set('b', 2);
const none = new Set<string>();
const sets = (rows: TemplatePickerRow[]) => rows.filter((row): row is Extract<TemplatePickerRow, { kind: 'set' }> => row.kind === 'set');

describe('buildTemplatePickerRows', () => {
  it('lists collapsed sets with nothing ticked and no question rows', () => {
    const rows = buildTemplatePickerRows([A, B], { tickedIds: none, alreadyInIds: none, expandedIds: none });
    expect(rows).toHaveLength(2);
    expect(sets(rows).map((row) => [row.templateId, row.questionCount, row.alreadyInCount, row.tickState, row.isExpanded])).toEqual([
      ['a', 4, 0, 'none', false],
      ['b', 2, 0, 'none', false],
    ]);
  });

  it('reads some ticked as some and every open one ticked as all', () => {
    expect(sets(buildTemplatePickerRows([A], { tickedIds: new Set(['a-0001']), alreadyInIds: none, expandedIds: none }))[0].tickState).toBe('some');
    expect(sets(buildTemplatePickerRows([A], { tickedIds: new Set(A.items.map((entry) => entry.id)), alreadyInIds: none, expandedIds: none }))[0].tickState).toBe('all');
  });

  it('counts only the questions not yet in the topic', () => {
    const alreadyInIds = new Set(['a-0001', 'a-0002']);
    const [row] = sets(buildTemplatePickerRows([A], { tickedIds: new Set(['a-0003', 'a-0004', 'a-0001']), alreadyInIds, expandedIds: none }));
    expect(row).toMatchObject({ alreadyInCount: 2, tickState: 'all' });
    expect(sets(buildTemplatePickerRows([A], { tickedIds: new Set(['a-0003']), alreadyInIds, expandedIds: none }))[0].tickState).toBe('some');
    expect(sets(buildTemplatePickerRows([A], { tickedIds: none, alreadyInIds, expandedIds: none }))[0].tickState).toBe('none');
  });

  it('shows a set that is wholly in the topic as all, with every question already in', () => {
    const alreadyInIds = new Set(B.items.map((entry) => entry.id));
    const rows = buildTemplatePickerRows([B], { tickedIds: none, alreadyInIds, expandedIds: new Set(['b']) });
    expect(sets(rows)[0]).toMatchObject({ alreadyInCount: 2, tickState: 'all' });
    expect(rows.slice(1)).toEqual([
      { kind: 'question', key: 'b-0001', itemId: 'b-0001', number: 1, text: 'Statement 1', isTicked: true, isAlreadyIn: true },
      { kind: 'question', key: 'b-0002', itemId: 'b-0002', number: 2, text: 'Statement 2', isTicked: true, isAlreadyIn: true },
    ]);
  });

  it('adds numbered question rows under an open set only, keeping ticks of a collapsed one', () => {
    const picked = { tickedIds: new Set(['a-0002', 'b-0001']), alreadyInIds: none, expandedIds: new Set(['a']) };
    const rows = buildTemplatePickerRows([A, B], picked);
    expect(rows.map((row) => row.key)).toEqual(['a', 'a-0001', 'a-0002', 'a-0003', 'a-0004', 'b']);
    expect(rows.filter((row) => row.kind === 'question').map((row) => (row.kind === 'question' ? [row.number, row.isTicked] : null))).toEqual([[1, false], [2, true], [3, false], [4, false]]);
    expect(sets(rows)[1].tickState).toBe('some');
  });
});
