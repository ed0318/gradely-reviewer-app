import { countDaysUntil } from './studyCalendar';
import type { LocalDay, StudySettings } from './studyTypes';

/**
 * The words of the Study goals screens that depend on a number, from the copy
 * deck (`docs/specs/reviewer-study-tools-copy.md`). Pure: dates arrive already
 * formatted, so a test does not depend on the phone's locale.
 */

export type DayFormats = { short: (day: LocalDay) => string; long: (day: LocalDay) => string };

export type Countdown = { kind: 'days' | 'tomorrow' | 'today'; title: string } | { kind: 'passed'; title: null };

/** Home's countdown wording by the days left. */
export function describeCountdown(daysLeft: number): Countdown {
  if (daysLeft < 0) return { kind: 'passed', title: null };
  if (daysLeft === 0) return { kind: 'today', title: 'Exam day' };
  if (daysLeft === 1) return { kind: 'tomorrow', title: 'Exam is tomorrow' };
  return { kind: 'days', title: `${daysLeft} days left` };
}

/** The live line under the date field: what Save will do. */
export function describeSavedDay(daysLeft: number): string {
  if (daysLeft <= 0) return 'That is today';
  if (daysLeft === 1) return 'That is tomorrow';
  return `${daysLeft} days left`;
}

export function describeGoalValue(goal: number | null): string {
  if (goal === null) return 'Off';
  return goal === 1 ? '1 question' : `${goal} questions`;
}

function describeSummaryDate(daysLeft: number): string {
  if (daysLeft < 0) return 'Exam date passed';
  if (daysLeft === 0) return 'Exam today';
  if (daysLeft === 1) return 'Exam tomorrow';
  return `Exam in ${daysLeft} days`;
}

/** The folded Settings group's summary line. */
export function describeStudyGoalsSummary(settings: Pick<StudySettings, 'examDate' | 'dailyGoal'>, today: LocalDay): string {
  const parts: string[] = [];
  if (settings.examDate) parts.push(describeSummaryDate(countDaysUntil(settings.examDate, today)));
  if (settings.dailyGoal !== null) parts.push(`Goal ${settings.dailyGoal} a day`);
  return parts.length > 0 ? parts.join(' · ') : 'Not set';
}

export function describeStreak(streak: number): string {
  return `${streak}-day streak`;
}
