import { bandOn } from '@/features/account/declaredAgeBand';
import { manilaParts } from '@/lib/manilaDay';

/** What the dummy server makes of the age fields, as reviewer-api's `DeclaredAgeService` does (same rule, same texts). */
export type MockAgeCheck =
  /** Neither field was sent. Register refuses that as a validation error; a first social sign-in asks for the age. */
  | { kind: 'absent' }
  | { kind: 'accepted'; birth: { year: number; month: number } }
  | { kind: 'refused'; status: 422; code: 'validation_failed' | 'age_too_young' | 'guardian_agreement_required'; message: string; errors?: Record<string, string[]> };

const isWholeNumber = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

const invalid = (errors: Record<string, string[]>): MockAgeCheck => ({ kind: 'refused', status: 422, code: 'validation_failed', message: Object.values(errors)[0][0], errors });

export function checkMockDeclaredAge(body: Record<string, unknown>, nowMs: number): MockAgeCheck {
  const today = manilaParts(nowMs);
  const { birth_year: year, birth_month: month, guardian_agreed: guardianAgreed } = body;
  if (year === undefined && month === undefined) return { kind: 'absent' };

  const errors: Record<string, string[]> = {};
  if (month === undefined || month === null) errors.birth_month = ['Pick your birth month.'];
  else if (!isWholeNumber(month) || month < 1 || month > 12) errors.birth_month = ['Pick a real month.'];
  if (year === undefined || year === null) errors.birth_year = ['Pick your birth year.'];
  else if (!isWholeNumber(year) || year < today.year - 120 || year > today.year) errors.birth_year = ['Pick a real year.'];
  if (guardianAgreed !== undefined && typeof guardianAgreed !== 'boolean') errors.guardian_agreed = ['Tick the box or leave it empty.'];
  if (Object.keys(errors).length === 0 && isWholeNumber(year) && isWholeNumber(month) && (year === today.year && month > today.month)) {
    errors.birth_month = ['That month has not come yet. Pick your real birth month and year.'];
  }
  if (Object.keys(errors).length > 0) return invalid(errors);

  const birth = { year: year as number, month: month as number };
  const band = bandOn(birth.year, birth.month, nowMs);
  if (band === 'under_11') return { kind: 'refused', status: 422, code: 'age_too_young', message: 'Gradely Reviewer is for ages 11 and up.' };
  if (band === 'eleven_to_twelve' && guardianAgreed !== true) {
    return { kind: 'refused', status: 422, code: 'guardian_agreement_required', message: 'Ask your parent or guardian, then tick the box to go on.' };
  }
  return { kind: 'accepted', birth };
}
