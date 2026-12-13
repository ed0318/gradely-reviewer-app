import type { MockUser } from './mockState';

/** An account as `UserResource` writes it: the answer of `/me` and of every link and move. */
export const toUserPayload = (user: MockUser) => ({
  id: user.id,
  public_id: user.publicId,
  email: user.email,
  first_name: user.firstName,
  last_name: user.lastName,
  is_email_verified: true,
  has_password: user.password !== null,
  has_google: user.hasGoogle,
  has_apple: user.hasApple,
  balance_units: user.balanceUnits,
  sendable_units: user.sendableUnits,
  place: user.place,
});
