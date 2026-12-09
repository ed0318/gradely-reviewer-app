import { describe, expect, it } from 'vitest';
import { describeCountdown, describeGoalValue, describeSavedDay, describeStreak, describeStudyGoalsSummary } from '../studyWording';

describe('countdown wording', () => {
  it('says N days left from 2 days out', () => {
    expect(describeCountdown(42)).toEqual({ kind: 'days', title: '42 days left' });
    expect(describeCountdown(2)).toEqual({ kind: 'days', title: '2 days left' });
  });

  it('has its own words for tomorrow and for the exam day', () => {
    expect(describeCountdown(1)).toEqual({ kind: 'tomorrow', title: 'Exam is tomorrow' });
    expect(describeCountdown(0)).toEqual({ kind: 'today', title: 'Exam day' });
  });

  it('is passed below zero, with no title (Home shows a note instead)', () => {
    expect(describeCountdown(-1)).toEqual({ kind: 'passed', title: null });
  });
});

describe('the live line under the date field', () => {
  it('says what Save will do', () => {
    expect(describeSavedDay(0)).toBe('That is today');
    expect(describeSavedDay(1)).toBe('That is tomorrow');
    expect(describeSavedDay(30)).toBe('30 days left');
  });
});

describe('goal value and streak', () => {
  it('reads Off, 1 question and N questions', () => {
    expect(describeGoalValue(null)).toBe('Off');
    expect(describeGoalValue(1)).toBe('1 question');
    expect(describeGoalValue(20)).toBe('20 questions');
  });

  it('reads 1-day streak', () => {
    expect(describeStreak(1)).toBe('1-day streak');
    expect(describeStreak(5)).toBe('5-day streak');
  });
});

describe('the Settings group summary', () => {
  const TODAY = '2027-01-04';
  it('is Not set with neither value', () => {
    expect(describeStudyGoalsSummary({ examDate: null, dailyGoal: null }, TODAY)).toBe('Not set');
  });

  it('joins date and goal', () => {
    expect(describeStudyGoalsSummary({ examDate: '2027-02-15', dailyGoal: 20 }, TODAY)).toBe('Exam in 42 days · Goal 20 a day');
  });

  it('reads each side alone', () => {
    expect(describeStudyGoalsSummary({ examDate: '2027-02-15', dailyGoal: null }, TODAY)).toBe('Exam in 42 days');
    expect(describeStudyGoalsSummary({ examDate: null, dailyGoal: 5 }, TODAY)).toBe('Goal 5 a day');
  });

  it('has tomorrow, today and passed wordings, with a goal after them', () => {
    expect(describeStudyGoalsSummary({ examDate: '2027-01-05', dailyGoal: 20 }, TODAY)).toBe('Exam tomorrow · Goal 20 a day');
    expect(describeStudyGoalsSummary({ examDate: '2027-01-04', dailyGoal: null }, TODAY)).toBe('Exam today');
    expect(describeStudyGoalsSummary({ examDate: '2027-01-03', dailyGoal: null }, TODAY)).toBe('Exam date passed');
  });

  it('counts across a year end', () => {
    expect(describeStudyGoalsSummary({ examDate: '2027-01-02', dailyGoal: null }, '2026-12-31')).toBe('Exam in 2 days');
  });
});
