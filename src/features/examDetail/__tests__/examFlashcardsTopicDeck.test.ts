import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FooterAction } from '../examDetailView';

/**
 * The exam's flashcards against a real SQLite database (AC4, AC6, AC8, AC11): the entry counts the topic's current
 * questions, the deck it opens is the topic's questions as they are now (never the exam's frozen items), deleting the
 * topic takes the entry away, and reading the count and the deck writes nothing, so the attempt stays as it was.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/features/study/studyFiles', () => ({
  readFlashcardState: vi.fn(async () => ({ knownIds: new Set<string>(), prefs: { order: 'topic', subset: 'all' } })),
}));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { openMigratedMemoryDatabase } = await import('@/db/testing/memoryDatabase');
const { buildAttempt, buildAttemptQuestions, buildExam, buildOneOfEachType, buildTopic } = await import('@/db/testing/fixtures');
const { insertTopic, deleteTopic } = await import('@/db/repositories/topics');
const { insertQuestion, deleteQuestion } = await import('@/db/repositories/questions');
const { insertExamWithFirstAttempt, getExam } = await import('@/db/repositories/exams');
const { getAttempt, listAttemptQuestions } = await import('@/db/repositories/attempts');
const { invalidateQueries } = await import('@/lib/query');
const { useExamFlashcardEntry } = await import('../hooks/useExamFlashcardEntry');
const { useFlashcardData } = await import('@/features/flashcards/hooks/useFlashcardData');

type TestDatabase = Awaited<ReturnType<typeof openMigratedMemoryDatabase>>;
let database: TestDatabase;

const SCHEDULED_AT = new Date('2026-12-12T19:00:00+08:00').getTime();
const START_NOW: FooterAction = { kind: 'startNow', attemptId: 'attempt-1' };

/** A topic of 4 questions (one of each type, Filipino title), and an exam of 2 frozen items, scheduled with a reminder. */
async function seedScheduledExam(): Promise<void> {
  await insertTopic(database, buildTopic({ id: 'topic-1', title: 'Señora Ñañez: Pagbasa' }));
  for (const question of buildOneOfEachType('topic-1')) await insertQuestion(database, question, 1_500);
  const attempt = buildAttempt({ id: 'attempt-1', status: 'scheduled', scheduledAt: SCHEDULED_AT, remindMinutesBefore: 30, notificationId: 'reminder-1' });
  await insertExamWithFirstAttempt(database, buildExam({ id: 'exam-1', topicId: 'topic-1', itemCount: 2 }), attempt, buildAttemptQuestions('attempt-1'));
}

const readDeck = async () => {
  const hook = renderHook(() => useFlashcardData('topic-1'));
  await settle();
  const { data } = hook.result;
  if (data.status !== 'ready') throw new Error(`deck not ready: ${data.status}`);
  return data;
};

afterEach(() => cleanupHooks());
beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  state.database = database;
  await seedScheduledExam();
});

describe('the exam\'s flashcards are the topic\'s deck, read from this phone', () => {
  it('the entry counts the topic\'s 4 questions, not the exam\'s 2 items, and the deck holds those 4 with their answers', async () => {
    const entry = renderHook(() => useExamFlashcardEntry('topic-1', START_NOW));
    await settle();
    expect(entry.result).toEqual({ topicId: 'topic-1', cardCount: 4 });
    const deck = await readDeck();
    expect(deck.topic).toEqual({ id: 'topic-1', title: 'Señora Ñañez: Pagbasa' });
    expect(deck.questions.map((question) => question.id)).toEqual(['q-multiple', 'q-truefalse', 'q-identification', 'q-essay']);
    const frozen = (await listAttemptQuestions(database, 'attempt-1')).map((question) => question.id);
    expect(frozen).toHaveLength(2);
    for (const id of frozen) expect(deck.questions.map((question) => question.id)).not.toContain(id);
    expect(deck.questions.find((question) => question.id === 'q-identification')).toMatchObject({ answer: 'Mitochondrion' });
  });

  it('a question added and one removed after the exam was made: the count and the deck follow the topic on the next focus (AC6, AC11)', async () => {
    const entry = renderHook(() => useExamFlashcardEntry('topic-1', START_NOW));
    await settle();
    entry.blur();
    await insertQuestion(database, { id: 'q-new', topicId: 'topic-1', question: 'Ano ang kahulugan ng "ñ"?', point: 1, sortingOrder: 9, type: 'identification', answer: 'eñe' }, 3_000);
    await insertQuestion(database, { id: 'q-new-2', topicId: 'topic-1', question: 'Tama o mali: 🌏 ay mundo.', point: 1, sortingOrder: 10, type: 'truefalse', answerIsTrue: true }, 3_000);
    await deleteQuestion(database, 'q-essay', 3_000);
    // What the question saves do: mark the topic's flashcard deck, and the count under it, stale.
    invalidateQueries(['questions', 'flashcards', { topicId: 'topic-1' }]);
    entry.focus();
    await settle();
    expect(entry.result).toEqual({ topicId: 'topic-1', cardCount: 5 });
    const ids = (await readDeck()).questions.map((question) => question.id);
    expect(ids).toEqual(expect.arrayContaining(['q-new', 'q-new-2']));
    expect(ids).toHaveLength(5);
    expect(ids).not.toContain('q-essay');
  });

  it('deleting the topic leaves the exam with no topic, so the exam detail offers nothing and reads nothing (AC4)', async () => {
    await deleteTopic(database, 'topic-1');
    const exam = await getExam(database, 'exam-1');
    expect(exam?.topicId).toBeNull();
    const entry = renderHook(() => useExamFlashcardEntry(exam?.topicId ?? null, START_NOW));
    await settle();
    expect(entry.result).toBeNull();
  });

  it('deleting the topic\'s last question while the detail is in the stack hides the entry on return (AC11)', async () => {
    const entry = renderHook(() => useExamFlashcardEntry('topic-1', START_NOW));
    await settle();
    entry.blur();
    for (const id of ['q-multiple', 'q-truefalse', 'q-identification', 'q-essay']) await deleteQuestion(database, id, 3_000);
    invalidateQueries(['questions', 'flashcards', { topicId: 'topic-1' }]);
    entry.focus();
    await settle();
    expect(entry.result).toBeNull();
  });

  it('reading the count and the whole deck writes nothing: the attempt keeps its status, empty startedAt and reminder (AC8)', async () => {
    const before = await getAttempt(database, 'attempt-1');
    const changesBefore = (database.raw.prepare('SELECT total_changes() AS total').get() as { total: number }).total;
    const entry = renderHook(() => useExamFlashcardEntry('topic-1', START_NOW));
    await settle();
    entry.blur();
    entry.focus();
    await settle();
    await readDeck();
    const changesAfter = (database.raw.prepare('SELECT total_changes() AS total').get() as { total: number }).total;
    expect(changesAfter).toBe(changesBefore);
    const after = await getAttempt(database, 'attempt-1');
    expect(after).toEqual(before);
    expect(after).toMatchObject({ status: 'scheduled', startedAt: null, scheduledAt: SCHEDULED_AT, notificationId: 'reminder-1', currentPosition: 0, elapsedSeconds: 0 });
  });
});
