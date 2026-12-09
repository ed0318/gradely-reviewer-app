import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work({}) }));
vi.mock('@/db/repositories/topics', () => ({ deleteTopic: vi.fn(), insertTopic: vi.fn(), updateTopicHeader: vi.fn() }));
vi.mock('@/features/study/studyFiles', () => ({ deleteFlashcardFile: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));

const { deleteTopic } = await import('@/db/repositories/topics');
const { deleteFlashcardFile } = await import('@/features/study/studyFiles');
const { removeTopic } = await import('../actions');

beforeEach(() => vi.clearAllMocks());

describe('removeTopic', () => {
  it('deletes the topic’s flashcard marks with it', async () => {
    vi.mocked(deleteTopic).mockResolvedValue(true);
    expect(await removeTopic('topic-1')).toBe(true);
    expect(deleteFlashcardFile).toHaveBeenCalledWith('topic-1');
  });

  it('leaves the marks when there was no such topic', async () => {
    vi.mocked(deleteTopic).mockResolvedValue(false);
    expect(await removeTopic('topic-1')).toBe(false);
    expect(deleteFlashcardFile).not.toHaveBeenCalled();
  });
});
