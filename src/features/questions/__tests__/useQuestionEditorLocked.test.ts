import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { buildMultipleQuestion } from '@/db/testing/fixtures';

/** A question copied from a template is locked (Ed 18 Dec): the editor shows it, never writes it, and still moves it. */

const schedule = vi.fn();

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/questions', () => ({ getQuestion: vi.fn() }));
vi.mock('@/db/repositories/questionOrder', () => ({ getQuestionPlace: vi.fn() }));
vi.mock('@/state/useDebouncedSave', () => ({ useDebouncedSave: () => ({ status: 'saved', schedule, flush: vi.fn(async () => undefined) }) }));
vi.mock('../actions', () => ({ deleteQuestionAndRefreshLists: vi.fn(async () => undefined), moveQuestion: vi.fn(async () => true), saveQuestion: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { getQuestion } = await import('@/db/repositories/questions');
const { getQuestionPlace } = await import('@/db/repositories/questionOrder');
const { deleteQuestionAndRefreshLists, moveQuestion } = await import('../actions');
const { useQuestionEditor } = await import('../hooks/useQuestionEditor');

const PLACE: QuestionPlace = { number: 2, indexInSection: 1, sectionSize: 3 };
const LOCKED: TopicQuestion = { ...buildMultipleQuestion({ id: 'q1', topicId: 't1', question: 'What is 3/4 + 1/8?' }), templateItemId: 'hs-math-0042' };
const OWN = buildMultipleQuestion({ id: 'q2', topicId: 't1', question: 'My own question' });
/** A locked question with nothing written would be swept like a blank one if the lock were ignored. */
const LOCKED_BLANK = { ...LOCKED, question: '', choices: LOCKED.type === 'multiple' ? LOCKED.choices.map((choice) => ({ ...choice, choiceText: '' })) : [] } as TopicQuestion;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(getQuestion).mockResolvedValue(LOCKED);
  vi.mocked(getQuestionPlace).mockResolvedValue(PLACE);
});

describe('useQuestionEditor with a template question', () => {
  it('says locked, and keeps the question and its place for the read-only view', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    expect(hook.result).toMatchObject({ loadStatus: 'locked', question: LOCKED, place: PLACE });
  });

  it('says ready for the person’s own question, so nothing changes for it', async () => {
    vi.mocked(getQuestion).mockResolvedValue(OWN);
    const hook = renderHook(() => useQuestionEditor('q2'));
    await settle();
    expect(hook.result.loadStatus).toBe('ready');
  });

  it('writes nothing when a change is tried', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.result.change({ kind: 'wording', text: 'Changed' });
    await settle();
    expect(schedule).not.toHaveBeenCalled();
    expect(hook.result.question?.question).toBe('What is 3/4 + 1/8?');
  });

  it('still moves', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    await hook.result.move(1);
    expect(moveQuestion).toHaveBeenCalledWith('q1', 1);
  });

  it('never sweeps it away on leaving, even with nothing written in it', async () => {
    vi.mocked(getQuestion).mockResolvedValue(LOCKED_BLANK);
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.unmount();
    await settle();
    expect(deleteQuestionAndRefreshLists).not.toHaveBeenCalled();
  });
});
