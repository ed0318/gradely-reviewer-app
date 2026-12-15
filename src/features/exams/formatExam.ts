import type { AttemptScore } from '@/db/repositories/attempts';
import { formatManilaDayAndClock } from '@/lib/formatManilaTime';
import { roundPoints } from './scoreAttempt';

/** Words and numbers for scores, times and schedules. Pure, so they are tested. */

/** 26 -> "26", 7.5 -> "7.5". */
export function formatScorePoints(points: number): string {
  return String(roundPoints(points));
}

/**
 * Share of points as a whole percent, rounded half up. 0 when nothing was worth points. Worked out as
 * floor((200 x score + total) / (2 x total)) in hundredths, so 29 of 200 is 15, not the 14 that 0.145 x 100 gives in floating point.
 */
export function calculatePercent(score: number, totalPoints: number): number {
  // In hundredths of a point, so a score like 0.29 or 1.13 is a whole number before it is divided.
  const hundredths = Math.round(score * 100);
  const totalHundredths = Math.round(totalPoints * 100);
  return totalHundredths > 0 ? Math.floor((200 * hundredths + totalHundredths) / (2 * totalHundredths)) : 0;
}

/**
 * A stored fraction (SQLite's best or average of score / total) as a whole percent, half up. A double like 0.145 times 100
 * is 14.499999999999998, so a hair is added before the floor; real fractions are never that close to a half without being one.
 */
export function fractionToPercent(fraction: number): number {
  return Math.floor(fraction * 100 + 0.5 + 1e-9);
}

/** 754 -> "12:34", 3725 -> "1:02:05". The ticking clock. */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}

/** 754 -> "12 min 34 s": time taken, for the results. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) return `${seconds} s`;
  return seconds % 60 === 0 ? `${minutes} min` : `${minutes} min ${seconds % 60} s`;
}

/** "+2 from last time", "same as last time", or null when there was no earlier attempt. */
export function describeScoreChange(previous: AttemptScore | null, current: AttemptScore): string | null {
  if (!previous) return null;
  if (previous.totalPoints === current.totalPoints) {
    const delta = roundPoints(current.score - previous.score);
    if (delta === 0) return 'same as last time';
    return `${delta > 0 ? '+' : '−'}${formatScorePoints(Math.abs(delta))} from last time`;
  }
  // The two had different totals (a retake of the missed ones), so compare shares.
  const delta = calculatePercent(current.score, current.totalPoints) - calculatePercent(previous.score, previous.totalPoints);
  if (delta === 0) return 'same as last time';
  return `${delta > 0 ? '+' : '−'}${Math.abs(delta)}% from last time`;
}

/** Whether this attempt beat every other one. Needs at least one other to mean anything. */
export function isBestSoFar(best: AttemptScore | null, current: AttemptScore): boolean {
  if (!best || current.totalPoints <= 0) return false;
  // Cross-multiplied, so no division is compared.
  return current.score * best.totalPoints >= best.score * current.totalPoints;
}

/** "Wed, Nov 26 · 7:00 PM". */
export function formatScheduledAt(scheduledAt: number | null): string {
  if (scheduledAt === null) return 'Not scheduled';
  return formatManilaDayAndClock(scheduledAt);
}

/** "Numerical drill · attempt 23" for the take screen's header line. */
export function describeAttemptLine(examName: string, attemptNumber: number, isShuffled: boolean): string {
  return `${examName} · attempt ${attemptNumber}${isShuffled ? ' · shuffled' : ''}`;
}
