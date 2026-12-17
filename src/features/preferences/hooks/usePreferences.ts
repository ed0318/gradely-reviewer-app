import { useLocalQuery } from '@/lib/query';
import { DEFAULT_PREFERENCES } from '../preferenceParsing';
import { PREFERENCES_KEY, readPreferencesView } from '../preferenceQueries';
import type { Preferences } from '../preferenceTypes';

export type PreferencesState = { status: 'loading' | 'ready'; preferences: Preferences };

const LOADING: PreferencesState = { status: 'loading', preferences: DEFAULT_PREFERENCES };

/**
 * The saved preferences as the query `['settings', 'preferences']`. Read when a screen first shows; a change
 * made in Settings goes straight into the query, with no read. Until the first answer (and when a read fails)
 * the defaults stand, so a screen never waits on the file to draw.
 */
export function usePreferences(): PreferencesState {
  const { data } = useLocalQuery({ queryKey: PREFERENCES_KEY, queryFn: readPreferencesView });
  return data ?? LOADING;
}
