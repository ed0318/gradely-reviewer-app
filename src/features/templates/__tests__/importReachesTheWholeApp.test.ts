import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getAttempt, listAttemptQuestions } from '@/db/repositories/attempts';
import { insertQuestion, listQuestionsByTopic } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import type { TestDatabase } from '@/db/testing/memoryDatabase';
import type { ParsedQuestions } from '@/features/questionImport/questionSheet';
import { formatPoints, MAX_TOPIC_QUESTIONS } from '@/lib/pointUnits';
import { findSubjectTemplates } from '../templateCatalog';
import { keepOriginalMathematicsSets } from '@/testing/originalMathematicsSets';

/**
 * QA (AC8, AC25, AC26 and two imports at once): the real database client and its write queue on real SQLite, so writes started together
 * wait for each other as on the phone, and the real query layer, so a screen behind the import shows what it shows on the phone.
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

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { openDatabase } = await import('@/db/client');
const { chargeExam } = await import('@/api/points');
const { useLocalQuery } = await import('@/lib/query');
const { importTemplateQuestions } = await import('../templateImportActions');
const { readTopicQuestionKeys, topicQuestionKeysKey } = await import('../templateImportQueries');
const { importQuestionsIntoTopic } = await import('@/features/questionImport/actions');
const { addBlankQuestion, removeQuestion } = await import('@/features/questions/actions');
const { useFlashcardData } = await import('@/features/flashcards/hooks/useFlashcardData');
const { examsQueryKeys } = await import('@/features/exams/examsQueryKeys');
const { readExamChoice } = await import('@/features/exams/queries');
const { savePendingExam, runCharge } = await import('@/features/exams/actions');
const { readTopicsPage, topicsListKey } = await import('@/features/topics/queries');

const itemsOf = (subjectKey: string) => (findSubjectTemplates(subjectKey, null)?.templates ?? []).flatMap((template) => template.items);
// High School Mathematics grows with each grade batch; this file counts its 60 original questions.
const MATH = keepOriginalMathematicsSets(findSubjectTemplates('hs-mathematics', null)?.templates ?? []).flatMap((template) => template.items);
const SCIENCE = itemsOf('hs-science');

let database: TestDatabase;
let topicNumber = 0;
let topicId = '';
const held = async () => (await database.getAllAsync<{ question: string }>('SELECT question FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order', topicId)).map((row) => row.question);
const fill = async (count: number) => {
  for (let n = 0; n < count; n += 1) await insertQuestion(database, buildMultipleQuestion({ id: `${topicId}-own-${n}`, topicId, question: `Own ${n}`, sortingOrder: n }), 1_000);
};
const asSheet = (count: number): ParsedQuestions => ({ questions: Array.from({ length: count }, (_, n) => ({ type: 'identification' as const, prompt: `Sheet ${n}`, points: 1, choices: [], answer: 'A', lines: 3 })), issues: [], directions: {} });

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  database = (await openDatabase()) as TestDatabase;
  topicId = `topic-${(topicNumber += 1)}`;
  await insertTopic(database, buildTopic({ id: topicId, title: 'Algebra' }));
});
afterEach(() => cleanupHooks());

describe('imports started at the same time', () => {
  it('the same 60 questions from two screens are added once, in one consistent order', async () => {
    const results = await Promise.all([importTemplateQuestions(topicId, MATH), importTemplateQuestions(topicId, MATH)]);
    expect(results).toEqual([{ status: 'imported', count: 60 }, { status: 'imported', count: 0 }]);
    const rows = await database.getAllAsync<{ sorting_order: number }>('SELECT sorting_order FROM topic_questions WHERE topic_id = ? ORDER BY sorting_order', topicId);
    expect(rows.map((row) => row.sorting_order)).toEqual(Array.from({ length: 60 }, (_, index) => index));
  });

  it('two subjects of 60 never pass 100: the second is refused whole, not cut', async () => {
    const results = await Promise.all([importTemplateQuestions(topicId, MATH), importTemplateQuestions(topicId, SCIENCE)]);
    expect(results).toEqual([{ status: 'imported', count: 60 }, { status: 'full' }]);
    expect(await held()).toHaveLength(60);
  });

  it('templates and an Excel file together stop at exactly 100', async () => {
    const [templates, excel] = await Promise.all([importTemplateQuestions(topicId, MATH), importQuestionsIntoTopic(topicId, asSheet(60))]);
    expect(templates).toEqual({ status: 'imported', count: 60 });
    expect(excel).toEqual({ status: 'imported', count: 40 });
    expect(await held()).toHaveLength(MAX_TOPIC_QUESTIONS);
  });

  it('two quick Add question taps at 99 add one (AC25)', async () => {
    await fill(99);
    const added = await Promise.all([addBlankQuestion(topicId), addBlankQuestion(topicId)]);
    expect(added.map((question) => question !== null)).toEqual([true, false]);
    expect(await held()).toHaveLength(100);
  });
});

describe('what the screens behind an import show when they are back in front (AC8)', () => {
  it('flashcards, the exam picker, Topics and the picker all read the new count, with no restart', async () => {
    const deck = renderHook(() => useFlashcardData(topicId));
    const choice = renderHook(() => useLocalQuery({ queryKey: examsQueryKeys.examChoice(topicId), queryFn: () => readExamChoice(topicId) }));
    const topics = renderHook(() => useLocalQuery({ queryKey: topicsListKey(50), queryFn: (signal) => readTopicsPage({ offset: 0, limit: 50, signal }) }));
    const keys = renderHook(() => useLocalQuery({ queryKey: topicQuestionKeysKey(topicId), queryFn: () => readTopicQuestionKeys(topicId) }));
    const shown = () => ({
      flashcards: deck.result.data.status === 'ready' ? deck.result.data.questions.length : deck.result.data.status,
      examPicker: choice.result.data?.questionCount,
      topics: topics.result.data?.items.find((topic) => topic.id === topicId)?.questionCount,
      alreadyIn: keys.result.data?.length,
    });
    await settle(60);
    expect(shown()).toEqual({ flashcards: 0, examPicker: 0, topics: 0, alreadyIn: 0 });

    const screens = [deck, choice, topics, keys];
    screens.forEach((screen) => screen.blur());
    await importTemplateQuestions(topicId, MATH);
    screens.forEach((screen) => screen.focus());
    await settle(60);
    expect(shown()).toEqual({ flashcards: 60, examPicker: 60, topics: 60, alreadyIn: 60 });

    const first = (await listQuestionsByTopic(database, topicId, { limit: 1, offset: 0 }))[0];
    await removeQuestion(first.id);
    await settle(60);
    expect(shown()).toMatchObject({ flashcards: 59, examPicker: 59, topics: 59 });
    expect(await importTemplateQuestions(topicId, MATH)).toEqual({ status: 'imported', count: 1 });
    await settle(60);
    expect(shown()).toEqual({ flashcards: 60, examPicker: 60, topics: 60, alreadyIn: 60 });
  });
});

describe('an exam from a full topic', () => {
  it('asks the server for 100 items, costs 25 points, and holds all 100 questions once', async () => {
    vi.mocked(chargeExam).mockResolvedValue({ balanceUnits: 200 } as Awaited<ReturnType<typeof chargeExam>>);
    await importTemplateQuestions(topicId, MATH);
    await importTemplateQuestions(topicId, SCIENCE.slice(0, 40));
    const pending = await savePendingExam({ examName: 'Final', topicId, itemCount: 100, shuffleQuestions: true, shuffleChoices: true, schedule: null }, 3_000);
    expect(await runCharge(pending, { onBalance: vi.fn() })).toMatchObject({ kind: 'ready' });
    expect(vi.mocked(chargeExam).mock.calls.map(([charge]) => charge.itemCount)).toEqual([100]);
    const attempt = await getAttempt(database, pending.attemptId);
    expect(formatPoints(attempt?.unitsCharged ?? 0)).toBe('25');
    const asked = (await listAttemptQuestions(database, pending.attemptId)).map((question) => question.question).sort();
    expect(asked).toEqual((await held()).sort());
  });
});
