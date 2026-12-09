import { describe, expect, it } from 'vitest';
import { groupMostMissedByRetake } from '../mostMissedGroups';
import type { MostMissedQuestion } from '../weakSpots';

const question = (key: string, sourceAttemptId: string, overrides: Partial<MostMissedQuestion> = {}): MostMissedQuestion => ({
  key,
  questionText: `Question ${key}`,
  type: 'identification',
  topicTitle: 'Algebra basics',
  examName: `Exam of ${sourceAttemptId}`,
  examId: `exam-of-${sourceAttemptId}`,
  missedCount: 2,
  seenCount: 2,
  lastMissedAt: sourceAttemptId.charCodeAt(0),
  retake: { sourceAttemptId, itemCount: 3, costUnits: 3 },
  ...overrides,
});

const keysOf = (questions: readonly MostMissedQuestion[]) => groupMostMissedByRetake(questions).map((group) => group.questions.map((item) => item.key));

describe('groupMostMissedByRetake', () => {
  it('makes one group for each source attempt, in the order its first question is ranked', () => {
    const ranked = [question('1', 'b'), question('2', 'a'), question('3', 'b'), question('4', 'c'), question('5', 'a')];
    const groups = groupMostMissedByRetake(ranked);
    expect(groups.map((group) => group.sourceAttemptId)).toEqual(['b', 'a', 'c']);
    expect(keysOf(ranked)).toEqual([['1', '3'], ['2', '5'], ['4']]);
  });

  it('carries the exam, topic, date and the shared retake of the source attempt', () => {
    const [group] = groupMostMissedByRetake([question('1', 'a', { topicTitle: null }), question('2', 'a', { topicTitle: null })]);
    expect(group).toMatchObject({
      sourceAttemptId: 'a',
      examName: 'Exam of a',
      examId: 'exam-of-a',
      topicTitle: null,
      finishedAt: 'a'.charCodeAt(0),
      retake: { sourceAttemptId: 'a', itemCount: 3, costUnits: 3 },
    });
  });

  it('puts ten questions of one exam in one group', () => {
    const ranked = Array.from({ length: 10 }, (_, index) => question(String(index), 'a'));
    expect(keysOf(ranked)).toEqual([ranked.map((item) => item.key)]);
  });

  it('keeps every group where it was when the list grows after the prefix', () => {
    const ranked = [question('1', 'b'), question('2', 'a'), question('3', 'b'), question('4', 'c'), question('5', 'a'), question('6', 'd'), question('7', 'b')];
    const prefix = groupMostMissedByRetake(ranked.slice(0, 5));
    const whole = groupMostMissedByRetake(ranked);
    expect(whole.slice(0, prefix.length).map((group) => group.sourceAttemptId)).toEqual(prefix.map((group) => group.sourceAttemptId));
    expect(whole.map((group) => group.sourceAttemptId)).toEqual(['b', 'a', 'c', 'd']);
    // The prefix groups only gain rows; the rows already there keep their order.
    for (const [index, group] of prefix.entries()) expect(whole[index].questions.slice(0, group.questions.length)).toEqual(group.questions);
  });

  it('returns no groups for no questions', () => {
    expect(groupMostMissedByRetake([])).toEqual([]);
  });
});
