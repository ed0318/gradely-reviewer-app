import { describe, expect, it } from 'vitest';
import { buildStudyCardView, type StudyCardInput } from '../studyCardView';

const FORMATS = { short: (day: string) => `short ${day}`, long: (day: string) => `long ${day}` };
const TODAY = '2027-01-04';

function input(overrides: Partial<StudyCardInput['settings']> = {}, numbers: { count?: number; streak?: number } = {}): StudyCardInput {
  return {
    settings: { examDate: null, dailyGoal: null, isStreakShown: true, ...overrides },
    today: TODAY,
    count: numbers.count ?? 0,
    streak: numbers.streak ?? 0,
  };
}

describe('Home study card view', () => {
  it('is null with no date and no goal, even with a streak (no card, no prompt)', () => {
    expect(buildStudyCardView(input({}, { count: 5, streak: 3 }), FORMATS)).toBeNull();
  });

  it('shows a countdown with the date line and a spoken label (date only)', () => {
    const view = buildStudyCardView(input({ examDate: '2027-02-15' }), FORMATS);
    expect(view?.exam).toEqual({ kind: 'days', title: '42 days left', subtitle: 'Exam · short 2027-02-15', carryOverText: null });
    expect(view?.goal).toBeNull();
    expect(view?.accessibilityLabel).toBe('Study goals. 42 days left, exam long 2027-02-15.');
  });

  it('uses the tomorrow and exam day wordings', () => {
    expect(buildStudyCardView(input({ examDate: '2027-01-05' }), FORMATS)?.exam).toMatchObject({ kind: 'tomorrow', title: 'Exam is tomorrow' });
    const today = buildStudyCardView(input({ examDate: TODAY }), FORMATS);
    expect(today?.exam).toMatchObject({ kind: 'today', title: 'Exam day' });
    expect(today?.accessibilityLabel).toBe('Study goals. Exam day, long 2027-01-04.');
  });

  it('turns a passed date into a note and keeps it until the student clears it', () => {
    const view = buildStudyCardView(input({ examDate: '2027-01-03' }), FORMATS);
    expect(view?.exam).toEqual({ kind: 'passed', text: 'Your exam date, short 2027-01-03, has passed.' });
    // The note reads itself, so there is no status element for a date-only card.
    expect(view?.accessibilityLabel).toBeNull();
  });

  it('shows the goal with its count and the whole sentence read aloud', () => {
    const view = buildStudyCardView(input({ examDate: '2027-02-15', dailyGoal: 20 }, { count: 12, streak: 5 }), FORMATS);
    expect(view?.goal).toEqual({ count: 12, goal: 20, isMet: false, progress: 0.6, streak: 5, carryOverText: null });
    expect(view?.accessibilityLabel).toBe('Study goals. 42 days left, exam long 2027-02-15. 12 of 20 questions today. 5-day streak.');
  });

  it('says Goal met at the goal, and still reads 27 of 20 over it, with a full bar', () => {
    const met = buildStudyCardView(input({ dailyGoal: 20 }, { count: 20 }), FORMATS);
    expect(met?.goal).toMatchObject({ isMet: true, progress: 1 });
    const over = buildStudyCardView(input({ dailyGoal: 20 }, { count: 27 }), FORMATS);
    expect(over?.goal).toMatchObject({ count: 27, goal: 20, isMet: true, progress: 1 });
    expect(over?.accessibilityLabel).toBe('Study goals. 27 of 20 questions today. Goal met.');
  });

  it('shows the streak with the goal, and the carry-over line while today has none yet', () => {
    const view = buildStudyCardView(input({ dailyGoal: 20 }, { count: 0, streak: 4 }), FORMATS);
    expect(view?.goal).toMatchObject({ streak: 4, carryOverText: 'Study today to keep it going' });
    expect(view?.accessibilityLabel).toBe('Study goals. 0 of 20 questions today. 4-day streak. Study today to keep it going.');
  });

  it('hides the streak when the switch is off or the streak is 0, and says nothing about carry-over', () => {
    expect(buildStudyCardView(input({ dailyGoal: 20, isStreakShown: false }, { streak: 4 }), FORMATS)?.goal).toMatchObject({ streak: null, carryOverText: null });
    expect(buildStudyCardView(input({ dailyGoal: 20 }, { streak: 0 }), FORMATS)?.goal).toMatchObject({ streak: null, carryOverText: null });
  });

  it('puts the streak on the exam subtitle when there is a date but no goal', () => {
    const view = buildStudyCardView(input({ examDate: '2027-02-15' }, { count: 0, streak: 3 }), FORMATS);
    expect(view?.exam).toMatchObject({ subtitle: 'Exam · short 2027-02-15 · 3-day streak', carryOverText: 'Study today to keep it going' });
    expect(view?.goal).toBeNull();
  });

  it('keeps a goal row beside a passed-date note, and reads only the goal part', () => {
    const view = buildStudyCardView(input({ examDate: '2027-01-03', dailyGoal: 10 }, { count: 2 }), FORMATS);
    expect(view?.exam?.kind).toBe('passed');
    expect(view?.accessibilityLabel).toBe('Study goals. 2 of 10 questions today.');
  });

  it('does not show a streak anywhere for a passed date with no goal', () => {
    const view = buildStudyCardView(input({ examDate: '2027-01-03' }, { count: 1, streak: 6 }), FORMATS);
    expect(view?.accessibilityLabel).toBeNull();
    expect(view?.goal).toBeNull();
  });
});
