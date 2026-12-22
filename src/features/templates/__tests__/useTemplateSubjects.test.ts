import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const held = vi.hoisted(() => ({ level: 'high_school' as string | null, status: 'ready' as 'loading' | 'ready', board: 'let' as string, grades: { elementary: null, high_school: null } as Record<string, number | null> }));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { educationLevel: held.level } }) }));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: held.status, preferences: { templateBoard: held.board, templateGrades: held.grades } }) }));
vi.mock('@/features/preferences/preferenceActions', () => ({ saveTemplateBoard: vi.fn(), saveTemplateGrade: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { GRADE_SUBJECTS } = await import('../gradeSubjects');
const { saveTemplateBoard, saveTemplateGrade } = await import('@/features/preferences/preferenceActions');
const { AccessibilityInfo } = await import('@/testing/reactNativeStub');
const { useTemplateSubjects } = await import('../hooks/useTemplateSubjects');
const { useCanImportTemplates } = await import('../hooks/useCanImportTemplates');

const save = vi.mocked(saveTemplateBoard);
const saveGrade = vi.mocked(saveTemplateGrade);
const readySubjects = (state: { status: string; subjects?: Array<{ subject: string }> }) => (state.status === 'ready' ? (state.subjects ?? []) : []);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  held.level = 'high_school';
  held.status = 'ready';
  held.board = 'let';
  held.grades = { elementary: null, high_school: null };
});

describe('the subjects hook', () => {
  it('lists the level subjects at once for a school level, with no board', () => {
    const { result } = renderHook(() => useTemplateSubjects());
    expect(result.state).toMatchObject({ status: 'ready', level: 'high_school', board: null });
    expect(result.state.status === 'ready' && result.state.subjects).toHaveLength(22);
  });

  it('answers no level and Other without a list', () => {
    held.level = null;
    expect(renderHook(() => useTemplateSubjects()).result.state.status).toBe('no_level');
    held.level = 'other';
    expect(renderHook(() => useTemplateSubjects()).result.state.status).toBe('other');
  });

  it('waits for the preferences before drawing a Board exam list, then uses the saved board (LET by default)', () => {
    held.level = 'board_exam';
    held.status = 'loading';
    expect(renderHook(() => useTemplateSubjects()).result.state.status).toBe('loading');
    held.status = 'ready';
    const ready = renderHook(() => useTemplateSubjects()).result;
    expect(ready.board).toBe('let');
    expect(ready.state.status === 'ready' && ready.state.subjects).toHaveLength(2);
    held.board = 'cpale';
    const saved = renderHook(() => useTemplateSubjects()).result;
    expect(saved.state.status === 'ready' && saved.state.subjects).toHaveLength(6);
  });

  it('switches the board at once and saves it in the background', async () => {
    held.level = 'board_exam';
    save.mockResolvedValue(undefined);
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.chooseBoard('nle');
    expect(hook.result.board).toBe('nle');
    expect(hook.result.state.status === 'ready' && hook.result.state.subjects).toHaveLength(5);
    expect(save).toHaveBeenCalledWith('nle');
  });

  it('logs a failed save and keeps the pick for this visit', async () => {
    held.level = 'board_exam';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    save.mockRejectedValue(new Error('disk full'));
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.chooseBoard('cse');
    await settle();
    expect(hook.result.board).toBe('cse');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('the grade of the subjects hook', () => {
  it('shows all grades with the grades that have sets to pick from, until one is picked', () => {
    const { result } = renderHook(() => useTemplateSubjects());
    expect(result.state).toMatchObject({ status: 'ready', level: 'high_school', grade: null });
    expect(result.state.status === 'ready' && result.state.grades).toEqual(expect.arrayContaining([7, 8, 9, 10, 11, 12]));
  });

  it('waits for the preferences before drawing a school list, so All never flashes before the saved grade', () => {
    held.status = 'loading';
    expect(renderHook(() => useTemplateSubjects()).result.state.status).toBe('loading');
  });

  it('uses the grade saved for this level, and lists only that grade\'s subjects', () => {
    held.grades = { elementary: null, high_school: 12 };
    const { result } = renderHook(() => useTemplateSubjects());
    expect(result.state).toMatchObject({ grade: 12 });
    expect(readySubjects(result.state).map((entry) => entry.subject)).toEqual([...GRADE_SUBJECTS[12], 'General Mathematics', 'Earth and Life Science', 'Oral Communication', 'Personal Development']);
  });

  it('never shows the other level\'s grade after a level change, and shows no picker or grade for College and Board exam', () => {
    held.level = 'elementary';
    held.grades = { elementary: null, high_school: 9 };
    expect(renderHook(() => useTemplateSubjects()).result.state).toMatchObject({ level: 'elementary', grade: null });
    for (const level of ['college', 'board_exam']) {
      held.level = level;
      held.grades = { elementary: 5, high_school: 9 };
      expect(renderHook(() => useTemplateSubjects()).result.state).toMatchObject({ grades: [], grade: null });
    }
  });

  it('reads a saved grade that has no sets as all grades', () => {
    held.grades = { elementary: null, high_school: 3 };
    expect(renderHook(() => useTemplateSubjects()).result.state).toMatchObject({ grade: null });
  });

  it('switches the grade at once, announces it and saves it for this level in the background', () => {
    saveGrade.mockResolvedValue(undefined);
    const hook = renderHook(() => useTemplateSubjects());
    const allCount = readySubjects(hook.result.state).length;
    hook.result.chooseGrade(12);
    expect(hook.result.state).toMatchObject({ grade: 12 });
    expect(readySubjects(hook.result.state).length).toBeLessThan(allCount);
    expect(saveGrade).toHaveBeenCalledWith('high_school', 12);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Showing Grade 12');
    hook.result.chooseGrade(null);
    expect(hook.result.state).toMatchObject({ grade: null });
    expect(saveGrade).toHaveBeenLastCalledWith('high_school', null);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Showing all grades');
  });

  it('keeps the last of two quick picks, and logs a failed save but keeps the pick for this visit', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    saveGrade.mockRejectedValue(new Error('disk full'));
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.chooseGrade(8);
    hook.result.chooseGrade(10);
    await settle();
    expect(hook.result.state).toMatchObject({ grade: 10 });
    expect(saveGrade.mock.calls.map(([, grade]) => grade)).toEqual([8, 10]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps a failed pick when the render for the earlier save that worked has not come yet', async () => {
    // The harness draws at once; here the saved grade changes (as the query does) without a draw, so the failure answers before the screen has seen it.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const first = deferred<void>();
    const second = deferred<void>();
    saveGrade.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.chooseGrade(8);
    hook.result.chooseGrade(9);
    held.grades = { ...held.grades, high_school: 8 };
    first.resolve();
    await settle();
    second.reject(new Error('disk full'));
    await settle();
    expect(hook.result.state).toMatchObject({ grade: 9 });
    expect(warn).toHaveBeenCalledWith('[reviewer] template grade not saved', expect.any(Error));
    warn.mockRestore();
  });

  it('sets no state and logs nothing wrong when the screen closes while a pick is being saved', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const written = deferred<void>();
    const refused = deferred<void>();
    saveGrade.mockReturnValueOnce(written.promise).mockReturnValueOnce(refused.promise);
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.chooseGrade(8);
    hook.unmount();
    written.resolve();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    const failing = renderHook(() => useTemplateSubjects());
    failing.result.chooseGrade(9);
    failing.unmount();
    refused.reject(new Error('disk full'));
    await settle();
    expect(failing.setsAfterUnmount).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('does nothing for a pick on a level without grades', () => {
    held.level = 'college';
    const hook = renderHook(() => useTemplateSubjects());
    hook.result.chooseGrade(5);
    expect(saveGrade).not.toHaveBeenCalled();
  });
});

describe('useCanImportTemplates', () => {
  it('is false only for level Other', () => {
    held.level = 'other';
    expect(renderHook(() => useCanImportTemplates()).result).toBe(false);
    for (const level of ['elementary', 'high_school', 'college', 'board_exam', null]) {
      held.level = level;
      expect(renderHook(() => useCanImportTemplates()).result, String(level)).toBe(true);
    }
  });
});
