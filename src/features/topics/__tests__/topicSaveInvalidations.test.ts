import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMultipleQuestion } from '@/db/testing/fixtures';
import type { TopicListItem } from '@/db/records';
import type { topicAddedToFeed } from '../cache';

/**
 * B2 for topics and questions (docs/specs/reviewer-query-layer.md, the B1 save table): every save puts its result into
 * the queries it can, marks the others stale with the prefixes the table lists, and announces nothing except the
 * three that cannot tell what changed (a delete from the editor, a blank question swept away, an import).
 */

vi.mock('@/lib/query/queryInvalidation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/query/queryInvalidation')>()),
  invalidateQueries: vi.fn(),
  invalidateQueriesExcept: vi.fn(),
  updateQueryData: vi.fn(),
}));
vi.mock('@/db/client', () => ({ queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work({}) }));
vi.mock('@/db/repositories/topics', () => ({ deleteTopic: vi.fn(async () => true), insertTopic: vi.fn(), updateTopicHeader: vi.fn(async () => true) }));
vi.mock('@/db/repositories/questions', () => ({
  deleteQuestion: vi.fn(),
  insertQuestionInSectionIfRoom: vi.fn(async (_database: unknown, question: unknown) => question),
  restoreQuestion: vi.fn(async () => true),
  saveEditedQuestion: vi.fn(async (_database: unknown, question: unknown) => question),
}));
vi.mock('@/db/repositories/questionOrder', () => ({ moveQuestionWithinSection: vi.fn(async () => true) }));
vi.mock('@/features/study/studyFiles', () => ({ deleteFlashcardFile: vi.fn() }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));

const { invalidateQueries, invalidateQueriesExcept, updateQueryData } = await import('@/lib/query/queryInvalidation');
const { deleteQuestion } = await import('@/db/repositories/questions');
const { moveQuestionWithinSection } = await import('@/db/repositories/questionOrder');
const { announceTopicsChanged, TOPICS_SIGNAL_ROOTS } = await import('../topicsChangeSignal');
const topicActions = await import('../actions');
const questionActions = await import('@/features/questions/actions');

const stale = vi.mocked(invalidateQueries);
const staleExcept = vi.mocked(invalidateQueriesExcept);
const updated = vi.mocked(updateQueryData);
const HEADER = { title: 'Sining ng Pilipinas ñ', subject: 'Filipino', directions: '' };
const QUESTION = buildMultipleQuestion({ id: 'q1', topicId: 't1' });
const keysUpdated = () => updated.mock.calls.map(([prefix]) => prefix);

beforeEach(() => vi.clearAllMocks());

describe('the topics change signal', () => {
  it('marks the topic, question and tour roots stale, and leaves the open question editor alone', () => {
    announceTopicsChanged();
    expect(staleExcept).toHaveBeenCalledWith([['questions', 'detail']], TOPICS_SIGNAL_ROOTS);
    expect(TOPICS_SIGNAL_ROOTS).toEqual(['topics', 'questions', ['local', 'summary']]);
  });
});

describe('topic saves', () => {
  it('making a topic puts it at the top of every held list and marks the rest stale; it announces nothing', async () => {
    expect(await topicActions.createTopic(HEADER, 1_000)).toBe('new-id');
    expect(keysUpdated()).toEqual([['topics', 'list']]);
    expect(staleExcept).toHaveBeenCalledTimes(1);
    expect(staleExcept).toHaveBeenCalledWith([['topics', 'list'], ['questions', 'detail']], TOPICS_SIGNAL_ROOTS);
    // The updater it passed is the pure one: a new topic first, with no questions.
    const feed = { rows: [{ id: 'a' } as TopicListItem], hasMore: true };
    const next = (updated.mock.calls[0][1] as ReturnType<typeof topicAddedToFeed>)(feed, ['topics', 'list', { pageSize: 10 }]);
    expect(next).toMatchObject({ hasMore: true, rows: [{ id: 'new-id', title: 'Sining ng Pilipinas ñ', questionCount: 0, updatedAt: 1_000 }, { id: 'a' }] });
  });

  it('renaming puts the name into the lists and the header, and marks the screens that may draw it', async () => {
    expect(await topicActions.renameTopic('t1', HEADER, 2_000)).toBe(true);
    expect(keysUpdated()).toEqual([['topics', 'list'], ['topics', 'summary', { topicId: 't1' }]]);
    expect(stale).toHaveBeenCalledWith(['topics', 'examChoice'], ['questions', 'flashcards', { topicId: 't1' }], ['exams', 'list'], ['exams', 'detail'], ['progress', 'weakSpots']);
    expect(staleExcept).not.toHaveBeenCalled();
  });

  it('renaming a topic that is gone changes nothing', async () => {
    const { updateTopicHeader } = await import('@/db/repositories/topics');
    vi.mocked(updateTopicHeader).mockResolvedValueOnce(false);
    expect(await topicActions.renameTopic('gone', HEADER, 2_000)).toBe(false);
    expect(updated).not.toHaveBeenCalled();
    expect(stale).not.toHaveBeenCalled();
  });

  it('deleting takes the topic out of every list held and marks its screens, the exams, progress and the tour stale, whether or not it was still there', async () => {
    await topicActions.removeTopic('t1');
    const { deleteTopic } = await import('@/db/repositories/topics');
    vi.mocked(deleteTopic).mockResolvedValueOnce(false);
    await topicActions.removeTopic('gone');
    expect(keysUpdated()).toEqual([['topics', 'list'], ['topics', 'list']]);
    expect(staleExcept).toHaveBeenCalledTimes(2);
    expect(staleExcept).toHaveBeenLastCalledWith(
      [['topics', 'list'], ['questions', 'detail'], ['exams', 'attempt'], ['exams', 'results']],
      ['topics', 'questions', ['local', 'summary'], 'exams', 'progress'],
    );
  });
});

describe('question saves', () => {
  const tour = ['local', 'summary'];

  it('adding puts the row in its list and marks the counts, header, picker, deck and tour stale', async () => {
    await questionActions.addBlankQuestion('t1', 1_000);
    expect(keysUpdated()).toEqual([['questions', 'list']]);
    expect(stale).toHaveBeenCalledWith(['topics', 'list'], ['topics', 'summary', { topicId: 't1' }], ['topics', 'examChoice'], ['questions', 'flashcards', { topicId: 't1' }], tour);
  });

  it('saving puts the question in its list and in the editor, and marks the topic lists, picker and deck stale', async () => {
    await questionActions.saveQuestion(QUESTION, 1_000);
    expect(keysUpdated()).toEqual([['questions', 'list'], ['questions', 'detail', { questionId: 'q1' }]]);
    expect(stale).toHaveBeenCalledWith(['topics', 'list'], ['topics', 'examChoice'], ['questions', 'flashcards', { topicId: 't1' }]);
  });

  it('deleting marks stale and leaves the list to the screen that knows the row; Undo does the same', async () => {
    vi.mocked(deleteQuestion).mockResolvedValueOnce(QUESTION);
    expect(await questionActions.removeQuestion('q1', 1_000)).toBe(QUESTION);
    await questionActions.undoRemoveQuestion(QUESTION, 1_000);
    expect(updated).not.toHaveBeenCalled();
    expect(stale).toHaveBeenCalledTimes(2);
    for (const call of stale.mock.calls) expect(call).toEqual([['topics', 'list'], ['topics', 'summary', { topicId: 't1' }], ['topics', 'examChoice'], ['questions', 'flashcards', { topicId: 't1' }], tour]);
  });

  it('deleting a question that is already gone marks nothing', async () => {
    vi.mocked(deleteQuestion).mockResolvedValueOnce(null);
    expect(await questionActions.removeQuestion('gone', 1_000)).toBeNull();
    expect(stale).not.toHaveBeenCalled();
  });

  it('moving swaps the two rows in the list and marks the decks, the topics lists and the picker stale (it touches the topic); a move at the edge changes nothing', async () => {
    expect(await questionActions.moveQuestion('q1', 1, 1_000)).toBe(true);
    expect(keysUpdated()).toEqual([['questions', 'list']]);
    expect(stale).toHaveBeenCalledWith(['questions', 'flashcards'], ['topics', 'list'], ['topics', 'examChoice']);
    vi.clearAllMocks();
    vi.mocked(moveQuestionWithinSection).mockResolvedValueOnce(false);
    expect(await questionActions.moveQuestion('q1', 1, 1_000)).toBe(false);
    expect(updated).not.toHaveBeenCalled();
    expect(stale).not.toHaveBeenCalled();
  });

  it('deleting from the editor (or sweeping a blank one) announces the topics roots once, and the delete itself marks nothing else', async () => {
    await questionActions.deleteQuestionAndRefreshLists('q1');
    expect(staleExcept).toHaveBeenCalledTimes(1);
    expect(staleExcept).toHaveBeenCalledWith([['questions', 'detail']], TOPICS_SIGNAL_ROOTS);
    expect(stale).not.toHaveBeenCalled();
  });
});
