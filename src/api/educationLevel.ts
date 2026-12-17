import { requestResult } from './client';

import { EDUCATION_LEVELS, MAX_OTHER_LEVEL_LENGTH, type EducationLevel } from './educationLevelTypes';

export { EDUCATION_LEVELS, MAX_OTHER_LEVEL_LENGTH };
export type { EducationLevel };

/**
 * What the answer of `POST /me/education-level` means for the phone:
 * - `first_set`: the first pick, free, nothing erased;
 * - `changed`: a paid change; the study data on this phone is erased now;
 * - `unchanged`: the level it already had, nothing charged (a new `other` text is saved free).
 */
export type EducationLevelOutcome = 'first_set' | 'changed' | 'unchanged';

export type EducationLevelChange = {
  level: EducationLevel;
  /** The text under `other`; null for every other level. */
  otherText: string | null;
  outcome: EducationLevelOutcome;
  /** The ledger row of the charge; null unless `changed`. */
  chargeId: number | null;
  /** What was taken, in units (200 = 50 points); 0 unless `changed`. */
  unitsCharged: number;
  balanceUnits: number;
  sendableUnits?: number;
  /** True when the server had already charged this key and answered with the first result. */
  isReplay: boolean;
};

export type EducationLevelRequest = {
  level: EducationLevel;
  /** Required with `other` (1 to 60 characters), never sent with another level. */
  otherText?: string | null;
  /**
   * The level this phone believes the account has now (null: none yet). The server refuses with 409
   * `level_changed_elsewhere` when its level is another one, so a change made on a second phone is never charged over.
   */
  expectedLevel: EducationLevel | null;
  /** A UUID made once per confirmed change and reused on every retry of it, so a retry never charges twice. */
  idempotencyKey: string;
  signal?: AbortSignal;
};

type EducationLevelPayload = {
  education_level: EducationLevel;
  education_level_other: string | null;
  outcome: EducationLevelOutcome;
  charge_id: number | null;
  units_charged: number;
  balance_units: number;
  sendable_units?: number;
  is_replay: boolean;
};

/**
 * Sets the level, the only call that does. The first set is free; another level is a paid reset the server
 * charges in the same step. Throws `ApiError` with code `insufficient_points` (402), `idempotency_key_reused`
 * (409), `level_changed_elsewhere` (409) or `validation_failed` (422), and `OfflineError` when no answer came (the same key is safe to send again).
 */
export async function requestEducationLevel(request: EducationLevelRequest): Promise<EducationLevelChange> {
  const body: Record<string, unknown> = { level: request.level, expected_level: request.expectedLevel };
  if (request.level === 'other') body.other_text = request.otherText ?? '';
  const payload = await requestResult<EducationLevelPayload>('/me/education-level', {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': request.idempotencyKey },
    signal: request.signal,
  });
  return {
    level: payload.education_level,
    otherText: payload.education_level_other ?? null,
    outcome: payload.outcome,
    chargeId: payload.charge_id ?? null,
    unitsCharged: payload.units_charged,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
    isReplay: payload.is_replay,
  };
}
