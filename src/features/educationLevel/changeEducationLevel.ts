import { ApiError } from '@/api/errors';
import { requestEducationLevel, type EducationLevel, type EducationLevelChange } from '@/api/educationLevel';

/**
 * Sends the person's level to the server, which charges for a change and stores the new level. Nothing on this phone is erased or
 * marked: a change keeps every topic, question, exam and score, and only the templates on offer follow the level. If the app closes
 * after the charge, the next signed-in open reads the new level and balance from `GET /me` (`AccountProvider`).
 */
export type LevelChangeRequest = {
  level: EducationLevel;
  otherText: string | null;
  /** The level this phone holds now (null: none yet). The server refuses with `level_changed_elsewhere` when its own differs. */
  expectedLevel: EducationLevel | null;
  /** Made once per confirmed change, kept for its retries, so a second send never charges twice. */
  idempotencyKey: string;
  signal?: AbortSignal;
};

/** The statuses that say the server looked at the request and changed nothing. Anything else may have been charged. */
const REFUSAL_STATUSES: readonly number[] = [400, 401, 402, 403, 409, 422, 429];

/** True when the server answered with a refusal that proves nothing was charged. No answer, a 5xx or an unreadable answer is not one. */
export function isDefiniteRefusal(error: unknown): boolean {
  return error instanceof ApiError && REFUSAL_STATUSES.includes(error.status);
}

export function changeEducationLevel(request: LevelChangeRequest): Promise<EducationLevelChange> {
  const { level, otherText, expectedLevel, idempotencyKey, signal } = request;
  return requestEducationLevel({ level, otherText, expectedLevel, idempotencyKey, signal });
}
