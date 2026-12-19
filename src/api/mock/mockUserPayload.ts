import { bandOn } from '@/features/account/declaredAgeBand';
import { MOCK_LEVEL_CHANGE_POINTS, type MockUser } from './mockState';

/**
 * An account as `UserResource` writes it: the answer of `/me` and of every link and move.
 * `is_under_13` follows the age rule on the birth month and year; an account with none was made before ages were
 * asked and was confirmed as an adult then, so it is not under 13.
 */
export const toUserPayload = (user: MockUser, nowMs: number = Date.now()) => ({
  id: user.id,
  public_id: user.publicId,
  email: user.email,
  first_name: user.firstName,
  last_name: user.lastName,
  is_email_verified: user.isEmailPending !== true,
  has_password: user.password !== null,
  has_google: user.hasGoogle,
  has_apple: user.hasApple,
  balance_units: user.balanceUnits,
  sendable_units: user.sendableUnits,
  place: user.place,
  is_under_13: user.birth ? bandOn(user.birth.year, user.birth.month, nowMs) !== 'thirteen_plus' : false,
  education_level: user.educationLevel ?? null,
  education_level_other: user.educationLevelOther ?? null,
  level_change_points: MOCK_LEVEL_CHANGE_POINTS,
});
