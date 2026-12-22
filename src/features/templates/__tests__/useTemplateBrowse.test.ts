import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { listSubjectsWithTemplates } = await import('../templateCatalog');
const { useTemplateBrowse } = await import('../hooks/useTemplateBrowse');

afterEach(() => cleanupHooks());
const subject = listSubjectsWithTemplates('high_school', null, null)[0];

describe('the browse hook', () => {
  it('says unknown for a key the app does not have', () => {
    const { result } = renderHook(() => useTemplateBrowse('nope-nothing'));
    expect(result).toMatchObject({ status: 'unknown', subjectName: '', level: null, rows: [] });
  });

  it('is ready with the subject name and its level, sets collapsed', () => {
    const { result } = renderHook(() => useTemplateBrowse(subject.subjectKey));
    expect(result).toMatchObject({ status: 'ready', subjectName: subject.subject, level: 'high_school' });
    expect(result.rows.every((row) => row.kind === 'set' && !row.isExpanded)).toBe(true);
  });

  it('opens and closes a set', () => {
    const hook = renderHook(() => useTemplateBrowse(subject.subjectKey));
    const first = hook.result.rows[0];
    if (first.kind !== 'set') throw new Error('first row is a set');
    hook.result.toggleExpanded(first.templateId);
    expect(hook.result.rows.length).toBe(hook.result.rows.filter((row) => row.kind === 'set').length + first.questionCount);
    hook.result.toggleExpanded(first.templateId);
    expect(hook.result.rows.every((row) => row.kind === 'set')).toBe(true);
  });
});

describe('the browse hook with a grade', () => {
  it('lists only the sets that cover the grade of the route, each with its grades', () => {
    const { result } = renderHook(() => useTemplateBrowse('hs-mathematics', '8'));
    expect(result).toMatchObject({ status: 'ready', grade: 8, level: 'high_school' });
    expect(result.rows.length).toBeGreaterThan(0);
    expect(result.rows.every((row) => row.kind === 'set' && row.gradesText !== null && /\b8\b|to/.test(row.gradesText))).toBe(true);
  });

  it('lists every set for a missing or unknown grade', () => {
    const all = renderHook(() => useTemplateBrowse('hs-mathematics')).result;
    for (const param of ['99', 'x', '0']) {
      const hook = renderHook(() => useTemplateBrowse('hs-mathematics', param)).result;
      expect(hook).toMatchObject({ status: 'ready', grade: null });
      expect(hook.rows).toHaveLength(all.rows.length);
    }
  });

  it('says there are no sets for a known subject with none in the grade, and keeps its name and level', () => {
    const { result } = renderHook(() => useTemplateBrowse('hs-mathematics', '12'));
    expect(result).toMatchObject({ status: 'no_grade_sets', grade: 12, subjectName: 'Mathematics', level: 'high_school', rows: [] });
  });
});
