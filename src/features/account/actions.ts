import {
  deleteAccount,
  register,
  signIn,
  verifyEmail,
  signInWithApple,
  signInWithGoogle,
  signOut as signOutOnServer,
  updateAccountProfile,
  type AccountUser,
  type DeclaredAge,
  type Registration,
} from '@/api/auth';
import { endSession } from '@/api/session';
import { queueWrite } from '@/db/client';
import type { Profile } from '@/db/records';
import { saveProfileName, saveProfilePhotoPath, saveProfilePlace } from '@/db/repositories/account';
import { findPlace } from '@/data/places';
import { unlinkDrive } from '@/db/repositories/cloudLink';
import { prefetchBackupKey } from '@/features/backup/backupIdentity';
import type { PendingVerification } from './pendingVerification';
import { deletePhotoFile, pickProfilePhoto, type PhotoSource } from './profilePhoto';
import { eraseLocalDataAndPhotos, establishSession, type SessionState } from './session';
import { endGoogleSession, requestAppleCredential, requestGoogleIdToken, type PendingNativeSignIn } from './socialSignIn';
import { logAction } from '@/devLog/actionLog';

/** Each sign-in returns the new session and the server's account, or null when the person backed out. */
export type SignInResult = { session: SessionState; user: AccountUser };

export async function finishSignIn(user: AccountUser): Promise<SignInResult> {
  const session = await establishSession(user);
  // So the first backup can be made offline too.
  void prefetchBackupKey();
  return { session, user };
}

export async function signInWithEmail(email: string, password: string): Promise<SignInResult> {
  logAction('Account › Sign in');
  return finishSignIn(await signIn(email.trim(), password));
}

/**
 * Email, password and the birth month and year; onboarding asks for the name next. A server that confirms addresses
 * mails a code and signs nobody in; one that does not yet signs the person in as before.
 */
export async function createAccount(registration: Registration): Promise<SignInResult | PendingVerification> {
  logAction('Account › Register');
  const outcome = await register({ ...registration, email: registration.email.trim() });
  if (outcome.kind === 'needsVerification') return { kind: 'needsVerification', email: outcome.email };
  return finishSignIn(outcome.user);
}

/** The 6-digit code from the sign-up email: confirms the address and signs in, then the same steps as any email log-in. */
export async function confirmEmail(email: string, code: string): Promise<SignInResult> {
  logAction('Account › Confirm email');
  return finishSignIn(await verifyEmail(email, code));
}

/** Google's sheet. Null when the person backed out. Nothing is sent to the server yet: `signInWithNative` does that. */
export async function requestGoogleSignIn(): Promise<PendingNativeSignIn | null> {
  logAction('Account › Sign in with Google');
  const idToken = await requestGoogleIdToken();
  return idToken ? { provider: 'google', idToken } : null;
}

/** Apple's sheet. Null when the person backed out. */
export async function requestAppleSignIn(): Promise<PendingNativeSignIn | null> {
  logAction('Account › Sign in with Apple');
  const credential = await requestAppleCredential();
  return credential ? { provider: 'apple', credential } : null;
}

/**
 * Sends what Google or Apple returned. `declaredAge` is sent only once the person has given it. A first sign-in
 * without it is refused with `age_confirmation_required` and nothing is created; the same credential can then be sent
 * again with it, so the person is not taken through Google or Apple twice.
 */
export async function signInWithNative(pending: PendingNativeSignIn, declaredAge?: DeclaredAge): Promise<SignInResult> {
  const user = pending.provider === 'google' ? await signInWithGoogle(pending.idToken, declaredAge) : await signInWithApple({ ...pending.credential, declaredAge });
  return finishSignIn(user);
}

/**
 * Signs out here even offline. The phone's topics stay; they still belong to this
 * account. The Google Drive link goes with the Google session (it would only fail
 * later); iCloud and the backup schedule stay, since the same person usually signs
 * back in, and anyone else goes through the hand-over. The cached backup key is
 * cleared by ending the session.
 */
export async function signOutOfAccount(): Promise<void> {
  logAction('Account › Sign out');
  await endGoogleSession();
  try {
    await queueWrite(unlinkDrive);
  } catch (error) {
    console.warn('[reviewer] the Google Drive link was not removed on sign-out', error);
  }
  await signOutOnServer();
}

export type AccountProfileChange = {
  firstName: string;
  lastName: string;
  /** The city to save. Leave it out when it did not change: the server's copy is then left alone, and a city can never be cleared. */
  placeCode?: string;
};

/**
 * The name and city live on the server; the local profile follows once it has accepted them. An older server
 * that does not echo the city still gets it on the phone, so the person is not asked again.
 */
export async function saveAccountProfile(change: AccountProfileChange): Promise<AccountUser> {
  logAction('Account › Save profile', { isCityChanged: change.placeCode !== undefined });
  const place = change.placeCode === undefined ? undefined : findPlace(change.placeCode);
  if (change.placeCode !== undefined && !place) throw new RangeError(`"${change.placeCode}" is not a city or municipality on the list.`);
  const user = await updateAccountProfile({ firstName: change.firstName.trim(), lastName: change.lastName.trim(), place: place ?? undefined });
  await queueWrite(async (database) => {
    await saveProfileName(database, user.firstName, user.lastName);
    const savedPlaceCode = user.place?.code ?? change.placeCode;
    if (savedPlaceCode) await saveProfilePlace(database, savedPlaceCode);
  });
  return user;
}

/** Picks, resizes and keeps a new photo, then drops the old file. Null when the person backed out. */
export async function changeProfilePhoto(profile: Profile, source: PhotoSource): Promise<Profile | null> {
  logAction('Account › Change photo');
  const photoPath = await pickProfilePhoto(source);
  if (!photoPath) return null;
  await queueWrite((database) => saveProfilePhotoPath(database, photoPath));
  deletePhotoFile(profile.photoPath);
  return { ...profile, photoPath };
}

export async function removeProfilePhoto(profile: Profile): Promise<Profile> {
  logAction('Account › Remove photo');
  await queueWrite((database) => saveProfilePhotoPath(database, null));
  deletePhotoFile(profile.photoPath);
  return { ...profile, photoPath: null };
}

/** Deletes the account on the server. The phone stays signed in until `finishAccountDeletion`. */
export async function deleteAccountOnServer(): Promise<void> {
  logAction('Account › Delete account');
  await deleteAccount();
}

/**
 * After the person has seen the account is gone: this phone's copy goes too
 * (the topics and exams belong to an account that no longer exists), then the session.
 */
export async function finishAccountDeletion(): Promise<void> {
  logAction('Account › Erase this phone after delete');
  await endGoogleSession();
  await eraseLocalDataAndPhotos();
  await endSession('account_deleted');
}
