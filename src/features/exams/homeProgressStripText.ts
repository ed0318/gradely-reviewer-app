import { describeStreak } from '@/features/study/studyWording';
import type { ReviewedExam } from '@/db/repositories/exams';
import { calculatePercent, formatScorePoints } from './formatExam';

/** The words of Home's progress strip (copy: docs/specs/reviewer-redesign.md, "Copy (Phase 1)", key prefix `home.strip`). */
export type ProgressStripWords = { title: string; subtitle: string | null; accessibilityLabel: string };

export type ProgressStripInput = {
  /** Items studied today: exam items finished plus cards marked. */
  todayCount: number;
  /** The newest finished exam (Continue reviewing's first row), when that read has answered. */
  lastExam: Pick<ReviewedExam, 'lastScore' | 'lastTotalPoints'> | null;
  /** The Continue reviewing read failed: the strip says nothing about a score (that section already shows the error). */
  isExamsReadFailed: boolean;
  /** The streak to show, or null when none is shown (needs a daily goal and Show streak on). */
  streak: number | null;
};

const countItems = (count: number) => `${count} ${count === 1 ? 'item' : 'items'}`;

export function describeProgressStrip(input: ProgressStripInput): ProgressStripWords {
  const title = `Today · ${countItems(input.todayCount)}`;
  const today = `Today ${countItems(input.todayCount)}.`;
  if (input.streak !== null) {
    const streak = describeStreak(input.streak);
    return { title, subtitle: streak, accessibilityLabel: `${today} ${streak}.` };
  }
  if (input.isExamsReadFailed) return { title, subtitle: null, accessibilityLabel: today };
  if (input.lastExam === null) return { title, subtitle: 'No exam finished yet', accessibilityLabel: `${today} No exam finished yet.` };
  const { lastScore, lastTotalPoints } = input.lastExam;
  const score = formatScorePoints(lastScore);
  if (lastTotalPoints <= 0) return { title, subtitle: `Last score ${score}`, accessibilityLabel: `${today} Last score ${score}.` };
  const total = formatScorePoints(lastTotalPoints);
  const percent = calculatePercent(lastScore, lastTotalPoints);
  return {
    title,
    subtitle: `Last score ${score}/${total} (${percent}%)`,
    accessibilityLabel: `${today} Last score ${score} out of ${total}, ${percent} percent.`,
  };
}

/** The strip's input from Home's two reads. The streak replaces the last score only with a daily goal set and Show streak on. */
export function buildProgressStripInput(
  study: { count: number; streak: number; settings: { dailyGoal: number | null; isStreakShown: boolean } },
  reviewing: { status: 'loading' | 'ready' | 'error' | 'retrying'; exams: ReadonlyArray<Pick<ReviewedExam, 'lastScore' | 'lastTotalPoints'>> },
): ProgressStripInput {
  const isStreakShown = study.settings.dailyGoal !== null && study.settings.isStreakShown && study.streak >= 1;
  return {
    todayCount: study.count,
    lastExam: reviewing.exams[0] ?? null,
    isExamsReadFailed: reviewing.status === 'error' || reviewing.status === 'retrying',
    streak: isStreakShown ? study.streak : null,
  };
}
