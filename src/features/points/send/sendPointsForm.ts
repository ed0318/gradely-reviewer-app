import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { isValidPublicId, normalizePublicIdText } from '@/lib/publicId';

/** The most a single send can be: the server's cap (`maxPointsPerSend`). */
export const MAX_POINTS_PER_SEND = 1_000;
export const DEFAULT_SEND_POINTS = 10;

export type RecipientIdError = 'empty' | 'invalid' | 'not_found' | 'self';
export type PointsError = 'invalid' | 'over_sendable';

/** The most that can be sent now: the whole points that are sendable, never above the cap. Null while the amount is unknown. */
export function findMaxSendPoints(sendableUnits: number | null): number | null {
  if (sendableUnits === null) return null;
  return Math.min(MAX_POINTS_PER_SEND, Math.floor(Math.max(0, sendableUnits) / UNITS_PER_POINT));
}

/** The box shows 10, or the most there is when that is less (0 when nothing can be sent). */
export function pickDefaultPointsText(maxPoints: number | null): string {
  return String(Math.min(DEFAULT_SEND_POINTS, maxPoints ?? DEFAULT_SEND_POINTS));
}

/**
 * What the box holds: the text as typed or pasted, trimmed. Anything that is not
 * digits is kept, not stripped, so "50.0" or "1e3" is refused instead of
 * quietly becoming 500 or 13.
 */
export function cleanPointsText(text: string): string {
  return text.trim();
}

/** A whole number of points, or null for an empty box or anything that is not only digits. */
export function parsePointsText(text: string): number | null {
  const cleaned = cleanPointsText(text);
  return /^\d+$/.test(cleaned) ? Number.parseInt(cleaned, 10) : null;
}

/** The − and + buttons: one point at a time, kept between 1 and the most that can be sent. */
export function stepSendPoints(currentPoints: number | null, direction: 1 | -1, maxPoints: number): number {
  const base = currentPoints ?? 0;
  return Math.min(Math.max(1, maxPoints), Math.max(1, base + direction));
}

/** Empty, or not exactly 7 letters and numbers. Case is never changed: the server matches it exactly. */
export function findRecipientIdError(text: string): RecipientIdError | null {
  if (normalizePublicIdText(text) === '') return 'empty';
  return isValidPublicId(text) ? null : 'invalid';
}

export function findPointsError(text: string, maxPoints: number | null): PointsError | null {
  const points = parsePointsText(text);
  if (points === null || points < 1) return 'invalid';
  // With the amount unknown the per-send cap still applies.
  return points > Math.min(maxPoints ?? MAX_POINTS_PER_SEND, MAX_POINTS_PER_SEND) ? 'invalid' : null;
}

export type SendFormCheck = { recipientIdError: RecipientIdError | null; pointsError: PointsError | null; isValid: boolean };

/** Both fields at once, for Continue. Nothing is sent to the server until this is valid. */
export function checkSendForm(recipientIdText: string, pointsText: string, maxPoints: number | null): SendFormCheck {
  const recipientIdError = findRecipientIdError(recipientIdText);
  const pointsError = findPointsError(pointsText, maxPoints);
  return { recipientIdError, pointsError, isValid: recipientIdError === null && pointsError === null };
}
