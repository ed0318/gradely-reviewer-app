import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import { saveAttemptAnswer } from '@/db/repositories/attempts';
import { insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { deleteTopic, insertTopic } from '@/db/repositories/topics';
import { buildAttempt, buildExam, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { buildWeakSpots, WEAK_SPOTS_WINDOW } from '../weakSpots';
import { ALL_TOPICS, selectWeakSpotsWindow } from '../weakSpotsTopicFilter';

let database: TestDatabase;
vi.mock('@/lib/ids', () => ({ createId: () => 'unused' }));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => database), queueWrite: vi.fn() }));

const { loadWeakSpotsContent: readContent, loadWeakSpotsIndex } = await import('../actions');

/** The index, then the content of the window a choice looks at: what the hook does. */
async function loadWeakSpotsContent(signal: AbortSignal, choice: string = ALL_TOPICS) {
  const index = await loadWeakSpotsIndex(signal);
  return readContent(selectWeakSpotsWindow(index, choice), signal);
}

const ATTEMPT_COUNT = 35;
const ITEMS_PER_ATTEMPT = 100;
const TOPIC_COUNT = 5;

function buildQuestions(attemptId: string): AttemptQuestion[] {
  return Array.from({ length: ITEMS_PER_ATTEMPT }, (_, index) => ({
    id: `${attemptId}-q${index}`,
    attemptId,
    position: index + 1,
    type: index % 4 === 0 ? 'multiple' : index % 4 === 1 ? 'truefalse' : index % 4 === 2 ? 'identification' : 'essay',
    question: `Question ${index % 40}`,
    point: 1,
    answer: index % 4 === 1 ? 'true' : index % 4 === 2 ? 'Mitochondrion' : index % 4 === 3 ? 'Guide' : null,
    choices: index % 4 === 0 ? [{ choiceText: 'Right', isCorrect: true }, { choiceText: 'Wrong', isCorrect: false }] : null,
  }));
}

/** Every third item is answered wrong; the rest are right, and an essay is marked. */
function buildAnswers(questions: AttemptQuestion[]): AttemptAnswer[] {
  return questions.map((question, index) => {
    const isMissed = index % 3 === 0;
    const given = { multiple: isMissed ? '1' : '0', truefalse: isMissed ? 'false' : 'true', identification: isMissed ? 'Ribosome' : 'Mitochondrion', essay: 'Text' }[question.type];
    return { id: `${question.id}-a`, attemptQuestionId: question.id, givenAnswer: given, isCorrect: question.type === 'essay' ? !isMissed : null, isFlagged: false };
  });
}

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  for (let topic = 0; topic < TOPIC_COUNT; topic += 1) await insertTopic(database, buildTopic({ id: `topic-${topic}`, title: `Topic ${topic}` }));
  for (let index = 0; index < ATTEMPT_COUNT; index += 1) {
    const attemptId = `attempt-${index}`;
    const questions = buildQuestions(attemptId);
    await insertExamWithFirstAttempt(
      database,
      buildExam({ id: `exam-${index}`, topicId: `topic-${index % TOPIC_COUNT}`, name: `Exam ${index}` }),
      buildAttempt({ id: attemptId, examId: `exam-${index}`, chargeId: `charge-${index}`, status: 'finished', finishedAt: 1_000 + index, score: 60, totalPoints: 100 }),
      questions,
    );
    for (const answer of buildAnswers(questions)) await saveAttemptAnswer(database, answer);
  }
});

describe('loadWeakSpotsContent', () => {
  it('reads the newest 30 finished attempts with their questions, answers and topic titles', async () => {
    const contents = await loadWeakSpotsContent(new AbortController().signal);
    expect(contents).toHaveLength(WEAK_SPOTS_WINDOW);
    expect(contents[0].attempt.id).toBe('attempt-34');
    expect(contents[WEAK_SPOTS_WINDOW - 1].attempt.id).toBe('attempt-5');
    expect(contents[0]).toMatchObject({ topicTitle: 'Topic 4', attempt: { examName: 'Exam 34', topicId: 'topic-4' } });
    expect(contents[0].questions).toHaveLength(ITEMS_PER_ATTEMPT);
    expect(contents[0].answers).toHaveLength(ITEMS_PER_ATTEMPT);
  });

  it('gives a deleted topic no title, so its attempts fall out of the trends only', async () => {
    await deleteTopic(database, 'topic-4');
    const contents = await loadWeakSpotsContent(new AbortController().signal);
    expect(contents[0]).toMatchObject({ topicTitle: null, attempt: { topicId: null } });
    const weakSpots = buildWeakSpots(contents);
    expect(weakSpots.topics.map((trend) => trend.topicId).sort()).toEqual(['topic-0', 'topic-1', 'topic-2', 'topic-3']);
    expect(weakSpots.attemptCount).toBe(WEAK_SPOTS_WINDOW);
  });

  it('stops reading when it is aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await loadWeakSpotsContent(controller.signal)).toEqual([]);
  });

  it('stops between attempts when it is aborted part way, keeping what it read', async () => {
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    const controller = new AbortController();
    const reading = readContent(selectWeakSpotsWindow(index, ALL_TOPICS), controller.signal);
    controller.abort();
    expect((await reading).length).toBeLessThan(WEAK_SPOTS_WINDOW);
  });

  it('reads the attempts of one topic, newest first, when a topic is chosen', async () => {
    const contents = await loadWeakSpotsContent(new AbortController().signal, 'topic-1');
    expect(contents.map((content) => content.attempt.id)).toEqual(['attempt-31', 'attempt-26', 'attempt-21', 'attempt-16', 'attempt-11', 'attempt-6', 'attempt-1']);
    expect(contents.every((content) => content.topicTitle === 'Topic 1')).toBe(true);
  });

  it('indexes every finished attempt, newest first, with the topic titles', async () => {
    const index = await loadWeakSpotsIndex(new AbortController().signal);
    expect(index).toHaveLength(ATTEMPT_COUNT);
    expect(index[0]).toMatchObject({ topicTitle: 'Topic 4', attempt: { id: 'attempt-34' } });
  });

  it('builds 30 attempts of 100 items cheaply', async () => {
    const contents = await loadWeakSpotsContent(new AbortController().signal);
    const startedAt = performance.now();
    const weakSpots = buildWeakSpots(contents);
    // About 5 ms on a laptop: the work is the 62 reads, not the counting. The bound is loose on purpose.
    expect(performance.now() - startedAt).toBeLessThan(250);
    expect(weakSpots.mostMissed).toHaveLength(10);
    expect(weakSpots.missedItemCount).toBeGreaterThan(0);
  });
});
