import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { buildMultipleQuestion } from '@/db/testing/fixtures';

/** A question copied from a template is an ordinary question (Ed 20 Dec): the editor shows it, writes it, moves it and deletes it like the person's own. */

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
const IMPORTED: TopicQuestion = buildMultipleQuestion({ id: 'q1', topicId: 't1', question: 'What is 3/4 + 1/8?' });

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(getQuestion).mockResolvedValue(IMPORTED);
  vi.mocked(getQuestionPlace).mockResolvedValue(PLACE);
});

describe('useQuestionEditor with an imported question', () => {
  it('is ready like any question', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    expect(hook.result).toMatchObject({ loadStatus: 'ready', question: IMPORTED, place: PLACE });
  });

  it('writes a change', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.result.change({ kind: 'wording', text: 'Changed' });
    await settle();
    expect(schedule).toHaveBeenCalledTimes(1);
    expect(hook.result.question?.question).toBe('Changed');
  });

  it('moves and deletes', async () => {
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    await hook.result.move(1);
    expect(moveQuestion).toHaveBeenCalledWith('q1', 1);
    await hook.result.deleteThisQuestion();
    expect(deleteQuestionAndRefreshLists).toHaveBeenCalledWith('q1');
  });

  it('keeps one with words on leaving, and sweeps one nobody typed into like any other', async () => {
    const written = renderHook(() => useQuestionEditor('q1'));
    await settle();
    written.unmount();
    await settle();
    expect(deleteQuestionAndRefreshLists).not.toHaveBeenCalled();

    const blank = { ...IMPORTED, question: '', choices: IMPORTED.type === 'multiple' ? IMPORTED.choices.map((choice) => ({ ...choice, choiceText: '' })) : [] } as TopicQuestion;
    vi.mocked(getQuestion).mockResolvedValue(blank);
    const hook = renderHook(() => useQuestionEditor('q1'));
    await settle();
    hook.unmount();
    await settle();
    expect(deleteQuestionAndRefreshLists).toHaveBeenCalledWith('q1');
  });
});
