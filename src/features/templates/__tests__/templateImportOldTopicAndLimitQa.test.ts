import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAttempt, listAttemptQuestions } from '@/db/repositories/attempts';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import type { TestDatabase } from '@/db/testing/memoryDatabase';
import type { ParsedQuestions } from '@/features/questionImport/questionSheet';
import { formatPoints } from '@/lib/pointUnits';
import { findSubjectTemplates } from '../templateCatalog';
import { keepOriginalMathematicsSets } from '@/testing/originalMathematicsSets';

/**
 * QA, templates import spec: AC8 (offline and free), AC11 (an old tester topic with a `template_id` is filled, renamed, examined and
 * deleted like any other) and AC25 for the two import ways (at 99 one more fits; at 100 none does). The real database client and its
 * write queue on real SQLite, as in importReachesTheWholeApp.
 */
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-sqlite', async () => ({ openDatabaseAsync: async () => (await import('@/db/testing/memoryDatabase')).openMemoryDatabase() }));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('expo-file-system', () => import('../../backup/__tests__/fakeFileSystem'));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: async () => undefined }));
vi.mock('@/api/points', () => ({ chargeExam: vi.fn() }));
vi.mock('@/api/serverReachability', () => ({ canReachServer: async () => true }));
vi.mock('@/features/points/actions', () => ({ checkLowPoints: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/notifications/examReminders', () => ({ cancelExamReminders: vi.fn(), listHeldReminderIds: vi.fn(), scheduleExamReminder: vi.fn() }));

const { cleanupHooks } = await import('@/testing/hookHarness');
const { openDatabase } = await import('@/db/client');
const { chargeExam } = await import('@/api/points');
const { importTemplateQuestions } = await import('../templateImportActions');
const { readTopicQuestionKeys } = await import('../templateImportQueries');
const { buildTemplateItemKey } = await import('../templateQuestions');
const { importQuestionsIntoTopic } = await import('@/features/questionImport/actions');
const { renameTopic, removeTopic } = await import('@/features/topics/actions');
const { savePendingExam, runCharge } = await import('@/features/exams/actions');

// High School Mathematics grows with each grade batch; this file counts its 60 original questions.
const MATH = keepOriginalMathematicsSets(findSubjectTemplates('hs-mathematics', null)?.templates ?? []).flatMap((template) => template.items);

let database: TestDatabase;
let topicNumber = 0;
let topicId = '';
const countHeld = async (id = topicId) => (await database.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM topic_questions WHERE topic_id = ?', id))?.total ?? 0;
const fill = async (count: number) => {
  for (let n = 0; n < count; n += 1) await insertQuestion(database, buildMultipleQuestion({ id: `${topicId}-own-${n}`, topicId, question: `Own ${n}`, sortingOrder: n }), 1_000);
};
const asSheet = (count: number): ParsedQuestions => ({
  questions: Array.from({ length: count }, (_, n) => ({ type: 'identification' as const, prompt: `Sheet ${n}`, points: 1, choices: [], answer: 'A', lines: 3 })),
  issues: [],
  directions: {},
});

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  database = (await openDatabase()) as TestDatabase;
  topicId = `topic-qa-${(topicNumber += 1)}`;
  await insertTopic(database, buildTopic({ id: topicId, title: 'Algebra' }));
});
afterEach(() => {
  cleanupHooks();
  vi.unstubAllGlobals();
});

describe('importing works offline and costs nothing (AC8)', () => {
  it('writes 60 questions with the network gone, and never calls the server or charges', async () => {
    const fetchSpy = vi.fn(() => Promise.reject(new TypeError('Network request failed')));
    vi.stubGlobal('fetch', fetchSpy);
    expect(await importTemplateQuestions(topicId, MATH, 2_000)).toEqual({ status: 'imported', count: 60 });
    expect(await countHeld()).toBe(60);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(chargeExam).not.toHaveBeenCalled();
  });
});

describe('an old tester topic that still has a template_id (AC11)', () => {
  // One shared connection keeps rows between tests, and `topics.template_id` is unique: each test gets its own ids.
  let OLD = '';
  let OLD_TEMPLATE = '';
  let OLD_QUESTION = '';
  beforeEach(async () => {
    OLD = `old-${topicId}`;
    OLD_TEMPLATE = `hs-mathematics-old-${topicId}`;
    OLD_QUESTION = `old-q-${topicId}`;
    await database.runAsync(
      "INSERT INTO topics (id, title, subject_label, general_directions, source, created_at, updated_at, template_id) VALUES (?, 'Mathematics', NULL, '', 'own', 1, 1, ?)",
      OLD,
      OLD_TEMPLATE,
    );
    await database.runAsync("INSERT INTO topic_questions (id, topic_id, question, type, point, sorting_order, template_item_id) VALUES (?, ?, 'Old tester question?', 'truefalse', 1, 0, ?)", OLD_QUESTION, OLD, `${OLD_TEMPLATE}-0001`);
    await database.runAsync('INSERT INTO topic_question_answer_true_false (id, topic_question_id, answer_is_true) VALUES (?, ?, 1)', `${OLD_QUESTION}:truefalse`, OLD_QUESTION);
  });

  it('is filled from templates, shows them as already in, and keeps its old template_id untouched', async () => {
    expect(await importTemplateQuestions(OLD, MATH, 2_000)).toEqual({ status: 'imported', count: 60 });
    expect(await countHeld(OLD)).toBe(61);
    const keys = new Set(await readTopicQuestionKeys(OLD));
    expect(MATH.every((item) => keys.has(buildTemplateItemKey(item)))).toBe(true);
    expect((await database.getFirstAsync<{ template_id: string | null }>('SELECT template_id FROM topics WHERE id = ?', OLD))?.template_id).toBe(OLD_TEMPLATE);
    const newRows = await database.getAllAsync<{ template_item_id: string | null }>('SELECT template_item_id FROM topic_questions WHERE topic_id = ? AND id <> ?', OLD, OLD_QUESTION);
    expect(newRows.every((row) => row.template_item_id === null)).toBe(true);
  });

  it('is renamed, examined with every question (old and imported) and then deleted, like any topic', async () => {
    vi.mocked(chargeExam).mockResolvedValue({ balanceUnits: 400 } as Awaited<ReturnType<typeof chargeExam>>);
    await importTemplateQuestions(OLD, MATH.slice(0, 19), 2_000);
    expect(await renameTopic(OLD, { title: 'Algebra review', subject: '', directions: '' }, 3_000)).toBe(true);

    const pending = await savePendingExam({ examName: 'Quiz', topicId: OLD, itemCount: 20, shuffleQuestions: false, shuffleChoices: false, schedule: null }, 4_000);
    expect(await runCharge(pending, { onBalance: vi.fn() })).toMatchObject({ kind: 'ready' });
    expect(vi.mocked(chargeExam).mock.calls.map(([charge]) => charge.itemCount)).toEqual([20]);
    expect(formatPoints((await getAttempt(database, pending.attemptId))?.unitsCharged ?? 0)).toBe('5');
    const asked = (await listAttemptQuestions(database, pending.attemptId)).map((question) => question.question);
    expect(asked).toContain('Old tester question?');
    expect(asked).toHaveLength(20);

    expect(await removeTopic(OLD)).toBe(true);
    expect(await countHeld(OLD)).toBe(0);
  });
});

describe('the 100-question limit, for each import way (AC25)', () => {
  it('templates: at 99 one more goes in; at 100 nothing does and the topic is not touched', async () => {
    await fill(99);
    expect(await importTemplateQuestions(topicId, MATH.slice(0, 1), 2_000)).toEqual({ status: 'imported', count: 1 });
    expect(await countHeld()).toBe(100);
    const touchedAt = (await database.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM topics WHERE id = ?', topicId))?.updated_at;
    expect(await importTemplateQuestions(topicId, MATH.slice(1, 2), 3_000)).toEqual({ status: 'full' });
    expect(await countHeld()).toBe(100);
    expect((await database.getFirstAsync<{ updated_at: number }>('SELECT updated_at FROM topics WHERE id = ?', topicId))?.updated_at).toBe(touchedAt);
  });

  it('templates: at 99, two picked is refused whole rather than cut to one', async () => {
    await fill(99);
    expect(await importTemplateQuestions(topicId, MATH.slice(0, 2), 2_000)).toEqual({ status: 'full' });
    expect(await countHeld()).toBe(99);
  });

  it('Excel: at 99 the first of three goes in; at 100 the file is refused as full', async () => {
    await fill(99);
    expect(await importQuestionsIntoTopic(topicId, asSheet(3), 2_000)).toEqual({ status: 'imported', count: 1 });
    expect(await countHeld()).toBe(100);
    expect(await importQuestionsIntoTopic(topicId, asSheet(3), 3_000)).toEqual({ status: 'full' });
    expect(await countHeld()).toBe(100);
  });
});
