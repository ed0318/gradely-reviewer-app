import { useState } from 'react';
import { useLocalQuery } from '@/lib/query';
import { useIsAppActive } from '@/state/useIsAppActive';
import { classifyStudyRead, readStudySettingsView, readWhenAppActive, STUDY_SETTINGS_KEY } from '../queries';
import { toManilaDay } from '../studyCalendar';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { LocalDay, StudySettings } from '../studyTypes';
import { useRefreshStudyOnReturn } from './useRefreshStudyOnReturn';
import { serverNow } from '@/lib/serverClock';

export type StudySettingsState = { status: 'loading' | 'ready'; settings: StudySettings; today: LocalDay };

/**
 * The saved Study goals for Settings, as the query `['study', 'settings']`. Read when Settings first shows,
 * when anything else saves study data (marked stale: read when Settings is in front) and when the app comes
 * back to the front, so `today` moves on after midnight. A save made here goes straight into the query, with
 * no read. A read that fails gives the defaults; it never leaves the group blank.
 */
export function useStudySettings(): StudySettingsState {
  const isAppActive = useIsAppActive();
  useRefreshStudyOnReturn(isAppActive, STUDY_SETTINGS_KEY);
  const [loading] = useState<StudySettingsState>(() => ({ status: 'loading', settings: DEFAULT_STUDY_SETTINGS, today: toManilaDay(serverNow()) }));
  const { data } = useLocalQuery({
    queryKey: STUDY_SETTINGS_KEY,
    queryFn: () => readWhenAppActive(isAppActive, readStudySettingsView),
    classifyFailure: classifyStudyRead,
  });
  return data ?? loading;
}
