import { manilaParts } from '@/lib/manilaDay';

export type AgeBand = 'under_11' | 'eleven_to_twelve' | 'thirteen_plus';

/**
 * The age rule, the same one reviewer-api's `DeclaredAgeRule` holds. Only the month and year are known, so a person is
 * never treated as older than they could be: they reach age N on the 1st day of the month after their birth month,
 * counting from the year `birthYear + N` (a December birth reaches N on 1 January of `birthYear + N + 1`).
 *
 * `nowMs` is the server's time (`serverNow()`), read on Manila's calendar: never the phone's clock or zone.
 */
function hasReached(age: number, birthYear: number, birthMonth: number, nowMs: number): boolean {
  const now = manilaParts(nowMs);
  const monthsSinceBirthMonth = now.year * 12 + now.month - (birthYear * 12 + birthMonth);
  return monthsSinceBirthMonth >= age * 12 + 1;
}

export function bandOn(birthYear: number, birthMonth: number, nowMs: number): AgeBand {
  if (!hasReached(11, birthYear, birthMonth, nowMs)) return 'under_11';
  return hasReached(13, birthYear, birthMonth, nowMs) ? 'thirteen_plus' : 'eleven_to_twelve';
}
