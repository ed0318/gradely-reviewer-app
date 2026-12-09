import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useIsAppActive } from '@/state/useIsAppActive';
import { computeStreak, countQuestionsOn, toLocalDay } from '../studyCalendar';
import { useStudyChangeVersion } from '../studyChangeSignal';
import { DEFAULT_STUDY_SETTINGS } from '../studyFileParsing';
import { readStudyLog, readStudySettings } from '../studyFiles';
import type { LocalDay, StudySettings } from '../studyTypes';

export type StudyToday = {
  /** Home waits for the first read, so its Study goals card never pops in. */
  status: 'loading' | 'ready';
  settings: StudySettings;
  today: LocalDay;
  /** Exam items finished plus cards marked today. */
  count: number;
  streak: number;
};

const NOTHING: StudyToday = { status: 'loading', settings: DEFAULT_STUDY_SETTINGS, today: toLocalDay(Date.now()), count: 0, streak: 0 };

/**
 * Home's study numbers. Read when Home comes into view, when the app returns
 * to the front (so a night's rollover moves the day on) and when anything
 * saves study data. Later reads replace the numbers in place with no loading
 * state. A read that fails gives the defaults: no card, never an error.
 */
export function useStudyToday(): StudyToday {
  const changeVersion = useStudyChangeVersion();
  const isAppActive = useIsAppActive();
  const [state, setState] = useState<StudyToday>(NOTHING);

  useFocusEffect(
    useCallback(() => {
      if (!isAppActive) return undefined;
      let isActive = true;
      void Promise.all([readStudySettings(), readStudyLog()])
        .then(([settings, days]) => {
          const today = toLocalDay(Date.now());
          return { status: 'ready' as const, settings, today, count: countQuestionsOn(days, today), streak: computeStreak(days, today) };
        })
        .catch((error: unknown) => {
          console.warn('[reviewer] study numbers not read', error);
          return { ...NOTHING, status: 'ready' as const, today: toLocalDay(Date.now()) };
        })
        .then((next) => {
          if (isActive) setState(next);
        });
      return () => {
        isActive = false;
      };
      // `changeVersion` is a trigger: study data was saved elsewhere.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [changeVersion, isAppActive]),
  );

  return state;
}
