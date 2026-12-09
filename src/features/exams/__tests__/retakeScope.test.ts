import { describe, expect, it } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import { buildRetakeOptions } from '../retakeOptions';
import { resolveRetakeScope } from '../retakeScope';
import { findFlaggedQuestions } from '../scoreAttempt';

const retake = (overrides: Partial<{ sourceAttemptId: string | null; onlyMissed: boolean; unitsCharged: number }> = {}) => ({
  sourceAttemptId: 'source',
  onlyMissed: false,
  unitsCharged: 10,
  ...overrides,
});

describe('resolveRetakeScope', () => {
  it('reads a first attempt, drawn from the topic, as topic', () => {
    expect(resolveRetakeScope(retake({ sourceAttemptId: null }), 10)).toBe('topic');
    expect(resolveRetakeScope(retake({ sourceAttemptId: null, onlyMissed: true }), 10)).toBe('topic');
  });

  it('reads an only-missed retake as missed, whatever it cost', () => {
    expect(resolveRetakeScope(retake({ onlyMissed: true, unitsCharged: 3 }), 10)).toBe('missed');
    expect(resolveRetakeScope(retake({ onlyMissed: true, unitsCharged: 10 }), 10)).toBe('missed');
  });

  it('reads a retake charged for every question of the source as all', () => {
    expect(resolveRetakeScope(retake({ unitsCharged: 10 }), 10)).toBe('all');
    expect(resolveRetakeScope(retake({ unitsCharged: 1 }), 1)).toBe('all');
    expect(resolveRetakeScope(retake({ unitsCharged: 100 }), 100)).toBe('all');
  });

  it('reads a retake charged for fewer questions than the source as flagged', () => {
    expect(resolveRetakeScope(retake({ unitsCharged: 4 }), 10)).toBe('flagged');
    expect(resolveRetakeScope(retake({ unitsCharged: 1 }), 10)).toBe('flagged');
    expect(resolveRetakeScope(retake({ unitsCharged: 9 }), 10)).toBe('flagged');
  });

  it('reads a source with no questions left as flagged, never as all', () => {
    expect(resolveRetakeScope(retake({ unitsCharged: 3 }), 0)).toBe('flagged');
  });
});

const question = (id: string): AttemptQuestion => ({ id, attemptId: 'a', position: 1, type: 'truefalse', question: id, point: 1, answer: 'true', choices: null });
const answer = (questionId: string, isFlagged: boolean, givenAnswer: string | null = 'true'): AttemptAnswer => ({
  id: `answer-${questionId}`,
  attemptQuestionId: questionId,
  givenAnswer,
  isCorrect: null,
  isFlagged,
});

describe('flagged questions and the flagged retake offer', () => {
  const questions = [question('a'), question('b'), question('c'), question('d')];

  it('lists flagged questions in the order asked, including ones left blank', () => {
    const answers = [answer('d', true), answer('b', true, null), answer('a', false), answer('c', false)];
    expect(findFlaggedQuestions(questions, answers).map((item) => item.id)).toEqual(['b', 'd']);
  });

  it('finds none when there are no answers', () => {
    expect(findFlaggedQuestions(questions, [])).toEqual([]);
  });

  it('offers the flagged retake with its count and cost', () => {
    const answers = [answer('a', true), answer('b', true), answer('c', false), answer('d', false)];
    expect(buildRetakeOptions(questions, answers).flagged).toEqual({ itemCount: 2, costUnits: 2 });
  });

  it('hides the flagged retake with nothing flagged', () => {
    expect(buildRetakeOptions(questions, [answer('a', false)]).flagged).toBeNull();
  });

  it('hides the flagged retake when every question is flagged', () => {
    const answers = questions.map((item) => answer(item.id, true));
    const options = buildRetakeOptions(questions, answers);
    expect(options.flagged).toBeNull();
    expect(options.shuffled).toEqual({ itemCount: 4, costUnits: 4 });
  });
});
