import { requestResult } from './client';
import { ApiError, SERVER_ERROR_MESSAGE } from './errors';

/**
 * The key the signed-in account's backups are locked with. Only that account
 * can fetch it. The phone keeps it in SecureStore (tokens.ts) so a backup and a
 * restore work offline.
 */
export type BackupKeyGrant = { accountId: string; backupKeyBase64: string };

export async function fetchBackupKey(signal?: AbortSignal): Promise<BackupKeyGrant> {
  let payload: { account_id?: unknown; backup_key?: unknown };
  try {
    payload = await requestResult<{ account_id?: unknown; backup_key?: unknown }>('/account/backup-key', { signal });
  } catch (error) {
    // A server that does not have the endpoint yet may answer with a page, not our envelope.
    if (error instanceof ApiError && error.status === 404) throw new ApiError(404, 'not_found', error.message);
    throw error;
  }
  if (typeof payload.account_id !== 'string' || typeof payload.backup_key !== 'string' || !payload.account_id || !payload.backup_key) {
    throw new ApiError(502, 'server_error', SERVER_ERROR_MESSAGE);
  }
  return { accountId: payload.account_id, backupKeyBase64: payload.backup_key };
}
