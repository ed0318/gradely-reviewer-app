import { updateQueryData } from '@/lib/query/queryInvalidation';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { DEFAULT_PREFERENCES } from './preferenceParsing';
import { readPreferences } from './preferenceFiles';
import type { Preferences } from './preferenceTypes';

/** The saved preferences, for every screen that shows or follows one. */
export const PREFERENCES_KEY: QueryKey = [QUERY_ROOTS.settings, 'preferences'];

export type PreferencesRead = { status: 'ready'; preferences: Preferences };

/** A read that fails gives the defaults: never an error, never a blank group in Settings. */
export async function readPreferencesView(): Promise<PreferencesRead> {
  const preferences = await readPreferences().catch((error: unknown) => {
    console.warn('[reviewer] preferences not read', error);
    return DEFAULT_PREFERENCES;
  });
  return { status: 'ready', preferences };
}

/** A saved value goes straight into the query that shows it: no read. */
export function applySavedPreferences(saved: Preferences): void {
  updateQueryData<PreferencesRead>(PREFERENCES_KEY, (held) => ({ ...held, preferences: saved }));
}
