import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work({}) }));
vi.mock('@/db/repositories/topics', () => ({ deleteTopic: vi.fn(async () => true), insertTopic: vi.fn(), updateTopicHeader: vi.fn() }));
vi.mock('@/features/study/studyFiles', () => ({ deleteFlashcardFile: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'new-id' }));

const { removeTopic } = await import('@/features/topics/actions');

let lines: string[] = [];
beforeEach(() => {
  lines = [];
  vi.spyOn(console, 'log').mockImplementation((line: string) => void lines.push(line));
  vi.stubGlobal('__DEV__', true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('an action at the action layer', () => {
  it('logs exactly one [action] line, with no id in it', async () => {
    await removeTopic('topic-secret-id');
    expect(lines.filter((line) => line.startsWith('[action]'))).toEqual(['[action] Topic › Delete']);
  });

  it('logs nothing in a release build, and still does the work', async () => {
    vi.stubGlobal('__DEV__', false);
    expect(await removeTopic('topic-secret-id')).toBe(true);
    expect(lines).toEqual([]);
  });
});
