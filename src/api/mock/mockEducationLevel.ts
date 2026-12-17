import { convertPointsToUnits } from '@/lib/pointUnits';
import { EDUCATION_LEVELS, MAX_OTHER_LEVEL_LENGTH, type EducationLevel } from '../educationLevelTypes';
import { appendLedgerRow } from './mockLedger';
import type { MockAnswer, MockContext } from './mockServer';
import { MOCK_LEVEL_CHANGE_POINTS, type MockTransaction, type MockUser } from './mockState';

/**
 * The dummy server's `POST /me/education-level`, with the rules of reviewer-api's `EducationLevelService`
 * (docs/specs/reviewer-daily-verse-and-exam-extras.md, D-C3):
 * - the first pick is free (`first_set`);
 * - the level the account already has charges nothing (`unchanged`); with `other`, a new text is saved free;
 * - any other level is a paid reset, `MOCK_LEVEL_CHANGE_POINTS` as one `education_level_change` ledger row (`changed`);
 * - `expected_level` (nullable, optional) is the level the phone believes the account has: another one is a 409
 *   `level_changed_elsewhere` and nothing changes (a replayed key is answered before this check);
 * - the `Idempotency-Key` header (a UUID) makes a retry the same change: the first charge comes back with `is_replay`,
 *   and a key that already made another kind of row is a 409.
 * The answer is 200 for every outcome. Only this endpoint sets the level: `PATCH /me` never does.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The real server refuses control characters in the text.
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

const ok = (result: unknown): MockAnswer => ({ status: 200, body: { success: true, message: 'Education level saved.', result } });
const refuse = (status: number, code: string, message: string, errors?: Record<string, string[]>): MockAnswer => ({
  status,
  body: { success: false, code, message, ...(errors ? { errors } : {}) },
});

type Choice = { level: EducationLevel; otherText: string | null; key: string; /** Undefined: the request did not say. Null: the phone believes there is no level yet. */ expectedLevel?: EducationLevel | null };

/** The request the way `ChangeEducationLevelRequest` reads it, or the 422 it would answer. */
function readChoice(body: Record<string, unknown>, header: string | null): Choice | MockAnswer {
  const errors: Record<string, string[]> = {};
  const level = typeof body.level === 'string' ? body.level : '';
  const isLevel = (EDUCATION_LEVELS as readonly string[]).includes(level);
  if (!isLevel) errors.level = [level === '' ? 'The level field is required.' : 'Choose one of the levels in the app.'];

  const rawText = typeof body.other_text === 'string' ? body.other_text.trim() : '';
  const hasText = body.other_text !== undefined && body.other_text !== null && rawText !== '';
  if (isLevel && level === 'other' && !hasText) errors.other_text = ['Type what you are studying for.'];
  else if (isLevel && level !== 'other' && body.other_text !== undefined && body.other_text !== null) errors.other_text = ['Only "Other" takes a description.'];
  else if (rawText.length > MAX_OTHER_LEVEL_LENGTH) errors.other_text = ['Use 60 characters or fewer.'];
  else if (CONTROL_CHARACTERS.test(rawText)) errors.other_text = ['The other text field contains characters that are not allowed.'];

  const key = (header ?? '').trim().toLowerCase();
  if (!UUID.test(key)) errors.idempotency_key = ['The Idempotency-Key header must be a valid UUID.'];

  const expected = body.expected_level;
  const isExpectedValid = expected === undefined || expected === null || (typeof expected === 'string' && (EDUCATION_LEVELS as readonly string[]).includes(expected));
  if (!isExpectedValid) errors.expected_level = ['Choose one of the levels in the app.'];

  if (Object.keys(errors).length > 0) return refuse(422, 'validation_failed', Object.values(errors)[0][0], errors);
  return {
    level: level as EducationLevel,
    otherText: level === 'other' ? rawText : null,
    key,
    expectedLevel: expected === undefined ? undefined : (expected as EducationLevel | null),
  };
}

function describe(user: MockUser, outcome: 'first_set' | 'changed' | 'unchanged', charge: MockTransaction | null, isReplay: boolean) {
  return {
    education_level: user.educationLevel ?? null,
    education_level_other: user.educationLevelOther ?? null,
    outcome,
    charge_id: charge?.id ?? null,
    units_charged: charge ? -charge.units : 0,
    balance_units: user.balanceUnits,
    sendable_units: user.sendableUnits,
    is_replay: isReplay,
    charged_at: charge?.createdAt ?? null,
  };
}

function setLevel(user: MockUser, choice: Choice): void {
  user.educationLevel = choice.level;
  user.educationLevelOther = choice.otherText;
}

export function changeMockEducationLevel(context: MockContext, user: MockUser, body: Record<string, unknown>, idempotencyKey: string | null): MockAnswer {
  const choice = readChoice(body, idempotencyKey);
  if ('status' in choice) return choice;

  const earlier = context.state.transactions.find((row) => row.userId === user.id && row.idempotencyKey === choice.key);
  if (earlier) {
    if (earlier.type !== 'education_level_change') return refuse(409, 'idempotency_key_reused', 'This request id was already used for something else.');
    return ok(describe(user, 'changed', earlier, true));
  }

  if (choice.expectedLevel !== undefined && choice.expectedLevel !== (user.educationLevel ?? null)) {
    return refuse(409, 'level_changed_elsewhere', 'Your level was changed on another device.');
  }

  if (user.educationLevel === choice.level) {
    // The same level: nothing is charged or reset; only an edited `other` text is written.
    if ((user.educationLevelOther ?? null) !== choice.otherText) setLevel(user, choice);
    return ok(describe(user, 'unchanged', null, false));
  }
  if (!user.educationLevel) {
    setLevel(user, choice);
    return ok(describe(user, 'first_set', null, false));
  }

  const units = convertPointsToUnits(MOCK_LEVEL_CHANGE_POINTS);
  if (user.balanceUnits < units) return refuse(402, 'insufficient_points', 'You do not have enough points to change your level.');
  const charge = appendLedgerRow(context, user, { type: 'education_level_change', units: -units, idempotencyKey: choice.key });
  setLevel(user, choice);
  return ok(describe(user, 'changed', charge, false));
}
