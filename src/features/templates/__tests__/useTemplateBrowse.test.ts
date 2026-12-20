import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { listSubjectsWithTemplates } = await import('../templateCatalog');
const { useTemplateBrowse } = await import('../hooks/useTemplateBrowse');

afterEach(() => cleanupHooks());
const subject = listSubjectsWithTemplates('high_school', null)[0];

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
