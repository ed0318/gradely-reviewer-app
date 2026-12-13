import { queueWrite } from '@/db/client';
import { deleteFutureNotices } from '@/db/repositories/notices';
import { readStudySettings } from '@/features/study/studyFiles';
import { catchUpStudyNotices, keepStudyNoticesInStep } from './studyNotices';
import { serverNow } from '@/lib/serverClock';

/**
 * Before a restore schedules the reminders again: the study occurrences that rang up to now are logged (the
 * restore cancelled the reminder, but they did ring), then every exam and study row still to come is
 * dropped, because scheduling logs them again under their new notification ids. Never throws.
 */
export async function clearFutureNoticesBeforeReschedule(now: number = serverNow()): Promise<void> {
  try {
    const { reminder } = await readStudySettings();
    if (reminder.isOn) await keepStudyNoticesInStep(() => catchUpStudyNotices(reminder, now));
    // No announcement: a restore marks every query stale when it ends.
    await queueWrite((database) => deleteFutureNotices(database, now, { kinds: ['exam', 'study'] }));
  } catch (error) {
    console.warn('[reviewer] notifications not reset after a restore', error);
  }
}
