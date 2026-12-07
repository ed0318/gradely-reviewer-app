import { fetchBackupKey } from '@/api/backupKey';
import { hasApiErrorCode, isOfflineError, isRequestCancelled } from '@/api/errors';
import { clearStoredBackupKey, readStoredBackupKey, storeBackupKey } from '@/api/tokens';
import { decodeBase64 } from '@/lib/base64';
import { readAccountSnapshot } from '@/features/account/accountSnapshot';
import type { BackupIdentity } from './backupEnvelope';
import { BackupError } from './backupErrors';

/**
 * The account's backup key as this phone holds it. Backups work offline because
 * the key is cached in SecureStore as `<accountId>|<base64 key>`; it is fetched
 * once after sign-in, at launch when missing, and fresh on a restore when online.
 * A cached key is used only for the account that is signed in now.
 */

const ACCOUNT_KEY_BYTES = 32;

function parseCachedKey(stored: string | null, accountId: string): BackupIdentity | null {
  if (!stored) return null;
  const separator = stored.indexOf('|');
  if (separator < 0 || stored.slice(0, separator) !== accountId) return null;
  return toIdentity(accountId, stored.slice(separator + 1));
}

function toIdentity(accountId: string, keyBase64: string): BackupIdentity | null {
  try {
    const key = decodeBase64(keyBase64);
    return key.length === ACCOUNT_KEY_BYTES ? { accountId, key } : null;
  } catch {
    return null;
  }
}

async function readSignedInAccountId(): Promise<string | null> {
  return (await readAccountSnapshot())?.id ?? null;
}

/**
 * Asks the account service for the key and keeps it. Null when it cannot be had
 * right now (offline, refused, or a key for some other account). Throws
 * `BackupError('key-not-ready')` when the service does not have the endpoint.
 */
async function fetchAndCacheKey(accountId: string, signal?: AbortSignal): Promise<BackupIdentity | null> {
  try {
    const grant = await fetchBackupKey(signal);
    const identity = grant.accountId === accountId ? toIdentity(accountId, grant.backupKeyBase64) : null;
    if (!identity) {
      console.warn('[reviewer] the backup key did not match this account');
      return null;
    }
    await storeBackupKey(`${accountId}|${grant.backupKeyBase64}`);
    return identity;
  } catch (error) {
    if (hasApiErrorCode(error, 'not_found')) throw new BackupError('key-not-ready');
    if (!isOfflineError(error) && !isRequestCancelled(error)) console.warn('[reviewer] the backup key could not be read', error);
    return null;
  }
}

/** The key on this phone, or else the one the account service gives. Null when signed out, or offline with no key kept. */
export async function readBackupIdentity(signal?: AbortSignal): Promise<BackupIdentity | null> {
  const accountId = await readSignedInAccountId();
  if (!accountId) return null;
  return parseCachedKey(await readStoredBackupKey(), accountId) ?? fetchAndCacheKey(accountId, signal);
}

/** The key as the account service has it now when online, else the one kept on this phone. Used to restore. */
export async function readFreshBackupIdentity(signal?: AbortSignal): Promise<BackupIdentity | null> {
  const accountId = await readSignedInAccountId();
  if (!accountId) return null;
  try {
    return (await fetchAndCacheKey(accountId, signal)) ?? parseCachedKey(await readStoredBackupKey(), accountId);
  } catch (error) {
    const cached = parseCachedKey(await readStoredBackupKey(), accountId);
    if (cached) return cached;
    throw error;
  }
}

/** Fetches the key after a sign-in so the first backup works offline. Never throws. */
export async function prefetchBackupKey(): Promise<void> {
  try {
    await readBackupIdentity();
  } catch (error) {
    console.warn('[reviewer] the backup key was not prefetched', error);
  }
}

export function forgetBackupIdentity(): Promise<void> {
  return clearStoredBackupKey();
}
