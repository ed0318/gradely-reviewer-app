import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { buildMultipleQuestion } from '@/db/testing/fixtures';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7). The question editor reads the
 * question once and then owns its copy: typing, a change elsewhere and a move never read the question
 * again, so nothing typed is overwritten. Under `['questions','detail',{questionId}]` that must still hold
 * when the B1 saves mark other question keys stale. Also pins the blank-question sweep on leaving.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/questions', () => ({ getQuestion: vi.fn() }));
vi.mock('@/db/repositories/questionOrder', () => ({ getQuestionPlace: vi.fn() }));
vi.mock('@/state/useDebouncedSave', () => ({ useDebouncedSave: () => ({ status: 'saved', schedule: vi.fn(), flush: vi.fn(async () => undefined) }) }));
vi.mock('../actions', () => ({ deleteQuestionAndRefreshLists: vi.fn(async () => undefined), moveQuestion: vi.fn(async () => true), saveQuestion: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getQuestion } = await import('@/db/repositories/questions');
const { getQuestionPlace } = await import('@/db/repositories/questionOrder');
const { deleteQuestionAndRefreshLists } = await import('../actions');
const { announceTopicsChanged } = await import('@/features/topics/topicsChangeSignal');
const { useQuestionEditor } = await import('../hooks/useQuestionEditor');

const PLACE: QuestionPlace = { number: 4, indexInSection: 1, sectionSize: 3 };
const WRITTEN = buildMultipleQuestion({ id: 'q1', topicId: 't1', question: 'Ano ang kabisera ng Pilipinas?' });
const BLANK: TopicQuestion = { ...WRITTEN, question: '', choices: WRITTEN.type === 'multiple' ? WRITTEN.choices.map((choice) => ({ ...choice, choiceText: '' })) : [] } as TopicQuestion;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(getQuestion).mockResolvedValue(WRITTEN);
  vi.mocked(getQuestionPlace).mockResolvedValue(PLACE);
});

describe('useQuestionEditor (baseline before the query layer)', () => {
  it('reads the question and its place once on open', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    expect(hook.result.loadStatus).toBe('loading');
    await settle();
    expect(getQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ loadStatus: 'ready', question: WRITTEN, place: PLACE });
  });

  it('says missing for a question deleted elsewhere', async () => {
    vi.mocked(getQuestion).mockResolvedValue(null);
    const hook = renderHook(() => useQuestionEditor('gone'));
    await settle();
    expect(hook.result.loadStatus).toBe('missing');
  });

  it('typing and a change elsewhere never read the question again, so what was typed stays', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.result.change({ kind: 'wording', text: 'Ano ang kabisera? 🇵🇭' });
    announceTopicsChanged();
    await settle();
    expect(getQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result.question?.question).toBe('Ano ang kabisera? 🇵🇭');
  });

  it('a move reads only the new place, not the question', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    vi.mocked(getQuestionPlace).mockResolvedValue({ ...PLACE, number: 5, indexInSection: 2 });
    await hook.result.move(1);
    await settle();
    expect(getQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result.place).toMatchObject({ number: 5 });
  });

  it('leaving a question nobody typed into sweeps it away (which tells the lists to re-read)', async () => {
    vi.mocked(getQuestion).mockResolvedValue(BLANK);
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.unmount();
    await settle();
    expect(deleteQuestionAndRefreshLists).toHaveBeenCalledWith('q1');
  });

  it('leaving a written question keeps it', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.unmount();
    await settle();
    expect(deleteQuestionAndRefreshLists).not.toHaveBeenCalled();
  });

  it('sets nothing when the editor closes while the question is being read', async () => {
    const pending = deferred<TopicQuestion | null>();
    vi.mocked(getQuestion).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useQuestionEditor('q1'));
    hook.unmount();
    pending.resolve(WRITTEN);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
