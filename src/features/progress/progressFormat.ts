import { formatClock, formatScorePoints, fractionToPercent } from '@/features/exams/formatExam';
import { manilaParts } from '@/lib/manilaDay';

/** Words and numbers for the Progress tab. Pure, so they are tested. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 0.8667 -> 87. Null (no attempt had points) stays null. */
export function toPercent(fraction: number | null): number | null {
  return fraction === null ? null : fractionToPercent(fraction);
}

/** "87%", or "–" when there is nothing to show. */
export function formatPercentOrDash(fraction: number | null): string {
  const percent = toPercent(fraction);
  return percent === null ? '–' : `${percent}%`;
}

/** "Nov 22", with the year ("Nov 22, 2025") when it is not this year's. Manila time. */
export function formatAttemptDate(finishedAt: number, now: number): string {
  const { year, month, day } = manilaParts(finishedAt);
  const text = `${MONTHS[month - 1]} ${day}`;
  return year === manilaParts(now).year ? text : `${text}, ${year}`;
}

/** "24/30", points as they were scored. */
export function formatAttemptScore(score: number, totalPoints: number): string {
  return `${formatScorePoints(score)}/${formatScorePoints(totalPoints)}`;
}

/** "12:34" for the time an attempt took. */
export function formatAttemptTime(elapsedSeconds: number): string {
  return formatClock(elapsedSeconds);
}

/** "14 Dec". Manila time. */
export function formatDayMonth(epochMs: number): string {
  const { month, day } = manilaParts(epochMs);
  return `${day} ${MONTHS[month - 1]}`;
}
