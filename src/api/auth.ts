import { refreshTokenOnce, requestResult, type RefreshOutcome } from './client';
import { isOfflineError } from './errors';
import { endSession } from './session';
import { saveToken } from './tokens';
import type { EducationLevel } from './educationLevel';

/** The city or municipality on the account, as the PSGC list names it. Province is null in Metro Manila. */
export type AccountPlace = { code: string; city: string; province: string | null; region: string };

/** Whether the app has an account server to talk to. Re-exported here so a shared component imports it from the same place gradely-app's does. */
export { isApiConfigured } from './config';

/** The account as the server describes it. Points are integer units (1 point = 4 units). */
export type AccountUser = {
  id: string;
  /** The 7-character User ID (A-Z, a-z, 0-9): permanent, shown on Profile, shared to receive points. */
  publicId: string;
  email: string;
  firstName: string;
  lastName: string;
  isEmailVerified: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  hasApple: boolean;
  balanceUnits: number;
  /** The part of the balance that can be sent. Absent from a server that does not send it yet. */
  sendableUnits?: number;
  /** The account's city. Null: none set yet. Absent: an older server that does not send it, so the phone keeps its own copy. */
  place?: AccountPlace | null;
  /** The server's answer to "is this person under 13 today". Absent from an older server: ads and Buy treat that as true. */
  isUnder13?: boolean;
  /** What the person is reviewing for. Null: not picked yet. Absent: an older server that does not send it, so nothing is asked. */
  educationLevel?: EducationLevel | null;
  /** What they typed under `other`; null for every other level. */
  educationLevelOther?: string | null;
  /** What each level change after the first costs, in whole points (the server's number, never the app's). */
  levelChangePoints?: number;
};

export type UserPayload = {
  id: string;
  public_id: string;
  email: string;
  first_name: string;
  last_name: string;
  is_email_verified: boolean;
  has_password: boolean;
  has_google: boolean;
  has_apple: boolean;
  balance_units: number;
  sendable_units?: number;
  place?: AccountPlace | null;
  is_under_13?: boolean;
  education_level?: EducationLevel | null;
  education_level_other?: string | null;
  level_change_points?: number;
};

type SessionPayload = { token: string; token_type: 'bearer'; expires_in: number; user: UserPayload };

export function toAccountUser(payload: UserPayload): AccountUser {
  return {
    id: payload.id,
    publicId: payload.public_id,
    email: payload.email,
    firstName: payload.first_name,
    lastName: payload.last_name,
    isEmailVerified: payload.is_email_verified,
    hasPassword: payload.has_password,
    hasGoogle: payload.has_google,
    hasApple: payload.has_apple,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
    place: payload.place,
    isUnder13: payload.is_under_13,
    educationLevel: payload.education_level,
    educationLevelOther: payload.education_level_other,
    levelChangePoints: payload.level_change_points,
  };
}

/** Keeps the new token and returns who signed in. */
async function startSession(path: string, body: Record<string, unknown>): Promise<AccountUser> {
  const session = await requestResult<SessionPayload>(path, { method: 'POST', body, isPublic: true });
  await saveToken(session.token);
  return toAccountUser(session.user);
}

/**
 * The birth month and year the person gave, and, for ages 11 and 12, that they ticked "My parent or guardian agrees".
 * The server checks the age again with its own clock; the day is never asked.
 */
export type DeclaredAge = { birthYear: number; birthMonth: number; isGuardianAgreed: boolean };

/** What the age is sent as, on every endpoint that can make an account. */
function toAgeBody(declaredAge: DeclaredAge): Record<string, unknown> {
  return { birth_year: declaredAge.birthYear, birth_month: declaredAge.birthMonth, guardian_agreed: declaredAge.isGuardianAgreed };
}

/** Email and password, and the age; the name is set afterwards by onboarding (`updateAccountProfile`). */
export type Registration = { email: string; password: string; declaredAge: DeclaredAge };

/**
 * What sign-up answered. A server that confirms addresses mails a code and sends no token (`needsVerification`).
 * A server that does not yet sends the session, as it always did (`signedIn`): the app works with both, so the
 * app can go out before the API does.
 */
export type RegistrationOutcome = { kind: 'needsVerification'; email: string } | { kind: 'signedIn'; user: AccountUser };

type RegistrationPayload = Partial<SessionPayload> & { email?: string; needs_verification?: boolean };

export async function register(registration: Registration): Promise<RegistrationOutcome> {
  const payload = await requestResult<RegistrationPayload>('/auth/register', {
    method: 'POST',
    body: { email: registration.email, password: registration.password, ...toAgeBody(registration.declaredAge) },
    isPublic: true,
  });
  if (typeof payload.token === 'string' && payload.user) {
    await saveToken(payload.token);
    return { kind: 'signedIn', user: toAccountUser(payload.user) };
  }
  // No token: a code was mailed. Any answer without a session is treated so; the code screen is harmless if it was unexpected.
  return { kind: 'needsVerification', email: typeof payload.email === 'string' && payload.email ? payload.email : registration.email };
}

/** Confirms the address with the 6-digit code from the email; the answer is a session, like a log-in. */
export function verifyEmail(email: string, code: string): Promise<AccountUser> {
  return startSession('/auth/verify-email', { email, code });
}

/** Mails a new code. The server answers the same whether or not the address needs one. */
export async function resendVerificationCode(email: string, signal?: AbortSignal): Promise<void> {
  await requestResult('/auth/verify-email/resend', { method: 'POST', body: { email }, isPublic: true, signal });
}

export function signIn(email: string, password: string): Promise<AccountUser> {
  return startSession('/auth/login', { email, password });
}

/**
 * Sends the ID token from the native Google sign-in; the server verifies it.
 *
 * `declaredAge` goes only once the person has given it. A first sign-in without it is refused with
 * `age_confirmation_required` (nothing is created); an existing account never needs it.
 */
export function signInWithGoogle(idToken: string, declaredAge?: DeclaredAge): Promise<AccountUser> {
  return startSession('/auth/social/google', declaredAge ? { id_token: idToken, ...toAgeBody(declaredAge) } : { id_token: idToken });
}

export type AppleSignIn = {
  idToken: string;
  /** Apple gives the name only on the first sign-in, so it is passed along when present. */
  firstName?: string | null;
  lastName?: string | null;
  /** Apple's one-time code, which the server trades for the token it revokes when the account is deleted. */
  authorizationCode?: string | null;
  /** The age the person gave (see `signInWithGoogle`). */
  declaredAge?: DeclaredAge;
};

export function signInWithApple(appleSignIn: AppleSignIn): Promise<AccountUser> {
  return startSession('/auth/social/apple', {
    id_token: appleSignIn.idToken,
    first_name: appleSignIn.firstName ?? null,
    last_name: appleSignIn.lastName ?? null,
    authorization_code: appleSignIn.authorizationCode ?? null,
    ...(appleSignIn.declaredAge ? toAgeBody(appleSignIn.declaredAge) : {}),
  });
}

/** What the server hands back to open Apple's page with. */
export type AppleWebStart = { authorizeUrl: string; state: string };

/**
 * Android's Apple sign-in, first call: the server makes the state and nonce and the address of Apple's page.
 * `codeChallenge` is the SHA-256 of a secret the phone keeps; the handoff that comes back can only be redeemed with it.
 */
export async function startAppleWebSignIn(codeChallenge: string, signal: AbortSignal): Promise<AppleWebStart> {
  const start = await requestResult<{ authorize_url: string; state: string }>('/auth/social/apple/web', {
    method: 'POST',
    body: { code_challenge: codeChallenge, code_challenge_method: 'S256' },
    isPublic: true,
    signal,
  });
  return { authorizeUrl: start.authorize_url, state: start.state };
}

/**
 * Android's Apple sign-in, last call: trades the one-time handoff and the phone's secret for the same session
 * `/auth/social/apple` gives. Takes no cancel from the caller, on purpose: the handoff is spent the moment the server
 * receives it, so stopping the request halfway would burn it and leave a session the phone never starts.
 */
export function redeemAppleWebHandoff(body: { state: string; handoff: string; codeVerifier: string; declaredAge?: DeclaredAge }): Promise<AccountUser> {
  return startSession('/auth/social/apple/web/complete', {
    state: body.state,
    handoff: body.handoff,
    code_verifier: body.codeVerifier,
    ...(body.declaredAge ? toAgeBody(body.declaredAge) : {}),
  });
}

/** Renews the token ahead of time, e.g. when the app comes back to the foreground. */
export function refreshSession(): Promise<RefreshOutcome> {
  return refreshTokenOnce();
}

/**
 * Signs out here whatever the server says: the token is dropped even offline,
 * and the server's logout is only a courtesy to invalidate it early.
 */
export async function signOut(): Promise<void> {
  try {
    await requestResult('/auth/logout', { method: 'POST' });
  } catch (error) {
    if (!isOfflineError(error)) console.warn('[reviewer] logout failed', error);
  }
  await endSession('signed_out');
}

export async function requestPasswordReset(email: string): Promise<void> {
  await requestResult('/auth/password/forgot', { method: 'POST', body: { email }, isPublic: true });
}

export type PasswordReset = { email: string; code: string; password: string };

export async function resetPassword(passwordReset: PasswordReset): Promise<void> {
  await requestResult('/auth/password/reset', { method: 'POST', body: passwordReset, isPublic: true });
}

export async function fetchMe(signal?: AbortSignal): Promise<AccountUser> {
  return toAccountUser(await requestResult<UserPayload>('/me', { signal }));
}

export type AccountProfileUpdate = { firstName: string; lastName: string; place?: AccountPlace };

/** Saves the name, and the city when there is one. The city is never sent empty: it cannot be cleared, and an absent one leaves the server's alone. */
export async function updateAccountProfile(update: AccountProfileUpdate): Promise<AccountUser> {
  const body: Record<string, unknown> = { first_name: update.firstName, last_name: update.lastName };
  if (update.place) body.place = update.place;
  return toAccountUser(await requestResult<UserPayload>('/me', { method: 'PATCH', body }));
}

/**
 * Deletes the account on the server. The session here is ended by the caller
 * (`endSession('account_deleted')`) once the person has seen it worked, as in gradely-app.
 */
export async function deleteAccount(): Promise<void> {
  await requestResult('/me', { method: 'DELETE' });
}
