import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import { buildTopicRows } from './questionFixtures';
import { createFakeQuestionStore, fakeStoreHolder } from './fakeQuestionStore';

/**
 * The topic screen's hook with a type filter on: the list it builds (one section, whole-topic
 * numbers), the end of the list loading nothing under a type, a change of type going back to
 * the top, Add question resetting the filter (D7), delete and Undo through the screen (AC6),
 * and Make an exam, flashcards and Export using the whole topic (D9).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@shopify/flash-list', () => ({}));
vi.mock('@/db/client', () => ({ openDatabase: () => Promise.resolve({}) }));
vi.mock('@/db/repositories/questionList', async () => {
  const { fakeStoreHolder: holder } = await import('./fakeQuestionStore');
  return {
    listQuestionsPage: (...args: Parameters<typeof holder.current.listQuestionsPage>) => holder.current.listQuestionsPage(...args),
  };
});
vi.mock('@/db/repositories/questionCountReads', async () => {
  const { fakeStoreHolder: holder } = await import('./fakeQuestionStore');
  return {
    countQuestionsByTypeWithTotal: (...args: Parameters<typeof holder.current.countQuestionsByTypeWithTotal>) => holder.current.countQuestionsByTypeWithTotal(...args),
  };
});
// No timer: the search is the settled one at once.
vi.mock('@/state/useDebouncedValue', () => ({ useDebouncedValue: <T>(value: T) => value }));
vi.mock('../hooks/useTopicSummary', () => ({
  useTopicSummary: () => ({ state: { status: 'ready', topic: { id: 'topic-1', title: 'Photosynthesis' }, examCount: 0 }, retry: vi.fn(), applyHeader: vi.fn() }),
}));
const exportTopic = vi.hoisted(() => vi.fn());
vi.mock('@/features/questionImport/hooks/useTopicExport', () => ({ useTopicExport: () => ({ isExporting: false, exportTopic }) }));
vi.mock('@/features/questions/hooks/useSingleOpenSwipe', () => ({ useSingleOpenSwipe: () => () => undefined }));
const questionActions = vi.hoisted(() => ({ addBlankQuestion: vi.fn(), removeQuestion: vi.fn(), undoRemoveQuestion: vi.fn() }));
vi.mock('@/features/questions/actions', () => questionActions);
let canImportTemplates = true;
vi.mock('@/features/templates/hooks/useCanImportTemplates', () => ({ useCanImportTemplates: () => canImportTemplates }));
vi.mock('../actions', () => ({ removeTopic: vi.fn(), renameTopic: vi.fn() }));

const { AccessibilityInfo } = await import('react-native');
const { router } = await import('@/testing/expoRouterStub');
const { renderHook, cleanupHooks, settle } = await import('@/testing/hookHarness');
const { useTopicScreen } = await import('../hooks/useTopicScreen');

const BIG_TOPIC = { multiple: 60, truefalse: 30, identification: 40, essay: 20 };

async function drawScreen() {
  const scrollToOffset = vi.fn();
  const listRef = { current: { scrollToOffset } } as never;
  const hook = renderHook(() => useTopicScreen('topic-1', listRef));
  await settle(100);
  return { hook, scrollToOffset };
}

type Screen = Awaited<ReturnType<typeof drawScreen>>['hook'];
const headers = (hook: Screen) => hook.result.entries.filter((entry) => entry.kind === 'header');
const rowEntries = (hook: Screen) => hook.result.entries.flatMap((entry) => (entry.kind === 'row' ? [entry] : []));

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows(BIG_TOPIC));
  questionActions.addBlankQuestion.mockResolvedValue({ id: 'new-question' });
  // Each delete test says which question the repository removed; otherwise nothing was.
  questionActions.removeQuestion.mockResolvedValue(null as TopicQuestion | null);
  questionActions.undoRemoveQuestion.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('the list under a type (AC3)', () => {
  it('Essay: one section header with the whole section count, then its 20 rows with whole-topic numbers', async () => {
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    await settle(200);
    expect(headers(hook)).toEqual([{ kind: 'header', key: 'header:essay', type: 'essay', count: 20 }]);
    expect(rowEntries(hook).map((entry) => entry.number)).toEqual(Array.from({ length: 20 }, (_, index) => 131 + index));
  });

  it('a change of type goes back to the top of the list, unanimated, and is said aloud', async () => {
    const { hook, scrollToOffset } = await drawScreen();
    hook.result.changeFilter('truefalse');
    expect(scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Showing true or false questions, 30');
  });

  it('Show all types (the empty block) is a change back to All, with the count of the whole topic', async () => {
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    await settle(200);
    hook.result.changeFilter('all');
    expect(hook.result.typeFilter.filter).toBe('all');
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Showing all questions, 150');
  });
});

describe('the end of the list', () => {
  it('under All, reaching the end reads the next page', async () => {
    const { hook } = await drawScreen();
    hook.result.loadMoreRows();
    await settle(100);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
  });

  it('with 10 to a page, each time the end is reached the next 10 are read, and a call made while one is out joins it', async () => {
    const { hook } = await drawScreen();
    expect(hook.result.questions.rows).toHaveLength(10);
    const open = fakeStoreHolder.current.holdPages();
    hook.result.loadMoreRows();
    hook.result.loadMoreRows();
    open();
    await settle(100);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10]);
    expect(hook.result.questions.rows).toHaveLength(20);
    // A list that still does not fill the screen asks again for the next page, and gets it.
    hook.result.loadMoreRows();
    await settle(100);
    expect(fakeStoreHolder.current.pageOffsets).toEqual([10, 20]);
    expect(hook.result.questions.rows).toHaveLength(30);
    expect(hook.result.questions.hasMore).toBe(true);
  });

  it('under a type the fill owns the paging: reaching the end reads nothing, even after a failed page', async () => {
    const { hook } = await drawScreen();
    fakeStoreHolder.current.failNextPages(1);
    hook.result.changeFilter('essay');
    await settle(200);
    expect(hook.result.typeFilter.hasFillFailed).toBe(true);
    const readsBefore = fakeStoreHolder.current.pageOffsets.length;
    hook.result.loadMoreRows();
    await settle(100);
    expect(fakeStoreHolder.current.pageOffsets).toHaveLength(readsBefore);
    expect(hook.result.typeFilter.hasFillFailed).toBe(true);
  });
});

describe('Add question with a type on (D7)', () => {
  it.each([
    ['essay', 'all'],
    ['truefalse', 'all'],
    ['identification', 'all'],
    ['multiple', 'multiple'],
    ['all', 'all'],
  ] as const)('with %s chosen, the filter after Add question is %s, and the editor opens', async (chosen, after) => {
    const { hook } = await drawScreen();
    hook.result.changeFilter(chosen);
    await settle(200);
    await hook.result.addQuestion();
    expect(hook.result.typeFilter.filter).toBe(after);
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/question/[id]', params: { id: 'new-question' } });
  });

  it('a question that could not be added leaves the filter as it was', async () => {
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    questionActions.addBlankQuestion.mockRejectedValueOnce(new Error('disk full'));
    await hook.result.addQuestion();
    expect(hook.result.typeFilter.filter).toBe('essay');
    expect(router.push).not.toHaveBeenCalledWith(expect.objectContaining({ pathname: '/question/[id]' }));
  });
});

describe('delete and Undo through the screen with a type on (AC6)', () => {
  it('the row leaves in place, the header count drops, the Undo toast names its number; Undo puts it back', async () => {
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    await settle(200);
    const target = rowEntries(hook)[2];
    questionActions.removeQuestion.mockResolvedValueOnce(target.question);
    hook.result.deleteQuestion(target.question, target.number);
    await settle(50);
    expect(rowEntries(hook).map((entry) => entry.key)).not.toContain(target.key);
    expect(headers(hook)[0]).toMatchObject({ type: 'essay', count: 19 });
    expect(hook.result.deletion.deleted).toMatchObject({ number: 133 });
    expect(hook.result.typeFilter.countText).toBe('19 of 149 questions · essay');

    await hook.result.deletion.undoDelete();
    await settle(50);
    expect(rowEntries(hook)[2]).toMatchObject({ key: target.key, number: 133 });
    expect(headers(hook)[0]).toMatchObject({ count: 20 });
    expect(hook.result.deletion.deleted).toBeNull();
  });

  it('deleting the only question of the chosen type leaves an empty list that is not filling (the "No essay questions" state)', async () => {
    fakeStoreHolder.current = createFakeQuestionStore(buildTopicRows({ multiple: 2, essay: 1 }));
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    await settle(50);
    const [only] = rowEntries(hook);
    questionActions.removeQuestion.mockResolvedValueOnce(only.question);
    hook.result.deleteQuestion(only.question, only.number);
    await settle(50);
    expect(hook.result.entries).toEqual([]);
    expect(hook.result.typeFilter).toMatchObject({ filter: 'essay', isFilling: false, hasFillFailed: false });
    expect(hook.result.questions.totalCount).toBe(2);
  });
});

describe('the Undo window when the list moves on (W1)', () => {
  const deleteNumber15 = async (hook: Screen) => {
    // Two scroll pages are in: 1 to 20 show, then question 15 is deleted.
    hook.result.loadMoreRows();
    await settle(100);
    const target = rowEntries(hook)[14];
    questionActions.removeQuestion.mockResolvedValueOnce(target.question);
    hook.result.deleteQuestion(target.question, target.number);
    await settle(50);
    expect(hook.result.deletion.deleted).toMatchObject({ number: 15 });
  };

  it('a new search closes the Undo, so the restored row cannot land in a list it does not belong to', async () => {
    const { hook } = await drawScreen();
    await deleteNumber15(hook);
    hook.result.setSearch('essay');
    await settle(100);
    expect(hook.result.deletion.deleted).toBeNull();
  });

  it('a new type filter closes the Undo too', async () => {
    const { hook } = await drawScreen();
    await deleteNumber15(hook);
    hook.result.changeFilter('essay');
    await settle(100);
    expect(hook.result.deletion.deleted).toBeNull();
  });

  it('with nothing changed the Undo is still there and puts question 15 back in its place', async () => {
    const { hook } = await drawScreen();
    await deleteNumber15(hook);
    await hook.result.deletion.undoDelete();
    await settle(50);
    expect(rowEntries(hook)[14]).toMatchObject({ number: 15 });
    expect(rowEntries(hook)).toHaveLength(20);
  });
});

describe('the whole topic, whatever the filter (D9)', () => {
  it('Make an exam, Study with flashcards and Export carry only the topic, never the type', async () => {
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    await settle(200);
    hook.result.makeExam();
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/exam/new', params: { topicId: 'topic-1' } });
    hook.result.studyWithFlashcards();
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/topic/[id]/flashcards', params: { id: 'topic-1' } });
    expect(hook.result.exportTopic).toBe(exportTopic);
  });

  it('See progress for this topic goes to the Progress tab (navigate, not push) with only the topic id (R-4)', async () => {
    const { hook } = await drawScreen();
    hook.result.changeFilter('essay');
    await settle(200);
    hook.result.seeProgress();
    expect(router.navigate).toHaveBeenLastCalledWith({ pathname: '/(tabs)/progress', params: { topicId: 'topic-1' } });
    expect(router.push).not.toHaveBeenCalledWith(expect.objectContaining({ pathname: '/(tabs)/progress' }));
  });

  it('Import from the menu or the empty topic opens the import screen for this topic', async () => {
    const { hook } = await drawScreen();
    hook.result.importQuestions();
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/topic/[id]/import', params: { id: 'topic-1' } });
  });

  it('Import from templates opens the subjects screen for this topic, and is not offered at level Other', async () => {
    const { hook } = await drawScreen();
    hook.result.importFromTemplates?.();
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/topic/[id]/templates', params: { id: 'topic-1' } });
    canImportTemplates = false;
    try {
      const other = await drawScreen();
      expect(other.hook.result.importFromTemplates).toBeUndefined();
    } finally {
      canImportTemplates = true;
    }
  });
});
