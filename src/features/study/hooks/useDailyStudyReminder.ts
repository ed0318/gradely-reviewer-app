import { useCallback, useEffect, useRef, useState } from 'react';
import { useReminderPermission } from '@/features/exams/hooks/useReminderPermission';
import { moveStudyReminder, turnOffStudyReminder, turnOnStudyReminder } from '../studyReminderActions';
import type { DailyReminder } from '../studyTypes';

/**
 * The daily reminder switch and time. Turning it on asks the phone for
 * notification permission at that moment (never earlier), through the same
 * flow as an exam's reminder. A denial leaves the switch off. When the phone
 * will not ask again, or permission was taken away later, the switch shows
 * off and `isBlocked` says to show the note with Open settings. When the phone
 * has permission but will not take the notification, the switch stays off and
 * `isScheduleFailed` says to show a short note.
 */
export function useDailyStudyReminder(reminder: DailyReminder) {
  const { permission, ask, openPhoneSettings } = useReminderPermission();
  const [wasDenied, setWasDenied] = useState(false);
  const [isScheduleFailed, setIsScheduleFailed] = useState(false);
  const isBusyRef = useRef(false);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isPhoneBlocked = permission !== null && !permission.isGranted && !permission.canAsk;
  const isOn = reminder.isOn && permission?.isGranted !== false;
  const isBlocked = isPhoneBlocked && (reminder.isOn || wasDenied);

  const toggle = useCallback(
    (next: boolean) => {
      if (isBusyRef.current) return;
      isBusyRef.current = true;
      void (async () => {
        if (!next) {
          await turnOffStudyReminder();
          if (isMountedRef.current) {
            setWasDenied(false);
            setIsScheduleFailed(false);
          }
          return;
        }
        const answer = permission?.isGranted ? permission : await ask();
        if (!answer?.isGranted) {
          if (isMountedRef.current) setWasDenied(true);
          return;
        }
        const isScheduled = await turnOnStudyReminder();
        if (!isMountedRef.current) return;
        setWasDenied(false);
        setIsScheduleFailed(!isScheduled);
      })()
        .catch((error: unknown) => console.warn('[reviewer] study reminder not changed', error))
        .finally(() => {
          isBusyRef.current = false;
        });
    },
    [ask, permission],
  );

  const saveTime = useCallback(
    (time: { hour: number; minute: number }) => {
      void moveStudyReminder(time).catch((error: unknown) => console.warn('[reviewer] study reminder time not saved', error));
    },
    [],
  );

  return { isOn, isBlocked, isScheduleFailed, toggle, saveTime, openPhoneSettings };
}
