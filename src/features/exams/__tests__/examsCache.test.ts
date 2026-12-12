import { describe, expect, it } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';
import type { FeedData } from '@/lib/query';
import { markEssayInResults, removeExamFromList, type ResultsData } from '../cache';

const row = (id: string): ExamListItem => ({ id, topicId: null, name: id, itemCount: 5, shuffleQuestions: false, shuffleChoices: false, createdAt: 1, attemptCount: 1, latestStatus: 'finished', latestScore: 1, latestTotalPoints: 2 });
const feed = (count: number, hasMore: boolean): FeedData<ExamListItem> => ({ rows: Array.from({ length: count }, (_, index) => row(`e${index}`)), hasMore });
const KEY = ['exams', 'list'] as const;

describe('removeExamFromList', () => {
  it('drops the row from a first page and from a feed filled to 120 rows, whatever the page size', () => {
    for (const held of [feed(10, true), feed(120, false)]) {
      const next = removeExamFromList('e3')(held, KEY) as FeedData<ExamListItem>;
      expect(next.rows).toHaveLength(held.rows.length - 1);
      expect(next.rows.some((item) => item.id === 'e3')).toBe(false);
      expect(next.rows[3].id).toBe('e4');
      expect(next.hasMore).toBe(held.hasMore);
    }
  });

  it('hands back the same feed when the exam is not among the rows held', () => {
    const held = feed(10, true);
    expect(removeExamFromList('e99')(held, KEY)).toBe(held);
  });

  it('leaves an empty feed alone', () => {
    const held = feed(0, false);
    expect(removeExamFromList('e1')(held, KEY)).toBe(held);
  });
});

describe('markEssayInResults', () => {
  const essay = (id: string, point: number): AttemptQuestion => ({ id, attemptId: 'a1', position: 1, type: 'essay', question: 'Explain', point, answer: null, choices: null });
  const answer = (questionId: string, isCorrect: boolean | null): AttemptAnswer => ({ id: `ans-${questionId}`, attemptQuestionId: questionId, givenAnswer: 'Because', isCorrect, isFlagged: false });
  const ready = (answers: AttemptAnswer[]): ResultsData => ({
    kind: 'ready',
    attempt: buildAttempt({ id: 'a1', status: 'finished', score: 0, totalPoints: 0 }),
    exam: buildExam(),
    questions: [essay('q1', 2), essay('q2', 3)],
    answers,
    previous: null,
    best: null,
    attemptCount: 1,
  });
  const key = ['exams', 'results', { attemptId: 'a1' }] as const;

  it('sets the verdict and moves the attempt score with it', () => {
    const next = markEssayInResults('q1', true)(ready([answer('q1', null), answer('q2', null)]), key);
    expect(next).toMatchObject({ answers: [{ isCorrect: true }, { isCorrect: null }], attempt: { score: 2, totalPoints: 2 } });
  });

  it('changes a verdict already given, and the score follows both ways', () => {
    const marked = markEssayInResults('q1', true)(ready([answer('q1', null), answer('q2', null)]), key) as ResultsData;
    const changed = markEssayInResults('q1', false)(marked, key);
    expect(changed).toMatchObject({ answers: [{ isCorrect: false }, { isCorrect: null }], attempt: { score: 0, totalPoints: 2 } });
  });

  it('two marks in a row both stay', () => {
    const first = markEssayInResults('q1', true)(ready([answer('q1', null), answer('q2', null)]), key) as ResultsData;
    const second = markEssayInResults('q2', false)(first, key);
    expect(second).toMatchObject({ answers: [{ isCorrect: true }, { isCorrect: false }], attempt: { score: 2, totalPoints: 5 } });
  });

  it('hands back the same value for a verdict already held, a question with no answer, and results that are not ready', () => {
    const held = ready([answer('q1', true)]);
    expect(markEssayInResults('q1', true)(held, key)).toBe(held);
    expect(markEssayInResults('q2', true)(held, key)).toBe(held);
    const missing: ResultsData = { kind: 'missing' };
    expect(markEssayInResults('q1', true)(missing, key)).toBe(missing);
  });
});
