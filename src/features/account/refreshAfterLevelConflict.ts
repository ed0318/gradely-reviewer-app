import { fetchMe, type AccountUser } from '@/api/auth';

/**
 * The server refused a level request with `level_changed_elsewhere`: the level on this phone is stale. Reads `/me` and
 * hands it to `applyServerAccount`, so the screen shows the level the account really has. No answer is fine: the person
 * is already told to check and try again, and the next refresh fixes the phone's copy.
 */
export async function refreshAccountAfterLevelConflict(applyServerAccount: (user: AccountUser) => Promise<void>): Promise<void> {
  try {
    await applyServerAccount(await fetchMe());
  } catch (error) {
    console.warn('[reviewer] account not refreshed after a level conflict', error);
  }
}
