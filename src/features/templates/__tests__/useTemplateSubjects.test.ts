import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const held = vi.hoisted(() => ({ level: 'high_school' as string | null, status: 'ready' as 'loading' | 'ready', board: 'let' as string }));
vi.mock('@/state/AccountProvider', () => ({ useSignedInSession: () => ({ account: { educationLevel: held.level } }) }));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: held.status, preferences: { templateBoard: held.board } }) }));
vi.mock('@/features/preferences/preferenceActions', () => ({ saveTemplateBoard: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { saveTemplateBoard } = await import('@/features/preferences/preferenceActions');
const { useTemplateSubjects } = await import('../hooks/useTemplateSubjects');
const { useCanImportTemplates } = await import('../hooks/useCanImportTemplates');

const save = vi.mocked(saveTemplateBoard);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  held.level = 'high_school';
  held.status = 'ready';
  held.board = 'let';
});

describe('the subjects hook', () => {
  it('lists the level subjects at once for a school level, with no board', () => {
    const { result } = renderHook(() => useTemplateSubjects());
    expect(result.state).toMatchObject({ status: 'ready', level: 'high_school', board: null });
    expect(result.state.status === 'ready' && result.state.subjects).toHaveLength(12);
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
