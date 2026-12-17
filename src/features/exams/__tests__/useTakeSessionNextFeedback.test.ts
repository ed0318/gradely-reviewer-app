import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (T-A8): the take screen's session. Vibrate on Next fires on each Next question only (not Previous, not
 * Finish, not a question-map jump), always on, and Submit opens Results with `justFinished=1`
 * (the checking moment and the pass celebration) only after the attempt is saved.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), BackHandler: { addEventListener: vi.fn(() => ({ remove: vi.fn() })) } }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const held = vi.hoisted(() => ({ flush: async () => undefined }));
vi.mock('../nextFeedback', () => ({ playNextFeedback: vi.fn() }));
vi.mock('@/features/preferences/hooks/usePreferences', () => ({ usePreferences: () => ({ status: 'ready', preferences: { exam: { isNextVibrationOn: true } } }) }));
vi.mock('@/state/useDebouncedSave', () => ({ useDebouncedSave: () => ({ flush: held.flush, schedule: vi.fn(), status: 'saved' }) }));
vi.mock('../attemptActions', () => ({
  saveFlag: vi.fn(async () => undefined),
  saveGivenAnswer: vi.fn(async () => undefined),
  saveProgress: vi.fn(async () => undefined),
  submitAttempt: vi.fn(async () => undefined),
}));
vi.mock('@/features/study/studyFiles', () => ({ recordStudyActivity: vi.fn(async () => undefined) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { playNextFeedback } = await import('../nextFeedback');
const { submitAttempt } = await import('../attemptActions');
const { useTakeSession } = await import('../hooks/useTakeSession');

const QUESTIONS = ['q1', 'q2', 'q3'].map((id, i) => ({ id, attemptId: 'a1', position: i + 1, type: 'truefalse', question: id, point: 1, answer: 'true', choices: null }));
const READY = {
  status: 'ready',
  attempt: { id: 'a1', currentPosition: 0, elapsedSeconds: 0 },
  questions: QUESTIONS,
  given: {},
} as unknown as Parameters<typeof useTakeSession>[0];

const openTake = () => renderHook(() => useTakeSession(READY));

beforeEach(() => {
  vi.mocked(playNextFeedback).mockClear();
  vi.mocked(submitAttempt).mockClear();
  router.replace.mockClear();
});
afterEach(() => cleanupHooks());

describe('vibrate on Next', () => {
  it('pulses once on each Next question', () => {
    const take = openTake();
    take.result.next();
    take.result.next();
    expect(take.result.index).toBe(2);
    expect(playNextFeedback).toHaveBeenCalledTimes(2);
  });

  it('does not pulse on Previous', () => {
    const take = openTake();
    take.result.goTo(2);
    take.result.previous();
    expect(take.result.index).toBe(1);
    expect(playNextFeedback).not.toHaveBeenCalled();
  });

  it('does not pulse on a question-map jump', () => {
    const take = openTake();
    take.result.goTo(1);
    take.result.goTo(2);
    expect(playNextFeedback).not.toHaveBeenCalled();
  });

  it('does not pulse on the last question, where Next opens Finish', () => {
    const take = openTake();
    take.result.goTo(2);
    take.result.next();
    expect(take.result.isFinishOpen).toBe(true);
    expect(playNextFeedback).not.toHaveBeenCalled();
  });
});

describe('Submit opens Results straight from the exam', () => {
  it('saves the attempt first, then replaces the take screen with Results and justFinished=1', async () => {
    const take = openTake();
    await take.result.finish();
    await settle();
    expect(submitAttempt).toHaveBeenCalledTimes(1);
    expect(vi.mocked(submitAttempt).mock.invocationCallOrder[0]).toBeLessThan(router.replace.mock.invocationCallOrder[0]);
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/exam/[id]/results', params: { id: 'a1', justFinished: '1' } });
  });

  it('stays on the exam, and opens no Results, when the save fails', async () => {
    vi.mocked(submitAttempt).mockRejectedValueOnce(new Error('disk full'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const take = openTake();
    await take.result.finish();
    expect(router.replace).not.toHaveBeenCalled();
    expect(take.result.isFinishing).toBe(false);
    warn.mockRestore();
  });
});
