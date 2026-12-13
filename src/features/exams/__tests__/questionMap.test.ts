import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { buildQuestionMapCells, describeOpenQuestionMap, describeQuestionCell, isAnswerGiven } = await import('../questionMapCells');
const { useQuestionMap } = await import('../hooks/useQuestionMap');

afterEach(() => cleanupHooks());

const questions = [{ id: 'q1' }, { id: 'q2' }, { id: 'q3' }, { id: 'q4' }];
const given = {
  q1: { given: 'B', isFlagged: false },
  q2: { given: '', isFlagged: true },
  q3: { given: '  ', isFlagged: false },
  q4: { given: 'True', isFlagged: true },
} as never;

describe('the question map cells', () => {
  it('numbers every question from 1 and marks answered, blank and flagged by what the answers hold', () => {
    const cells = buildQuestionMapCells(questions, given, 2, false);
    expect(cells.map((cell) => cell.number)).toEqual([1, 2, 3, 4]);
    expect(cells.map((cell) => cell.isAnswered)).toEqual([true, false, false, true]);
    expect(cells.map((cell) => cell.isFlagged)).toEqual([false, true, false, true]);
    expect(cells.map((cell) => cell.isCurrent)).toEqual([false, false, true, false]);
  });

  it('treats a question with no answer record yet as not answered and not flagged', () => {
    expect(buildQuestionMapCells([{ id: 'x' }], {}, 0, false)[0]).toMatchObject({ isAnswered: false, isFlagged: false });
    expect(isAnswerGiven(undefined)).toBe(false);
  });

  it('flagged only keeps the flagged ones, each with its own place in the exam', () => {
    const cells = buildQuestionMapCells(questions, given, 0, true);
    expect(cells.map((cell) => [cell.number, cell.index])).toEqual([[2, 1], [4, 3]]);
  });

  it('says each state in words, not colour', () => {
    expect(describeQuestionCell({ number: 7, isAnswered: true, isFlagged: false })).toBe('Question 7, answered');
    expect(describeQuestionCell({ number: 7, isAnswered: false, isFlagged: false })).toBe('Question 7, not answered');
    expect(describeQuestionCell({ number: 7, isAnswered: false, isFlagged: true })).toBe('Question 7, flagged');
    expect(describeQuestionCell({ number: 7, isAnswered: true, isFlagged: true })).toBe('Question 7, answered and flagged');
    expect(describeOpenQuestionMap(7, 30)).toBe('Question 7 of 30. Open the question list.');
  });
});

describe('useQuestionMap', () => {
  it('starts closed, opens the whole list, and closes', () => {
    const hook = renderHook(() => useQuestionMap(0));
    expect(hook.result).toMatchObject({ view: 'closed', isOpen: false });
    hook.result.openAll();
    hook.rerender();
    expect(hook.result).toMatchObject({ view: 'all', isOpen: true, isFlaggedOnly: false });
    hook.result.close();
    hook.rerender();
    expect(hook.result.isOpen).toBe(false);
  });

  it('opens the flagged view only when something is flagged', () => {
    const none = renderHook(() => useQuestionMap(0));
    none.result.openFlagged();
    none.rerender();
    expect(none.result.view).toBe('all');

    const some = renderHook(() => useQuestionMap(3));
    some.result.openFlagged();
    some.rerender();
    expect(some.result).toMatchObject({ view: 'flagged', isFlaggedOnly: true });
  });
});
