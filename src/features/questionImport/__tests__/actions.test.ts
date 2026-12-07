import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { insertTopic } from '@/db/repositories/topics';
import { buildTopic } from '@/db/testing/fixtures';
import { MAX_IMPORT_QUESTIONS } from '../importLimits';
import { parseQuestionText } from '../questionSheet';

const state = vi.hoisted(() => ({ database: null as unknown, announced: 0, nextId: 0 }));

vi.mock('@/db/client', () => ({
  queueWrite: <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/features/topics/topicsChangeSignal', () => ({ announceTopicsChanged: () => { state.announced += 1; } }));
vi.mock('@/lib/ids', () => ({ createId: () => `id-${(state.nextId += 1)}` }));
vi.mock('expo-file-system', () => ({ File: class {}, Paths: { cache: '' } }));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));

const { importQuestionsIntoTopic } = await import('../actions');

const sheetOf = (count: number) => parseQuestionText(['type,question,answer', ...Array.from({ length: count }, (_, i) => `identification,Item ${i + 1},Yes`)].join('\n'));

let database: TestDatabase;

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic());
  state.database = database;
  state.announced = 0;
  state.nextId = 0;
});

const countQuestions = async () => (await database.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM topic_questions'))?.total;

describe('importing a sheet into a topic', () => {
  it('adds the questions and tells the lists to re-read', async () => {
    expect(await importQuestionsIntoTopic('topic-1', sheetOf(3))).toEqual({ status: 'imported', count: 3 });
    expect(await countQuestions()).toBe(3);
    expect(state.announced).toBe(1);
  });

  it('adds only the first 500 of a longer sheet, in sheet order (AC10)', async () => {
    const result = await importQuestionsIntoTopic('topic-1', sheetOf(MAX_IMPORT_QUESTIONS + 242));
    expect(result).toEqual({ status: 'imported', count: MAX_IMPORT_QUESTIONS });
    expect(await countQuestions()).toBe(MAX_IMPORT_QUESTIONS);
    const last = await database.getFirstAsync<{ question: string }>('SELECT question FROM topic_questions ORDER BY sorting_order DESC LIMIT 1');
    expect(last?.question).toBe(`Item ${MAX_IMPORT_QUESTIONS}`);
  });

  it('reports a missing topic and does not announce a change', async () => {
    expect(await importQuestionsIntoTopic('gone', sheetOf(2))).toEqual({ status: 'missing' });
    expect(await countQuestions()).toBe(0);
    expect(state.announced).toBe(0);
  });
});
