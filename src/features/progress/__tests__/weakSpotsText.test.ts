import { describe, expect, it } from 'vitest';
import type { MostMissedQuestion, TopicTrend } from '../weakSpots';
import {
  describeRetake,
  describeTopicRow,
  describeTrend,
  describeTypeRow,
  describeMissedRow,
  describeSummaryTopic,
  describeSummaryType,
  formatCleanBody,
  formatGroupMeta,
  formatMissedPreview,
  formatRetakeLabel,
  formatRetakePrice,
  formatRowMeta,
  formatSummaryFrom,
  formatTopicsPreview,
  formatTypeCount,
  formatTypesPreview,
  formatScopeLine,
} from '../weakSpotsText';

const TREND: TopicTrend = { topicId: 't', title: 'Algebra basics', percents: [74, 62], latestPercent: 62, firstPercent: 74, tryCount: 2 };
const missed = (overrides: Partial<MostMissedQuestion> = {}): MostMissedQuestion => ({
  key: 'k',
  questionText: 'What is the slope?',
  type: 'multiple',
  topicTitle: 'Algebra basics',
  examName: 'Quiz 2',
  examId: 'exam-2',
  missedCount: 3,
  seenCount: 4,
  lastMissedAt: 1,
  retake: { sourceAttemptId: 'a', itemCount: 5, costUnits: 5 },
  ...overrides,
});

describe('weak spots text', () => {
  it('says the view covers all exams, and how many tries it looks at', () => {
    expect(formatScopeLine(0)).toBe('From all your exams · 0 attempts');
    expect(formatScopeLine(1)).toBe('From all your exams · 1 attempt');
    expect(formatScopeLine(29)).toBe('From all your exams · 29 attempts');
    expect(formatScopeLine(30)).toBe('From all your exams · last 30 attempts');
    expect(formatScopeLine(31)).toBe('From all your exams · last 30 attempts');
  });

  it('names the topic in the scope line, with "last 30" only from 30 attempts', () => {
    expect(formatScopeLine(1, 'Geometry')).toBe('From Geometry · 1 attempt');
    expect(formatScopeLine(4, 'Geometry')).toBe('From Geometry · 4 attempts');
    expect(formatScopeLine(29, 'Geometry')).toBe('From Geometry · 29 attempts');
    expect(formatScopeLine(30, 'Geometry')).toBe('From Geometry · last 30 attempts');
    expect(formatScopeLine(31, 'Geometry')).toBe('From Geometry · last 30 attempts');
  });

  it('words the nothing-missed body by how many attempts it holds, as attempts (not exams)', () => {
    expect(formatCleanBody(31)).toBe('You have not missed a question in your last 30 attempts.');
    expect(formatCleanBody(30)).toBe('You have not missed a question in your last 30 attempts.');
    expect(formatCleanBody(12)).toBe('You have not missed a question in your 12 attempts.');
    expect(formatCleanBody(1)).toBe('You have not missed a question in your only attempt.');
  });

  it('names the topic in the nothing-missed body: 30, from 2 to 29, and only one', () => {
    expect(formatCleanBody(30, 'Geometry')).toBe('You have not missed a question in your last 30 attempts in Geometry.');
    expect(formatCleanBody(12, 'Geometry')).toBe('You have not missed a question in your 12 attempts in Geometry.');
    expect(formatCleanBody(2, 'Geometry')).toBe('You have not missed a question in your 2 attempts in Geometry.');
    expect(formatCleanBody(1, 'Geometry')).toBe('You have not missed a question in your only attempt in Geometry.');
  });

  it('says down, up, same and single against the first try, in words and as spoken', () => {
    expect(describeTrend(TREND)).toEqual({ line: 'Down from 74%', spoken: 'down from 74 percent' });
    expect(describeTrend({ ...TREND, latestPercent: 80 })).toEqual({ line: 'Up from 74%', spoken: 'up from 74 percent' });
    expect(describeTrend({ ...TREND, latestPercent: 74 })).toEqual({ line: 'Same as the first try', spoken: 'same as the first try' });
    expect(describeTrend({ ...TREND, tryCount: 1, latestPercent: 74 })).toEqual({ line: 'Only one try so far', spoken: 'only one try so far' });
  });

  it('reads a topic row as the spec example does', () => {
    expect(describeTopicRow(TREND)).toBe('Algebra basics, latest 62 percent, down from 74 percent. Opens the topic.');
  });

  it('reads a type row', () => {
    const row = { type: 'truefalse', missed: 7, judged: 20, missPercent: 35 } as const;
    expect(formatTypeCount(row)).toBe('7 of 20 missed');
    expect(describeTypeRow(row)).toBe('True or false, 35 percent missed, 7 of 20');
  });

  it('previews each fold in one short line, singular and plural', () => {
    expect(formatTopicsPreview(6)).toBe('6 topics, weakest first');
    expect(formatTopicsPreview(1)).toBe('1 topic, weakest first');
    expect(formatTypesPreview(3)).toBe('3 types, most missed first');
    expect(formatTypesPreview(1)).toBe('1 type, most missed first');
    expect(formatMissedPreview(10, 3)).toBe('10 questions in 3 exams');
    expect(formatMissedPreview(4, 1)).toBe('4 questions in 1 exam');
    expect(formatMissedPreview(1, 1)).toBe('1 question in 1 exam');
  });

  it('says the summary facts as spoken', () => {
    expect(describeSummaryTopic(TREND)).toBe('Weakest topic: Algebra basics, latest 62 percent');
    expect(describeSummaryType({ type: 'truefalse', missed: 7, judged: 20, missPercent: 35 })).toBe(
      'Question type missed most: True or false, 35 percent missed, 7 of 20',
    );
  });

  it('names the exam and day under the summary button', () => {
    const group = { examName: 'Quiz 2', finishedAt: new Date(2026, 11, 5, 9).getTime() };
    expect(formatSummaryFrom(group, new Date(2026, 11, 9).getTime())).toBe('From Quiz 2, taken Dec 5. It has the question you miss most.');
    expect(formatSummaryFrom(group, new Date(2027, 0, 9).getTime())).toBe('From Quiz 2, taken Dec 5, 2026. It has the question you miss most.');
  });

  it('words an exam group header, with or without its topic', () => {
    const now = new Date(2026, 11, 9).getTime();
    const finishedAt = new Date(2026, 11, 5, 9).getTime();
    expect(formatGroupMeta({ topicTitle: 'Algebra basics', finishedAt }, now)).toBe('Algebra basics · taken Dec 5');
    expect(formatGroupMeta({ topicTitle: null, finishedAt }, now)).toBe('Taken Dec 5');
  });

  it('words a most-missed row, with "time" for exactly one', () => {
    expect(formatRowMeta(missed())).toBe('Missed 3 of 4 times · Multiple choice');
    expect(formatRowMeta(missed({ missedCount: 1, seenCount: 1, type: 'essay' }))).toBe('Missed 1 of 1 time · Essay');
    expect(describeMissedRow(missed())).toBe('What is the slope?. Missed 3 of 4 times. Multiple choice.');
    expect(describeMissedRow(missed({ missedCount: 1, seenCount: 1 }))).toBe('What is the slope?. Missed 1 of 1 time. Multiple choice.');
  });

  it('words the retake with the same singular rule as Results', () => {
    expect(formatRetakeLabel(missed())).toBe('Retake the 5 I missed');
    expect(formatRetakeLabel(missed({ retake: { sourceAttemptId: 'a', itemCount: 1, costUnits: 1 } }))).toBe('Retake the 1 I missed');
    expect(describeRetake(missed())).toBe('Retake the 5 I missed in Quiz 2, 1.25 points');
    expect(formatRetakePrice(missed({ retake: { sourceAttemptId: 'a', itemCount: 4, costUnits: 4 } }))).toBe('1 point');
    expect(formatRetakePrice(missed({ retake: { sourceAttemptId: 'a', itemCount: 3, costUnits: 3 } }))).toBe('0.75 points');
  });
});
