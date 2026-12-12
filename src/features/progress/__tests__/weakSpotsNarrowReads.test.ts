import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AttemptQuestion, QuestionType } from '@/db/records';
import { insertAttemptWithQuestions, saveAttemptAnswer, saveAttemptFlag, saveEssayVerdict } from '@/db/repositories/attempts';
import { insertExamWithFirstAttempt } from '@/db/repositories/exams';
import type { WeakSpotsJudgedItem, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { deleteTopic, insertTopic } from '@/db/repositories/topics';
import { listWeakSpotsJudgedItems, listWeakSpotsTopicMenu, listWeakSpotsWindow } from '@/db/repositories/weakSpotsReads';
import { buildAttempt, buildExam, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { explainReads, FULL_TABLE_SCAN } from '@/db/testing/queryPlan';
import { checkAnswer } from '@/features/exams/checkAnswer';
import { judgeQuestion } from '@/features/exams/scoreAttempt';

/**
 * The Weak spots reads (menu, window, judged items) on one real SQLite fixture, held against a reference worked out
 * the long way: every finished attempt read whole (as the screen did before the narrow reads) and counted in memory.
 * The one intended difference is that nothing is capped at the newest 2,000 attempts. Plus the query plans.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('@/lib/ids', () => ({ createId: () => 'unused' }));

const { readAttemptContent } = await import('@/features/exams/attemptActions');
const { buildWeakSpots, WEAK_SPOTS_WINDOW } = await import('../weakSpots');
const { ALL_TOPICS } = await import('../weakSpotsTopicFilter');
type AttemptContent = import('../weakSpots').AttemptContent;

/* ---------------------------------------------------------------- fixture */

let clock = 1_000_000;
const nextFinish = () => (clock += 60_000);

type Given = { kind: 'none' } | { kind: 'flag' } | { kind: 'text'; text: string; essayMark?: boolean };

function buildQuestions(attemptId: string, index: number): AttemptQuestion[] {
  const base = { attemptId, point: 1 };
  const questionText = index % 2 === 0 ? 'The powerhouse of the cell.' : '  the POWERHOUSE   of the cell. ';
  return [
    { ...base, id: `${attemptId}-q1`, position: 1, type: 'multiple', question: 'Which organelle makes ATP?', answer: null, choices: [{ choiceText: 'Mitochondrion', isCorrect: true }, { choiceText: 'Ribosome', isCorrect: false }] },
    { ...base, id: `${attemptId}-q2`, position: 2, type: 'truefalse', question: 'Plant cells have walls.', answer: 'true', choices: null },
    { ...base, id: `${attemptId}-q3`, position: 3, type: 'identification', question: questionText, answer: 'Mitochondrion', choices: null },
    { ...base, id: `${attemptId}-q4`, position: 4, type: 'essay', question: 'Explain osmosis.', answer: 'Water across a membrane.', choices: null },
    { ...base, id: `${attemptId}-q5`, position: 5, type: 'identification', question: 'Ñandú, a bird of', answer: 'South America', choices: null },
  ];
}

const MULTIPLE: Given[] = [{ kind: 'text', text: '0' }, { kind: 'text', text: '1' }, { kind: 'none' }];
const TRUE_FALSE: Given[] = [{ kind: 'text', text: 'true' }, { kind: 'text', text: 'false' }];
const IDENTIFICATION: Given[] = [
  { kind: 'text', text: '  mitochondrion ' },
  { kind: 'text', text: 'MITOCHONDRION ' },
  { kind: 'text', text: 'Ribosome' },
  { kind: 'flag' },
];
const ESSAY: Given[] = [
  { kind: 'text', text: 'Water moves to where there is more salt.' },
  { kind: 'text', text: 'Water moves across.', essayMark: true },
  { kind: 'text', text: 'Salt moves.', essayMark: false },
  { kind: 'text', text: '   ' },
  { kind: 'text', text: ' 　\n' },
  { kind: 'flag' },
  { kind: 'text', text: '\t', essayMark: true },
];
const NANDU: Given[] = [{ kind: 'text', text: 'south  AMERICA' }, { kind: 'text', text: 'Africa' }];

async function answer(database: TestDatabase, question: AttemptQuestion, given: Given): Promise<void> {
  if (given.kind === 'none') return;
  if (given.kind === 'flag') {
    await saveAttemptFlag(database, { id: `${question.id}-flag`, attemptQuestionId: question.id, isFlagged: true });
    return;
  }
  await saveAttemptAnswer(database, { id: `${question.id}-answer`, attemptQuestionId: question.id, givenAnswer: given.text, isCorrect: checkAnswer(question, given.text), isFlagged: false });
  if (given.essayMark !== undefined) await saveEssayVerdict(database, question.id, given.essayMark);
}

async function addAttempts(database: TestDatabase, examId: string, count: number, seed: number): Promise<void> {
  for (let number = 1; number <= count; number += 1) {
    const index = seed + number;
    const attemptId = `${examId}-a${number}`;
    const attempt = buildAttempt({
      id: attemptId,
      examId,
      attemptNumber: number,
      chargeId: `${attemptId}-charge`,
      status: 'finished',
      startedAt: clock,
      finishedAt: nextFinish(),
      score: index % 5,
      totalPoints: index % 7 === 0 ? 0 : 5,
    });
    const questions = buildQuestions(attemptId, index);
    if (number === 1) await insertExamWithFirstAttempt(database, buildExam({ id: examId, topicId: null, name: `${examId} name` }), attempt, questions);
    else await insertAttemptWithQuestions(database, attempt, questions);
    const plan = [MULTIPLE[index % 3], TRUE_FALSE[index % 2], IDENTIFICATION[index % 4], ESSAY[index % 7], NANDU[index % 2]];
    for (const [position, given] of plan.entries()) await answer(database, questions[position], given);
  }
}

async function buildFixture(): Promise<TestDatabase> {
  const database = await openMigratedMemoryDatabase();
  for (const [id, title] of [['t-alg', 'Algebra'], ['t-bio', 'biology'], ['t-gone', 'Gone'], ['t-quiet', 'Quiet']] as const) {
    await insertTopic(database, buildTopic({ id, title }));
  }
  // Exams are made with no topic, then pointed at one, so the builder stays simple.
  await addAttempts(database, 'ex-alg', 36, 0);
  await addAttempts(database, 'ex-bio', 9, 100);
  await addAttempts(database, 'ex-gone', 4, 200);
  await addAttempts(database, 'ex-none', 3, 300);
  await addAttempts(database, 'ex-alg2', 5, 400);
  for (const [examId, topicId] of [['ex-alg', 't-alg'], ['ex-bio', 't-bio'], ['ex-gone', 't-gone'], ['ex-alg2', 't-alg']] as const) {
    await database.runAsync('UPDATE exams SET topic_id = ? WHERE id = ?', topicId, examId);
  }
  // Attempts that are not finished never count.
  await insertAttemptWithQuestions(database, buildAttempt({ id: 'ex-bio-open', examId: 'ex-bio', attemptNumber: 50, chargeId: 'open', status: 'in_progress', startedAt: clock }), buildQuestions('ex-bio-open', 1));
  await insertAttemptWithQuestions(database, buildAttempt({ id: 'ex-bio-later', examId: 'ex-bio', attemptNumber: 51, chargeId: 'later', status: 'scheduled', scheduledAt: clock * 2 }), []);
  await deleteTopic(database, 't-gone');
  return database;
}

/* ------------------------------------------------------------ reference */

type WindowRow = { id: string; exam_id: string; exam_name: string; topic_id: string | null; topic_title: string | null; attempt_number: number; finished_at: number | null; score: number | null; total_points: number | null };

/** Every finished attempt, newest first, with its topic's title now: read whole, in one go. */
async function readEveryFinishedAttempt(db: TestDatabase): Promise<WeakSpotsWindowAttempt[]> {
  const rows = await db.getAllAsync<WindowRow>(
    `SELECT a.id, a.exam_id, e.name AS exam_name, e.topic_id, t.title AS topic_title, a.attempt_number, a.finished_at, a.score, a.total_points
       FROM exam_attempts a JOIN exams e ON e.id = a.exam_id LEFT JOIN topics t ON t.id = e.topic_id
      WHERE a.status = 'finished' ORDER BY a.finished_at DESC, a.id`,
  );
  return rows.map((row) => ({ id: row.id, examId: row.exam_id, examName: row.exam_name, topicId: row.topic_id, topicTitle: row.topic_title, attemptNumber: row.attempt_number, finishedAt: row.finished_at, score: row.score, totalPoints: row.total_points }));
}

const referenceWindow = (every: readonly WeakSpotsWindowAttempt[], choice: string): WeakSpotsWindowAttempt[] =>
  (choice === ALL_TOPICS ? [...every] : every.filter((entry) => entry.topicId === choice && entry.topicTitle !== null)).slice(0, WEAK_SPOTS_WINDOW);

/** Each attempt with every question it asked and every answer given, judged one by one (pending essays included, judged 'pending'). */
async function readWholeContents(window: readonly WeakSpotsWindowAttempt[]): Promise<AttemptContent[]> {
  const contents: AttemptContent[] = [];
  for (const attempt of window) {
    const { questions, answers } = await readAttemptContent(attempt.id);
    const answerOf = new Map(answers.map((given) => [given.attemptQuestionId, given]));
    const items = questions.map((question): WeakSpotsJudgedItem => ({
      attemptQuestionId: question.id,
      attemptId: attempt.id,
      type: question.type,
      question: question.question,
      answer: question.answer,
      choices: question.choices,
      givenAnswer: answerOf.get(question.id)?.givenAnswer ?? null,
      isCorrect: answerOf.get(question.id)?.isCorrect ?? null,
    }));
    contents.push({ attempt, items });
  }
  return contents;
}

/** What the narrow reads give the screen for a window: its attempts with their judged items grouped by attempt. */
async function readNarrowContents(window: readonly WeakSpotsWindowAttempt[]): Promise<AttemptContent[]> {
  const items = await listWeakSpotsJudgedItems(database, window.map((entry) => entry.id));
  return window.map((attempt) => ({ attempt, items: items.filter((item) => item.attemptId === attempt.id) }));
}

/** Each judged item's verdict (pending essays left out), by the same rule as the screen's. */
function verdictsOf(contents: readonly AttemptContent[]): Map<string, { type: QuestionType; verdict: string }> {
  const verdicts = new Map<string, { type: QuestionType; verdict: string }>();
  for (const content of contents) {
    for (const item of content.items) {
      const verdict = judgeQuestion(item, { givenAnswer: item.givenAnswer, isCorrect: item.isCorrect });
      if (verdict !== 'pending') verdicts.set(item.attemptQuestionId, { type: item.type, verdict });
    }
  }
  return verdicts;
}

/* ---------------------------------------------------------------- tests */

let database: TestDatabase;
const CHOICES = [ALL_TOPICS, 't-alg', 't-bio'];

beforeAll(async () => {
  database = await buildFixture();
  state.database = database;
});

describe('Weak spots reads against the long way round', () => {
  it('the menu: every finished attempt under All, one entry per live topic with its count, newest worked on first', async () => {
    const every = await readEveryFinishedAttempt(database);
    const menu = await listWeakSpotsTopicMenu(database);
    expect(every).toHaveLength(57);
    expect(menu.allCount).toBe(57);
    expect(menu.topics.map(({ topicId, title, attemptCount }) => ({ topicId, title, attemptCount }))).toEqual([
      { topicId: 't-alg', title: 'Algebra', attemptCount: every.filter((entry) => entry.topicId === 't-alg').length },
      { topicId: 't-bio', title: 'biology', attemptCount: every.filter((entry) => entry.topicId === 't-bio').length },
    ]);
    expect(menu.topics.map((topic) => topic.attemptCount)).toEqual([41, 9]);
    const newestOf = (topicId: string) => Math.max(...every.filter((entry) => entry.topicId === topicId).map((entry) => entry.finishedAt ?? 0));
    expect(menu.topics.map((topic) => topic.newestFinishedAt)).toEqual([newestOf('t-alg'), newestOf('t-bio')]);
    expect(menu.topics[0].newestFinishedAt).toBeGreaterThan(menu.topics[1].newestFinishedAt);
  });

  it.each(CHOICES)('the window for %s: the newest 30 (or fewer), in the same order, with the same fields', async (choice) => {
    const reference = referenceWindow(await readEveryFinishedAttempt(database), choice);
    const window = await listWeakSpotsWindow(database, choice === ALL_TOPICS ? null : choice, WEAK_SPOTS_WINDOW);
    expect(window).toEqual(reference);
    expect(window.length).toBe(choice === 't-bio' ? 9 : 30);
  });

  it.each(CHOICES)('the items for %s: every judged item with the verdict the whole read gives; pending essays only are left out', async (choice) => {
    const window = await listWeakSpotsWindow(database, choice === ALL_TOPICS ? null : choice, WEAK_SPOTS_WINDOW);
    const whole = await readWholeContents(window);
    const narrow = await readNarrowContents(window);
    expect(verdictsOf(narrow)).toEqual(verdictsOf(whole));
    const wholeCount = whole.reduce((total, content) => total + content.items.length, 0);
    const narrowCount = narrow.reduce((total, content) => total + content.items.length, 0);
    expect(narrowCount).toBe(verdictsOf(whole).size);
    expect(wholeCount - narrowCount).toBeGreaterThan(0);
  });

  it.each(CHOICES)('buildWeakSpots for %s gives the same screen from the narrow reads as from every question and answer', async (choice) => {
    const window = await listWeakSpotsWindow(database, choice === ALL_TOPICS ? null : choice, WEAK_SPOTS_WINDOW);
    const whole = buildWeakSpots(await readWholeContents(window));
    const narrow = buildWeakSpots(await readNarrowContents(window));
    expect(narrow).toEqual(whole);
    expect(whole.missedItemCount).toBeGreaterThan(0);
    expect(whole.mostMissed.length).toBeGreaterThan(0);
  });

  it('reads the items of a window in one query, and nothing for no attempts', async () => {
    const window = await listWeakSpotsWindow(database, null, WEAK_SPOTS_WINDOW);
    const readAll = vi.spyOn(database, 'getAllAsync');
    await listWeakSpotsJudgedItems(database, window.map((entry) => entry.id));
    expect(readAll).toHaveBeenCalledTimes(1);
    readAll.mockClear();
    expect(await listWeakSpotsJudgedItems(database, [])).toEqual([]);
    expect(readAll).not.toHaveBeenCalled();
    readAll.mockRestore();
  });
});

describe('Weak spots reads are not capped at 2,000 attempts (the intended change)', () => {
  it('counts every finished attempt under All and under its topic, and still hands over a window of 30', async () => {
    const big = await openMigratedMemoryDatabase();
    await insertTopic(big, buildTopic({ id: 't-big', title: 'Big' }));
    await insertExamWithFirstAttempt(big, buildExam({ id: 'ex-big', topicId: 't-big', name: 'Big exam' }), buildAttempt({ id: 'big-0', examId: 'ex-big', attemptNumber: 1, chargeId: 'c-0', status: 'finished', finishedAt: 10_000, score: 1, totalPoints: 2 }), []);
    for (let number = 1; number < 2_150; number += 1) {
      await insertAttemptWithQuestions(big, buildAttempt({ id: `big-${number}`, examId: 'ex-big', attemptNumber: number + 1, chargeId: `c-${number}`, status: 'finished', finishedAt: 10_000 + number, score: 1, totalPoints: 2 }), []);
    }
    const menu = await listWeakSpotsTopicMenu(big);
    expect(menu.allCount).toBe(2_150);
    expect(menu.topics).toEqual([{ topicId: 't-big', title: 'Big', attemptCount: 2_150, newestFinishedAt: 12_149 }]);
    const window = await listWeakSpotsWindow(big, 't-big', WEAK_SPOTS_WINDOW);
    expect(window).toHaveLength(30);
    expect(window[0].id).toBe('big-2149');
  });
});

describe('Weak spots menu: topics worked on at the same moment', () => {
  it('are ordered by title without regard to case ("algebra" before "Biology")', async () => {
    const tied = await openMigratedMemoryDatabase();
    for (const [id, title] of [['t-b', 'Biology'], ['t-a', 'algebra']]) {
      await insertTopic(tied, buildTopic({ id, title }));
      await insertExamWithFirstAttempt(tied, buildExam({ id: `ex-${id}`, topicId: id }), buildAttempt({ id: `at-${id}`, examId: `ex-${id}`, chargeId: `c-${id}`, status: 'finished', finishedAt: 5_000, score: 1, totalPoints: 2 }), []);
    }
    expect((await listWeakSpotsTopicMenu(tied)).topics.map((topic) => topic.title)).toEqual(['algebra', 'Biology']);
  });
});

describe('Weak spots narrow reads: query plans', () => {
  async function planOf(read: () => Promise<unknown>): Promise<string> {
    const plans = await explainReads(database, read);
    expect(plans).toHaveLength(1);
    return plans[0];
  }

  it('the menu reads finished attempts through exam_attempts(status, finished_at) and joins by primary key', async () => {
    const plan = await planOf(() => listWeakSpotsTopicMenu(database));
    expect(plan).toContain('SEARCH a USING INDEX exam_attempts__status_finished (status=?)');
    expect(plan).toMatch(/SEARCH e USING INDEX sqlite_autoindex_exams_\d \(id=\?\)/);
    expect(plan).not.toMatch(FULL_TABLE_SCAN);
  });

  it('the All window walks exam_attempts(status, finished_at) newest first, with no full scan', async () => {
    const plan = await planOf(() => listWeakSpotsWindow(database, null, WEAK_SPOTS_WINDOW));
    expect(plan).toContain('SEARCH a USING INDEX exam_attempts__status_finished (status=?)');
    expect(plan).not.toMatch(FULL_TABLE_SCAN);
  });

  it('a topic window starts from exams(topic_id) and reaches attempts by exam, never a full scan', async () => {
    const plan = await planOf(() => listWeakSpotsWindow(database, 't-alg', WEAK_SPOTS_WINDOW));
    expect(plan).toMatch(/exams__topic_id \(topic_id=\?\)|exam_attempts__status_finished \(status=\?\)/);
    expect(plan).not.toMatch(FULL_TABLE_SCAN);
  });

  it('the items are found by attempt_questions(attempt_id, position) and attempt_answers(attempt_question_id)', async () => {
    const window = await listWeakSpotsWindow(database, null, WEAK_SPOTS_WINDOW);
    const plan = await planOf(() => listWeakSpotsJudgedItems(database, window.map((entry) => entry.id)));
    expect(plan).toMatch(/SEARCH q USING INDEX sqlite_autoindex_attempt_questions_\d \(attempt_id=\?\)/);
    expect(plan).toMatch(/SEARCH g USING INDEX sqlite_autoindex_attempt_answers_\d \(attempt_question_id=\?\)/);
    expect(plan).not.toMatch(FULL_TABLE_SCAN);
  });
});
