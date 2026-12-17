import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (T-A8): the three Results retakes (all, missed, flagged) ask before they charge, each with its own item
 * count, through the real results hook and the real confirmation hook. Only the charge flow's `begin` is a
 * stand-in, so a charge that starts without a Yes shows up as a call.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/attempts', () => ({ findBestOtherFinishedAttempt: vi.fn(async () => null), findPreviousFinishedAttempt: vi.fn(async () => null) }));
vi.mock('@/db/repositories/exams', () => ({
  countExamAttempts: vi.fn(async () => 1),
  getAttemptWithExam: vi.fn(async () => ({
    attempt: { id: 'a1', examId: 'e', attemptNumber: 1, status: 'finished', elapsedSeconds: 60 },
    exam: { id: 'e', name: 'Cells' },
  })),
}));

// Ten true/false questions: q1 to q3 answered wrong, q4 flagged (answered right), the rest right.
const QUESTIONS = Array.from({ length: 10 }, (_, i) => ({ id: `q${i + 1}`, attemptId: 'a1', position: i + 1, type: 'truefalse', question: `Q${i + 1}`, point: 1, answer: 'true', choices: null }));
const ANSWERS = QUESTIONS.map((question, i) => ({
  id: `ans-${question.id}`,
  attemptQuestionId: question.id,
  givenAnswer: i < 3 ? 'false' : 'true',
  isCorrect: i >= 3,
  isFlagged: i === 3,
}));
vi.mock('../attemptActions', () => ({ markEssay: vi.fn(), readAttemptContent: vi.fn(async () => ({ questions: QUESTIONS, answers: ANSWERS })) }));
vi.mock('../actions', () => ({ savePendingRetake: vi.fn(async () => null) }));

const held = vi.hoisted(() => ({ begin: vi.fn(async (_save: () => Promise<unknown>) => undefined) }));
vi.mock('../hooks/useChargeFlow', () => ({ useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: held.begin, dismiss: vi.fn(), retry: vi.fn() }) }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { savePendingRetake } = await import('../actions');
const { useResults } = await import('../hooks/useResults');

async function openResults() {
  const hook = renderHook(() => useResults('a1'));
  await settle();
  expect(hook.result.state.status).toBe('ready');
  return hook;
}

beforeEach(() => {
  held.begin.mockClear();
  vi.mocked(savePendingRetake).mockClear();
});
afterEach(() => cleanupHooks());

describe('Results retakes ask before they charge', () => {
  it.each([
    ['shuffled', 10],
    ['missed', 3],
    ['flagged', 1],
  ] as const)('the %s retake asks about %d items and begins nothing until Yes', async (mode, itemCount) => {
    const hook = await openResults();
    expect(hook.result.retakeOptions?.[mode]?.itemCount).toBe(itemCount);
    hook.result.retake(mode);
    expect(hook.result.confirmation.request).toEqual({ kind: 'retake', itemCount });
    expect(held.begin).not.toHaveBeenCalled();
    // Nothing is marked busy while only asking.
    expect(hook.result.busyMode).toBeNull();

    hook.result.confirmation.confirm();
    expect(held.begin).toHaveBeenCalledTimes(1);
    expect(hook.result.busyMode).toBe(mode);
    await held.begin.mock.calls[0][0]();
    expect(savePendingRetake).toHaveBeenCalledWith({ sourceAttemptId: 'a1', mode });
  });

  it('No on any retake spends nothing and leaves no button busy', async () => {
    const hook = await openResults();
    for (const mode of ['shuffled', 'missed', 'flagged'] as const) {
      hook.result.retake(mode);
      hook.result.confirmation.cancel();
    }
    expect(held.begin).not.toHaveBeenCalled();
    expect(savePendingRetake).not.toHaveBeenCalled();
    expect(hook.result.busyMode).toBeNull();
  });

  it('a double tap on Yes charges once', async () => {
    const hook = await openResults();
    hook.result.retake('missed');
    const { confirm } = hook.result.confirmation;
    confirm();
    confirm();
    expect(held.begin).toHaveBeenCalledTimes(1);
  });

  it('switching to another retake before answering asks about the last one tapped only', async () => {
    const hook = await openResults();
    hook.result.retake('shuffled');
    hook.result.retake('missed');
    expect(hook.result.confirmation.request).toEqual({ kind: 'retake', itemCount: 3 });
    hook.result.confirmation.confirm();
    await held.begin.mock.calls[0][0]();
    expect(held.begin).toHaveBeenCalledTimes(1);
    expect(savePendingRetake).toHaveBeenCalledWith({ sourceAttemptId: 'a1', mode: 'missed' });
  });
});
