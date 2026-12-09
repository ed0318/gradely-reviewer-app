import { useEffect, useState } from 'react';
import { useIsAppActive } from '@/state/useIsAppActive';
import { toLocalDay } from '../studyCalendar';
import { useStudyChangeVersion } from '../studyChangeSignal';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import { readStudySettings } from '../studyFiles';
import type { LocalDay, StudySettings } from '../studyTypes';

export type StudySettingsState = { status: 'loading' | 'ready'; settings: StudySettings; today: LocalDay };

/**
 * The saved Study goals for Settings. Read again when anything saves them (the
 * study change signal) and when the app comes back to the front, so `today`
 * moves on after midnight. A read that fails gives the defaults; it never
 * leaves the group blank.
 */
export function useStudySettings(): StudySettingsState {
  const changeVersion = useStudyChangeVersion();
  const isAppActive = useIsAppActive();
  const [state, setState] = useState<StudySettingsState>(() => ({ status: 'loading', settings: DEFAULT_STUDY_SETTINGS, today: toLocalDay(Date.now()) }));

  useEffect(() => {
    if (!isAppActive) return undefined;
    let isActive = true;
    void readStudySettings()
      .catch((error: unknown) => {
        console.warn('[reviewer] study settings not read', error);
        return DEFAULT_STUDY_SETTINGS;
      })
      .then((settings) => {
        if (isActive) setState({ status: 'ready', settings, today: toLocalDay(Date.now()) });
      });
    return () => {
      isActive = false;
    };
    // `changeVersion` is a trigger: something saved the settings.
  }, [changeVersion, isAppActive]);

  return state;
}
