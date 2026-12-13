import { useLocalQuery } from '@/lib/query';
import { useIsAppActive } from '@/state/useIsAppActive';
import { classifyStudyRead, readStudyToday, readWhenAppActive, STUDY_TODAY_KEY } from '../queries';
import { toManilaDay } from '../studyCalendar';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import type { LocalDay, StudySettings } from '../studyTypes';
import { useRefreshStudyOnReturn } from './useRefreshStudyOnReturn';
import { serverNow } from '@/lib/serverClock';

export type StudyToday = {
  /** Home waits for the first read, so its Study goals card never pops in. */
  status: 'loading' | 'ready';
  settings: StudySettings;
  today: LocalDay;
  /** Exam items finished plus cards marked today. */
  count: number;
  streak: number;
};

const NOTHING: StudyToday = { status: 'loading', settings: DEFAULT_STUDY_SETTINGS, today: toManilaDay(serverNow()), count: 0, streak: 0 };

/**
 * Home's study numbers, as the query `['study', 'today']`. Read when Home first shows, every time Home comes
 * back into view (the numbers depend on the clock), when the app returns to the front (so a night's rollover
 * moves the day on) and when anything saves study data. Later reads replace the numbers in place with no
 * loading state. A read that fails gives the defaults: no card, never an error. Nothing is read while the app
 * is in the background.
 */
export function useStudyToday(): StudyToday {
  const isAppActive = useIsAppActive();
  useRefreshStudyOnReturn(isAppActive, STUDY_TODAY_KEY);
  const { data } = useLocalQuery({
    queryKey: STUDY_TODAY_KEY,
    queryFn: () => readWhenAppActive(isAppActive, readStudyToday),
    rereadOnFocus: 'always',
    classifyFailure: classifyStudyRead,
  });
  return data ?? NOTHING;
}
