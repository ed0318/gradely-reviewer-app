import type { LocalDay, StudyDay } from './studyTypes';

/**
 * Calendar-day math on 'YYYY-MM-DD' strings. Days are counted as whole
 * numbers (never milliseconds divided by 86 400 000), so a daylight-saving
 * change, a time zone change or a month end cannot move a result by a day.
 */

export const MIN_DAILY_GOAL = 1;
export const MAX_DAILY_GOAL = 500;

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function daysInMonth(year: number, month: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function splitDay(day: string): { year: number; month: number; date: number } | null {
  const match = DAY_PATTERN.exec(day);
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1 || month < 1 || month > 12 || date < 1 || date > daysInMonth(year, month)) return null;
  return { year, month, date };
}

/** Whether the text is a real calendar day in the 'YYYY-MM-DD' form (2026-02-30 is not). */
export function isLocalDay(value: unknown): value is LocalDay {
  return typeof value === 'string' && splitDay(value) !== null;
}

/** Days since 1970-01-01 (proleptic Gregorian civil calendar, integer math only). */
function toDayNumber(day: LocalDay): number {
  const parts = splitDay(day);
  if (!parts) throw new RangeError(`Not a day: ${day}`);
  const year = parts.month <= 2 ? parts.year - 1 : parts.year;
  const era = Math.floor(year / 400);
  const yearOfEra = year - era * 400;
  const dayOfYear = Math.floor((153 * (parts.month + (parts.month > 2 ? -3 : 9)) + 2) / 5) + parts.date - 1;
  const dayOfEra = yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

function fromDayNumber(dayNumber: number): LocalDay {
  const shifted = dayNumber + 719468;
  const era = Math.floor(shifted / 146097);
  const dayOfEra = shifted - era * 146097;
  const yearOfEra = Math.floor((dayOfEra - Math.floor(dayOfEra / 1460) + Math.floor(dayOfEra / 36524) - Math.floor(dayOfEra / 146096)) / 365);
  const dayOfYear = dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const monthIndex = Math.floor((5 * dayOfYear + 2) / 153);
  const date = dayOfYear - Math.floor((153 * monthIndex + 2) / 5) + 1;
  const month = monthIndex < 10 ? monthIndex + 3 : monthIndex - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
}

/** The phone's calendar day at that moment, in the phone's current time zone. */
export function toLocalDay(epochMs: number): LocalDay {
  const moment = new Date(epochMs);
  const year = String(moment.getFullYear()).padStart(4, '0');
  const month = String(moment.getMonth() + 1).padStart(2, '0');
  const date = String(moment.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

/** The day before. */
export function previousDay(day: LocalDay): LocalDay {
  return fromDayNumber(toDayNumber(day) - 1);
}

/**
 * Calendar days from `today` to `examDate`: 0 on the day itself, negative once
 * it has passed. Throws a RangeError for text that is not a day; every stored
 * value is checked on read, so only a caller bug reaches that.
 */
export function countDaysUntil(examDate: LocalDay, today: LocalDay): number {
  return toDayNumber(examDate) - toDayNumber(today);
}

export function countQuestionsOn(days: Readonly<Record<LocalDay, StudyDay>>, day: LocalDay): number {
  const entry = days[day];
  return entry ? entry.examItems + entry.cards : 0;
}

/**
 * Consecutive days with at least one counted question, ending today, or ending
 * yesterday while today has none yet. Meeting the goal is not needed.
 */
export function computeStreak(days: Readonly<Record<LocalDay, StudyDay>>, today: LocalDay): number {
  let cursor = countQuestionsOn(days, today) > 0 ? today : previousDay(today);
  let streak = 0;
  while (countQuestionsOn(days, cursor) > 0) {
    streak += 1;
    cursor = previousDay(cursor);
  }
  return streak;
}

export type DailyGoalParse = { goal: number } | { error: 'not_a_number' | 'out_of_range' };

/** The daily goal typed by hand: a whole number from 1 to 500. */
export function parseDailyGoal(text: string): DailyGoalParse {
  const trimmed = text.trim();
  if (!/^-?\d+$/.test(trimmed)) return { error: 'not_a_number' };
  const goal = Number(trimmed);
  if (!Number.isSafeInteger(goal) || goal < MIN_DAILY_GOAL || goal > MAX_DAILY_GOAL) return { error: 'out_of_range' };
  return { goal };
}
