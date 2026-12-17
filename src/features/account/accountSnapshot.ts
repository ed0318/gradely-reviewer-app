import * as SecureStore from 'expo-secure-store';
import type { EducationLevel } from '@/api/educationLevel';

/**
 * Who the stored token belongs to, kept beside it in SecureStore. It lets a
 * launch with no connection decide whose phone this is without asking /me.
 */
export type AccountSnapshot = {
  id: string;
  /** The User ID. Absent in a snapshot saved before it existed: the next `/me` fills it. */
  publicId?: string;
  email: string;
  firstName: string;
  lastName: string;
  /** The PSGC code of the account's city. Null: the account has none. Absent: not known (an older server, or a snapshot from before), so the phone's own copy decides. */
  placeCode?: string | null;
  /**
   * What the account is reviewing for, as the server last said. Null: the server says none is picked (setup asks).
   * Absent: not known (an older server, or a snapshot from before), so nothing asks until `/me` answers.
   * It is the phone's copy for the template list offline; the server's value wins at every sign-in and refresh.
   */
  educationLevel?: EducationLevel | null;
  /** The text under `other`. Null for every other level. */
  educationLevelOther?: string | null;
};

const SNAPSHOT_KEY = 'reviewer.account';

export async function readAccountSnapshot(): Promise<AccountSnapshot | null> {
  try {
    const stored = await SecureStore.getItemAsync(SNAPSHOT_KEY);
    return stored ? (JSON.parse(stored) as AccountSnapshot) : null;
  } catch (error) {
    console.warn('[reviewer] account snapshot unreadable', error);
    return null;
  }
}

export async function saveAccountSnapshot(snapshot: AccountSnapshot | null): Promise<void> {
  try {
    if (snapshot === null) await SecureStore.deleteItemAsync(SNAPSHOT_KEY);
    else await SecureStore.setItemAsync(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch (error) {
    console.warn('[reviewer] account snapshot not saved', error);
  }
}
