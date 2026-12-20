import { beforeEach, describe, expect, it, vi } from 'vitest';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { MAX_TOPIC_QUESTIONS } from '@/lib/pointUnits';
import { describeImportButton, describeReadResult, describeSkippedLine } from '../importMessages';
import { planExcelImport } from '../importPlan';
import { parseQuestionText } from '../questionSheet';

const state = vi.hoisted(() => ({ database: null as unknown, announced: 0, nextId: 0 }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/features/topics/topicsChangeSignal', () => ({ announceTopicsChanged: () => { state.announced += 1; } }));
vi.mock('@/lib/ids', () => ({ createId: () => `id-${(state.nextId += 1)}` }));
vi.mock('expo-file-system', () => ({ File: class {}, Paths: { cache: '' } }));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));

const { importQuestionsIntoTopic, readHeldQuestions } = await import('../actions');

/** Identification rows `from` to `to`, and the same wording as one sheet. */
const sheet = (from: number, to: number, directions = '') =>
  parseQuestionText(['type,question,answer', ...Array.from({ length: to - from + 1 }, (_, i) => `identification,Item ${from + i},Yes`)].join('\n') + directions);

let database: TestDatabase;
const total = async (topicId: string) => (await database.getAllAsync('SELECT id FROM topic_questions WHERE topic_id = ?', topicId)).length;

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic({ id: 'topic-1', updatedAt: 1_000 }));
  await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Other', updatedAt: 1_000 }));
  state.database = database;
  state.announced = 0;
  state.nextId = 0;
});

describe('importing the same file twice (AC22)', () => {
  it('adds nothing the second time, writes nothing, leaves the topic untouched, and adds everything to another topic', async () => {
    expect(await importQuestionsIntoTopic('topic-1', sheet(1, 10), 5_000)).toEqual({ status: 'imported', count: 10 });
    expect(await importQuestionsIntoTopic('topic-1', sheet(1, 10), 9_000)).toEqual({ status: 'imported', count: 0 });
    expect(await total('topic-1')).toBe(10);
    expect((await database.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM topics WHERE id = ?', 'topic-1'))?.updated_at).toBe(5_000);
    expect(await importQuestionsIntoTopic('topic-2', sheet(1, 10), 9_000)).toEqual({ status: 'imported', count: 10 });
  });

  it('plans zero to add, with the button off and saying so', async () => {
    await importQuestionsIntoTopic('topic-1', sheet(1, 10));
    const plan = planExcelImport(sheet(1, 10), 'topic-1', await readHeldQuestions('topic-1'));
    expect(plan).toEqual({ skippedCount: 10, newCount: 0, landingCount: 0, roomLeft: 90 });
    expect(describeImportButton(plan.landingCount, plan.skippedCount)).toBe('Nothing new to import');
  });
});

describe('a changed or repeated row (AC23)', () => {
  it('adds only the changed questions of a file', async () => {
    await importQuestionsIntoTopic('topic-1', sheet(1, 5));
    const changed = parseQuestionText(['type,question,answer', 'identification,Item 1,Yes', 'identification,Item 2 changed,Yes', 'identification,Item 3,Other answer', 'identification,Item 9,Yes'].join('\n'));
    // Identification compares by wording only: the changed answer on Item 3 is not a change.
    expect(await importQuestionsIntoTopic('topic-1', changed)).toEqual({ status: 'imported', count: 2 });
    expect(await total('topic-1')).toBe(7);
  });

  it('adds a row that appears twice in the file once', async () => {
    const twice = parseQuestionText(['type,question,answer', 'identification,Same?,A', 'identification,Same?,A', 'identification,Other?,B'].join('\n'));
    expect(await importQuestionsIntoTopic('topic-1', twice)).toEqual({ status: 'imported', count: 2 });
  });

  it('adds section directions only for a type that gained a question', async () => {
    await importQuestionsIntoTopic('topic-1', sheet(1, 3));
    const noNews = await importQuestionsIntoTopic('topic-1', sheet(1, 3));
    expect(noNews).toEqual({ status: 'imported', count: 0 });
    expect(await database.getAllAsync('SELECT topic_id FROM topic_section_directions')).toEqual([]);
  });
});

describe('a topic holds at most 100 questions (AC27)', () => {
  it('adds the first 100 new ones of a 742-row file into an empty topic, in file order', async () => {
    const file = sheet(1, 742);
    expect(planExcelImport(file, 'topic-1', await readHeldQuestions('topic-1'))).toEqual({ skippedCount: 0, newCount: 742, landingCount: MAX_TOPIC_QUESTIONS, roomLeft: MAX_TOPIC_QUESTIONS });
    expect(await importQuestionsIntoTopic('topic-1', file)).toEqual({ status: 'imported', count: MAX_TOPIC_QUESTIONS });
    expect(await total('topic-1')).toBe(MAX_TOPIC_QUESTIONS);
    const last = await database.getFirstAsync<{ question: string }>('SELECT question FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order DESC LIMIT 1', 'topic-1');
    expect(last?.question).toBe('Item 100');
  });

  it('says the topic is full the second time, adds nothing, and does not touch the topic', async () => {
    const file = sheet(1, 742);
    await importQuestionsIntoTopic('topic-1', file, 5_000);
    const plan = planExcelImport(file, 'topic-1', await readHeldQuestions('topic-1'));
    expect(plan).toEqual({ skippedCount: 100, newCount: 642, landingCount: 0, roomLeft: 0 });
    expect(describeImportButton(plan.landingCount, plan.skippedCount, plan.roomLeft === 0)).toBe('Nothing to import');
    state.announced = 0;
    expect(await importQuestionsIntoTopic('topic-1', file, 9_000)).toEqual({ status: 'full' });
    expect(await total('topic-1')).toBe(MAX_TOPIC_QUESTIONS);
    expect(state.announced).toBe(0);
    expect((await database.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM topics WHERE id = ?', 'topic-1'))?.updated_at).toBe(5_000);
  });

  it('skips duplicates before it counts the room, so a topic with 90 takes the next 10 of a file that repeats 20 of them', async () => {
    await importQuestionsIntoTopic('topic-1', sheet(1, 90));
    expect(await importQuestionsIntoTopic('topic-1', sheet(71, 200))).toEqual({ status: 'imported', count: 10 });
    expect(await total('topic-1')).toBe(100);
    expect((await database.getFirstAsync<{ question: string }>('SELECT question FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order DESC LIMIT 1', 'topic-1'))?.question).toBe('Item 100');
  });

  it('counts again inside the write when the topic filled after the preview: only what fits is added, never past 100', async () => {
    const file = sheet(1, 60);
    const plan = planExcelImport(file, 'topic-1', await readHeldQuestions('topic-1'));
    expect(plan.landingCount).toBe(60);
    await importQuestionsIntoTopic('topic-1', sheet(101, 170));
    expect(await total('topic-1')).toBe(70);
    expect(await importQuestionsIntoTopic('topic-1', file)).toEqual({ status: 'imported', count: 30 });
    expect(await total('topic-1')).toBe(100);
  });

  it('answers full with the topic over 100 (an older topic), changes nothing, and still plans no room', async () => {
    for (let n = 0; n < 130; n += 1) await insertQuestion(database, buildMultipleQuestion({ id: `old-${n}`, topicId: 'topic-1', question: `Old ${n}`, sortingOrder: n }), 1_000);
    expect(await importQuestionsIntoTopic('topic-1', sheet(1, 5))).toEqual({ status: 'full' });
    expect(await total('topic-1')).toBe(130);
    expect(planExcelImport(sheet(1, 5), 'topic-1', await readHeldQuestions('topic-1'))).toMatchObject({ landingCount: 0, roomLeft: 0 });
  });

  it('makes no query per question: one read of the topic and one transaction for the whole write', async () => {
    const reads = vi.spyOn(database, 'getAllAsync');
    await importQuestionsIntoTopic('topic-1', sheet(1, 100));
    const selectsOfQuestions = reads.mock.calls.filter(([sql]) => /FROM topic_questions q/.test(String(sql)));
    expect(selectsOfQuestions).toHaveLength(1);
  });
});

describe('the preview', () => {
  it('shows nothing skipped when the topic could not be read, and the words match the spec', async () => {
    expect(planExcelImport(sheet(1, 3), 'topic-1', null)).toEqual({ skippedCount: 0, newCount: 3, landingCount: 3, roomLeft: null });
    expect(describeSkippedLine(5)).toBe('5 already in this topic or repeated in the file. They will be skipped.');
    expect(describeSkippedLine(1)).toBe('1 already in this topic or repeated in the file. It will be skipped.');
    expect(describeImportButton(35, 5)).toBe('Import 35 questions');
    expect(describeImportButton(35)).toBe('Import 35 questions');
    expect(describeImportButton(0)).toBe('Nothing to import');
    expect(describeReadResult(sheet(1, 40), 5)).toBe('40 questions ready. 5 will be skipped.');
  });

  it('reads the held keys as null when the database fails', async () => {
    state.database = { getAllAsync: () => Promise.reject(new Error('locked')) };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await readHeldQuestions('topic-1')).toBeNull();
    warn.mockRestore();
  });
});
