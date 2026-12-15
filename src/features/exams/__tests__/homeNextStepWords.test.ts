import { describe, expect, it } from 'vitest';
import type { UpNextAttempt } from '@/db/repositories/attempts';
import { describeNextStep } from '../homeNextStepText';
import { buildProgressStripInput, describeProgressStrip } from '../homeProgressStripText';

const exam = (status: UpNextAttempt['status'], itemCount = 30): UpNextAttempt => ({ attemptId: 'a1', examId: 'e1', examName: 'Drill', itemCount, status, scheduledAt: null });

describe('the Next step card words (copy: home.next)', () => {
  it('row 1 and 2: Continue and Start, with the exam and its items', () => {
    expect(describeNextStep({ kind: 'exam', upNext: exam('in_progress') })).toMatchObject({ eyebrow: 'IN PROGRESS', title: 'Drill · 30 items', button: 'Continue', accessibilityLabel: 'In progress: Drill, 30 items. Continue.' });
    expect(describeNextStep({ kind: 'exam', upNext: exam('ready', 1) })).toMatchObject({ eyebrow: 'READY TO START', title: 'Drill · 1 item', button: 'Start', accessibilityLabel: 'Ready to start: Drill, 1 item. Start.' });
  });

  it('rows 4 to 6', () => {
    expect(describeNextStep({ kind: 'firstTopic' })).toMatchObject({ eyebrow: 'YOUR FIRST STEP', title: 'Make a topic. It is free.', button: 'New topic' });
    expect(describeNextStep({ kind: 'addQuestions', topicId: 't', topicTitle: 'Numerical' })).toMatchObject({ eyebrow: 'ADD QUESTIONS', title: 'Numerical has no questions yet', button: 'Open' });
    expect(describeNextStep({ kind: 'newExam', topicId: 't', topicTitle: 'Numerical', itemCount: 12 })).toMatchObject({
      eyebrow: 'NEXT STEP',
      title: 'New exam from Numerical · 12 items',
      button: 'New exam',
      accessibilityLabel: 'Next step: new exam from Numerical, 12 items. New exam.',
    });
  });
});

describe('the Home progress strip words (copy: home.strip)', () => {
  const base = { todayCount: 12, isExamsReadFailed: false, streak: null };

  it('shows the last score with its percent, rounded half up', () => {
    expect(describeProgressStrip({ ...base, lastExam: { lastScore: 24, lastTotalPoints: 30 } })).toEqual({
      title: 'Today · 12 items',
      subtitle: 'Last score 24/30 (80%)',
      accessibilityLabel: 'Today 12 items. Last score 24 out of 30, 80 percent.',
    });
    expect(describeProgressStrip({ ...base, lastExam: { lastScore: 29, lastTotalPoints: 200 } }).subtitle).toBe('Last score 29/200 (15%)');
  });

  it('shows the score only when the total is 0, and says so with no finished exam', () => {
    expect(describeProgressStrip({ ...base, lastExam: { lastScore: 3, lastTotalPoints: 0 } }).subtitle).toBe('Last score 3');
    expect(describeProgressStrip({ ...base, lastExam: null }).subtitle).toBe('No exam finished yet');
  });

  it('shows no subtitle when the exams read failed, and the streak in place of the score when one is shown', () => {
    expect(describeProgressStrip({ ...base, lastExam: null, isExamsReadFailed: true }).subtitle).toBeNull();
    expect(describeProgressStrip({ ...base, todayCount: 1, lastExam: { lastScore: 1, lastTotalPoints: 2 }, streak: 4 })).toMatchObject({ title: 'Today · 1 item', subtitle: '4-day streak' });
  });

  it('takes the streak only with a daily goal, Show streak on and a streak of at least 1', () => {
    const reviewing = { status: 'ready' as const, exams: [{ lastScore: 1, lastTotalPoints: 2 }] };
    expect(buildProgressStripInput({ count: 2, streak: 3, settings: { dailyGoal: 10, isStreakShown: true } }, reviewing).streak).toBe(3);
    expect(buildProgressStripInput({ count: 2, streak: 3, settings: { dailyGoal: null, isStreakShown: true } }, reviewing).streak).toBeNull();
    expect(buildProgressStripInput({ count: 2, streak: 0, settings: { dailyGoal: 10, isStreakShown: true } }, reviewing).streak).toBeNull();
  });
});
