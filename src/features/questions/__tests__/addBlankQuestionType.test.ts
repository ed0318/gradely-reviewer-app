import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';

/** R-7: `addBlankQuestion` keeps the type it is given, and stays multiple choice for every caller that gives none. */

vi.mock('@/lib/query/queryInvalidation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/query/queryInvalidation')>()),
  invalidateQueries: vi.fn(),
  invalidateQueriesExcept: vi.fn(),
  updateQueryData: vi.fn(),
}));
vi.mock('@/db/client', () => ({ queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work({}) }));
vi.mock('@/db/repositories/topics', () => ({ deleteTopic: vi.fn(), insertTopic: vi.fn(), updateTopicHeader: vi.fn() }));
vi.mock('@/db/repositories/questions', () => ({
  deleteQuestion: vi.fn(),
  insertQuestionInSectionIfRoom: vi.fn(async (_database: unknown, question: TopicQuestion) => question),
  restoreQuestion: vi.fn(),
  saveEditedQuestion: vi.fn(),
}));
vi.mock('@/db/repositories/questionOrder', () => ({ moveQuestionWithinSection: vi.fn() }));
vi.mock('@/features/study/studyFiles', () => ({ deleteFlashcardFile: vi.fn() }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));

const { insertQuestionInSectionIfRoom } = await import('@/db/repositories/questions');
const { addBlankQuestion } = await import('../actions');

const inserted = () => vi.mocked(insertQuestionInSectionIfRoom).mock.calls[0][1];

beforeEach(() => vi.clearAllMocks());

describe('addBlankQuestion', () => {
  it('is multiple choice when no type is given, as every existing caller expects', async () => {
    const added = await addBlankQuestion('t1', 1_000);
    expect(added).toMatchObject({ topicId: 't1', type: 'multiple', question: '' });
    expect(inserted().type).toBe('multiple');
    expect(vi.mocked(insertQuestionInSectionIfRoom).mock.calls[0][2]).toBe(1_000);
  });

  it.each(['multiple', 'truefalse', 'identification', 'essay'] as const)('adds a blank %s question when that type is given', async (type) => {
    const added = await addBlankQuestion('t1', 2_000, type);
    expect(added).toMatchObject({ topicId: 't1', type, question: '' });
    expect(inserted().type).toBe(type);
  });

  it('uses the server clock when only the topic and the type are given', async () => {
    await addBlankQuestion('t1', undefined, 'essay');
    expect(inserted().type).toBe('essay');
    expect(typeof vi.mocked(insertQuestionInSectionIfRoom).mock.calls[0][2]).toBe('number');
  });
});
