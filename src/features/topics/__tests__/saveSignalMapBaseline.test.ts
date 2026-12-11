import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMultipleQuestion } from '@/db/testing/fixtures';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7): which topic and question saves
 * tell other screens that topics changed today. Only a delete announces. Every other save (make or rename a
 * topic, add, edit, delete with Undo, Undo, move a question) announces nothing and today reaches the lists
 * behind only through their re-read on focus. Wave B replaces that re-read with the in-place updates and
 * "marks stale" rows of the B1 table, so those rows are where a stale list would come from.
 */

vi.mock('@/db/client', () => ({ queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work({}) }));
vi.mock('@/db/repositories/topics', () => ({ deleteTopic: vi.fn(async () => true), insertTopic: vi.fn(), updateTopicHeader: vi.fn(async () => true) }));
vi.mock('@/db/repositories/questions', () => ({
  deleteQuestion: vi.fn(async () => null),
  insertQuestionInSection: vi.fn(async (_database: unknown, question: unknown) => question),
  restoreQuestion: vi.fn(),
  saveEditedQuestion: vi.fn(async (_database: unknown, question: unknown) => question),
}));
vi.mock('@/db/repositories/questionOrder', () => ({ moveQuestionWithinSection: vi.fn(async () => true) }));
vi.mock('@/features/study/studyFiles', () => ({ deleteFlashcardFile: vi.fn() }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));
vi.mock('../topicsChangeSignal', () => ({ announceTopicsChanged: vi.fn(), useTopicsChangeVersion: () => 0 }));

const { deleteTopic } = await import('@/db/repositories/topics');
const { announceTopicsChanged } = await import('../topicsChangeSignal');
const topicActions = await import('../actions');
const questionActions = await import('@/features/questions/actions');

const announced = vi.mocked(announceTopicsChanged);
const HEADER = { title: 'Sining ng Pilipinas ñ', subject: 'Filipino', directions: '' };

beforeEach(() => vi.clearAllMocks());

describe('topic and question saves and the topics change signal (baseline before the query layer)', () => {
  it('deleting a topic announces once, whether or not it was still there', async () => {
    await topicActions.removeTopic('t1');
    vi.mocked(deleteTopic).mockResolvedValueOnce(false);
    await topicActions.removeTopic('gone');
    expect(announced).toHaveBeenCalledTimes(2);
  });

  it('deleting a question from its editor (or sweeping a blank one) announces once', async () => {
    await questionActions.deleteQuestionAndRefreshLists('q1');
    expect(announced).toHaveBeenCalledTimes(1);
  });

  it('making and renaming a topic announce nothing: the lists behind learn of them by re-reading on focus', async () => {
    expect(await topicActions.createTopic(HEADER, 1_000)).toBe('new-id');
    expect(await topicActions.renameTopic('t1', HEADER, 2_000)).toBe(true);
    expect(announced).not.toHaveBeenCalled();
  });

  it('add, edit, delete with Undo, Undo and move announce nothing, so an open question editor never re-reads', async () => {
    const question = buildMultipleQuestion({ id: 'q1', topicId: 't1' });
    await questionActions.addBlankQuestion('t1', 1_000);
    await questionActions.saveQuestion(question, 1_000);
    await questionActions.removeQuestion('q1', 1_000);
    await questionActions.undoRemoveQuestion(question, 1_000);
    await questionActions.moveQuestion('q1', 1, 1_000);
    expect(announced).not.toHaveBeenCalled();
  });
});
