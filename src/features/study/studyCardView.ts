import { countDaysUntil } from './studyCalendar';
import type { LocalDay, StudySettings } from './studyTypes';
import { describeCountdown, describeStreak, type DayFormats } from './studyWording';

/** What Home's Study goals card shows, worked out from the saved settings and today's numbers. */

export type StudyCardInput = {
  settings: Pick<StudySettings, 'examDate' | 'dailyGoal' | 'isStreakShown'>;
  today: LocalDay;
  /** Exam items finished plus cards marked today. */
  count: number;
  streak: number;
};

export type CountdownView = { kind: 'days' | 'tomorrow' | 'today'; title: string; subtitle: string; carryOverText: string | null };
export type PassedView = { kind: 'passed'; text: string };
export type GoalView = { count: number; goal: number; isMet: boolean; progress: number; streak: number | null; carryOverText: string | null };

export type StudyCardView = {
  exam: CountdownView | PassedView | null;
  goal: GoalView | null;
  /** The whole status card read as one element; null when only the passed-date note is shown (it reads itself). */
  accessibilityLabel: string | null;
};

const CARRY_OVER = 'Study today to keep it going';

/** Null when neither an exam date nor a goal is set: Home shows no card. */
export function buildStudyCardView(input: StudyCardInput, formats: DayFormats): StudyCardView | null {
  const { examDate, dailyGoal, isStreakShown } = input.settings;
  if (examDate === null && dailyGoal === null) return null;

  const streakText = isStreakShown && input.streak >= 1 ? describeStreak(input.streak) : null;
  // The streak came from yesterday and nothing is counted yet today.
  const carryOverText = streakText && input.count === 0 ? CARRY_OVER : null;
  const spokenParts: string[] = [];

  let exam: StudyCardView['exam'] = null;
  if (examDate !== null) {
    const daysLeft = countDaysUntil(examDate, input.today);
    const countdown = describeCountdown(daysLeft);
    if (countdown.kind === 'passed') {
      exam = { kind: 'passed', text: `Your exam date, ${formats.short(examDate)}, has passed.` };
    } else {
      const dateLine = `Exam · ${formats.short(examDate)}`;
      // With no goal row, the streak rides on the exam row's subtitle.
      const showsStreak = dailyGoal === null && streakText !== null;
      exam = {
        kind: countdown.kind,
        title: countdown.title,
        subtitle: showsStreak ? `${dateLine} · ${streakText}` : dateLine,
        carryOverText: showsStreak ? carryOverText : null,
      };
      spokenParts.push(countdown.kind === 'days' ? `${countdown.title}, exam ${formats.long(examDate)}.` : `${countdown.title}, ${formats.long(examDate)}.`);
    }
  }

  let goal: GoalView | null = null;
  if (dailyGoal !== null) {
    const isMet = input.count >= dailyGoal;
    goal = { count: input.count, goal: dailyGoal, isMet, progress: Math.min(1, input.count / dailyGoal), streak: streakText ? input.streak : null, carryOverText };
    spokenParts.push(`${input.count} of ${dailyGoal} questions today.`);
    if (isMet) spokenParts.push('Goal met.');
  }
  if (streakText && (goal !== null || exam?.kind !== 'passed')) spokenParts.push(`${streakText}.`);
  if (carryOverText && (goal !== null || exam?.kind !== 'passed')) spokenParts.push(`${carryOverText}.`);

  const isOnlyPassedNote = exam?.kind === 'passed' && goal === null;
  return { exam, goal, accessibilityLabel: isOnlyPassedNote ? null : ['Study goals.', ...spokenParts].join(' ') };
}
