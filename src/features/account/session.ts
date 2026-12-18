import { cancelAllExamReminders } from '@/notifications/examReminders';
import { fetchMe, type AccountUser } from '@/api/auth';
import { readToken } from '@/api/tokens';
import { loadClockFloor } from '@/lib/clockRecordStore';
import { serverNow } from '@/lib/serverClock';
import { openDatabase, queueWrite } from '@/db/client';
import type { Profile } from '@/db/records';
import { getProfile, saveBalanceCache, saveProfile } from '@/db/repositories/account';
import { eraseAllLocalData, hasLocalData, summarizeLocalData, type LocalDataSummary } from '@/db/repositories/localData';
import { forgetBackupIdentity } from '@/features/backup/backupIdentity';
import { saveLevelResetPending } from '@/features/preferences/preferenceActions';
import { deleteAllMusicFiles } from '@/features/music/musicFiles';
import { deleteAllPreferenceFiles } from '@/features/preferences/preferenceFiles';
import { deleteAllStudyFiles } from '@/features/study/studyFiles';
import { readAccountSnapshot, saveAccountSnapshot, type AccountSnapshot } from './accountSnapshot';
import { decidePhoneOwner } from './phoneOwner';
import { forgetTourOnPhone } from '@/features/tour/store';
import { deleteAllPhotoFiles } from './profilePhoto';
import { logAction } from '@/devLog/actionLog';

/**
 * Where the app stands with the account, and the steps that move it. The
 * AccountProvider holds the state; these functions do the work (token,
 * SecureStore snapshot, SQLite profile) and return the next state.
 */
export type SessionState =
  | { kind: 'signed_out' }
  /** Signed in and the phone is theirs, but the account has no name yet: onboarding asks for it. */
  | { kind: 'onboarding'; account: AccountSnapshot; profile: Profile }
  | { kind: 'signed_in'; account: AccountSnapshot; profile: Profile }
  | { kind: 'handover'; account: AccountSnapshot; owner: PhoneOwner };

/** The person whose topics are on this phone, for the hand-over screen. */
export type PhoneOwner = { accountId: string; firstName: string; lastName: string; summary: LocalDataSummary };

export function toAccountSnapshot(user: AccountUser): AccountSnapshot {
  return {
    id: user.id,
    publicId: user.publicId,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    placeCode: user.place === undefined ? undefined : (user.place?.code ?? null),
    educationLevel: user.educationLevel,
    educationLevelOther: user.educationLevel === undefined ? undefined : (user.educationLevelOther ?? null),
  };
}

/** What launch learned: the session, and the account `/me` returned on the way (null when none was asked for). */
export type RestoredSession = { state: SessionState; user: AccountUser | null };

/**
 * At launch: no network needed when the token's account is already known.
 * A token with no snapshot asks `/me` once, and hands that answer back so the
 * launch applies it instead of asking again.
 */
export async function restoreSession(): Promise<RestoredSession> {
  // The kept time first: nothing the session gate decides may read a clock that was set back while the app was closed.
  await loadClockFloor();
  const token = await readToken();
  if (!token) return { state: { kind: 'signed_out' }, user: null };

  const snapshot = await readAccountSnapshot();
  if (snapshot) return { state: await settlePhoneOwner(snapshot), user: null };

  // A token with no snapshot: only /me can say whose it is.
  try {
    const user = await fetchMe();
    return { state: await establishSession(user), user };
  } catch {
    return { state: { kind: 'signed_out' }, user: null };
  }
}

/** After any sign-in: keep who it is, then decide whose phone this is. */
export async function establishSession(user: AccountUser): Promise<SessionState> {
  const snapshot = toAccountSnapshot(user);
  await saveAccountSnapshot(snapshot);
  const state = await settlePhoneOwner(snapshot);
  if (state.kind !== 'handover') await queueWrite((database) => saveBalanceCache(database, user.balanceUnits, serverNow()));
  return state;
}

async function settlePhoneOwner(account: AccountSnapshot): Promise<SessionState> {
  const database = await openDatabase();
  const [localProfile, summary] = await Promise.all([getProfile(database), summarizeLocalData(database)]);
  const decision = decidePhoneOwner({
    signedInAccountId: account.id,
    localOwnerAccountId: localProfile?.accountId ?? null,
    hasLocalData: hasLocalData(summary),
  });

  if (decision.kind === 'handover' && localProfile) {
    return {
      kind: 'handover',
      account,
      owner: { accountId: localProfile.accountId, firstName: localProfile.firstName, lastName: localProfile.lastName, summary },
    };
  }

  // The same person keeps their photo; a new owner of an empty phone starts clean.
  const isSameOwner = localProfile?.accountId === account.id;
  if (localProfile && !isSameOwner) await eraseLocalDataAndPhotos();
  const profile: Profile = {
    accountId: account.id,
    email: account.email,
    firstName: account.firstName,
    lastName: account.lastName,
    photoPath: isSameOwner ? localProfile.photoPath : null,
    // The account's city wins; without one (or from a server that does not send it) the phone's own copy stands.
    placeCode: account.placeCode ?? (isSameOwner ? localProfile.placeCode : null),
  };
  await queueWrite((writer) => saveProfile(writer, profile));
  return { kind: needsOnboarding(account, profile.placeCode) ? 'onboarding' : 'signed_in', account, profile };
}

/**
 * Setup is open until the account has a first name and a last name, a city and a level. The name is always known.
 * A missing city or level blocks only when the server has said there is none (`null`, from a reply): a saved
 * account that was never synced since they existed, or an older server, leaves it unknown, and an unknown one
 * lets the person in offline. The next online check sends them to setup if the server then says none. The
 * phone's own copy of the city (`phonePlaceCode`) always counts as a city.
 */
export function needsOnboarding(
  account: Pick<AccountSnapshot, 'firstName' | 'lastName' | 'placeCode' | 'educationLevel'>,
  phonePlaceCode: string | null,
): boolean {
  if (account.firstName.trim() === '' || account.lastName.trim() === '') return true;
  if (account.educationLevel === null) return true;
  if (phonePlaceCode || account.placeCode) return false;
  return account.placeCode === null;
}

/**
 * A level change still in flight belongs to the account that ended its session on purpose (sign-out, deletion): its mark
 * goes with it, so the next person to sign in is never asked to finish it. A refused token keeps the mark, which names
 * its account, so the same person signing back in still gets the erase their charge paid for.
 */
export async function clearLevelResetMarkOnSignOut(): Promise<void> {
  try {
    await saveLevelResetPending(null);
  } catch (error) {
    console.warn('[reviewer] level reset mark not cleared on sign-out', error);
  }
}

/** The hand-over's last step: the owner's data goes, and the signed-in account takes the phone. */
export async function completeHandover(account: AccountSnapshot): Promise<SessionState> {
  logAction('Hand-over › Erase and continue');
  await eraseLocalDataAndPhotos();
  return settlePhoneOwner(account);
}

export async function eraseLocalDataAndPhotos(): Promise<void> {
  // Their exam reminders must not ring for the next person.
  await cancelAllExamReminders();
  await queueWrite(eraseAllLocalData);
  // The cached backup key goes too: whoever signs in next fetches their own when they need it.
  await forgetBackupIdentity();
  deleteAllPhotoFiles();
  deleteAllStudyFiles();
  deleteAllPreferenceFiles();
  deleteAllMusicFiles();
  // The phone is someone else's now: their tour starts from nothing (a plain sign-out keeps it).
  await forgetTourOnPhone();
}

/**
 * The server's latest copy of the account: names and city into the profile and snapshot, balance into the cache.
 * It starts from the profile as stored (a photo or city saved a moment ago is not in the screen's copy yet), and a
 * server that sends no city never clears the phone's.
 */
export async function syncAccountFromServer(user: AccountUser, profile: Profile): Promise<Profile> {
  return queueWrite(async (database) => {
    const stored = (await getProfile(database)) ?? profile;
    const nextProfile: Profile = {
      ...stored,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      placeCode: user.place?.code ?? stored.placeCode,
    };
    // A city on the phone is what the snapshot keeps; without one, what the server said (none, or nothing at all).
    await saveAccountSnapshot({ ...toAccountSnapshot(user), placeCode: nextProfile.placeCode ?? toAccountSnapshot(user).placeCode });
    await saveProfile(database, nextProfile);
    await saveBalanceCache(database, user.balanceUnits, serverNow());
    return nextProfile;
  });
}
