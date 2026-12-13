import { queueWrite } from '@/db/client';
import { saveLowPointsAlertSettings, saveProfilePhotoPath } from '@/db/repositories/account';
import { insertTopic } from '@/db/repositories/topics';
import { createId } from '@/lib/ids';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import type { AccountUser } from '@/api/auth';
import { saveAccountProfile } from './actions';
import { deletePhotoFile } from './profilePhoto';
import { serverNow } from '@/lib/serverClock';

export type OnboardingAnswers = {
  firstName: string;
  lastName: string;
  /** Relative path of the picture to keep, or null for none. */
  photoPath: string | null;
  /** The picture the phone has now (an account sent back through setup). It is replaced or removed when `photoPath` differs, and its file deleted. */
  previousPhotoPath?: string | null;
  /** The PSGC code of the city picked on the Who step. */
  placeCode: string;
  isLowPointsAlertOn: boolean;
  lowPointsThresholdPoints: number;
  firstTopic: { title: string; subjectLabel: string } | null;
};

/**
 * Finishes setup. The name and city go to the server first (it is the one step that
 * needs a connection, and it is what ends onboarding); the rest stays on the phone.
 */
export async function finishOnboarding(answers: OnboardingAnswers, now: number = serverNow()): Promise<AccountUser> {
  const previousPhotoPath = answers.previousPhotoPath ?? null;
  const isPhotoChanged = answers.photoPath !== previousPhotoPath;
  const user = await saveAccountProfile({ firstName: answers.firstName, lastName: answers.lastName, placeCode: answers.placeCode });
  await queueWrite(async (database) => {
    if (isPhotoChanged) await saveProfilePhotoPath(database, answers.photoPath);
    await saveLowPointsAlertSettings(database, {
      lowPointsAlertOn: answers.isLowPointsAlertOn,
      lowPointsThresholdUnits: answers.lowPointsThresholdPoints * UNITS_PER_POINT,
    });
    if (answers.firstTopic) {
      await insertTopic(database, {
        id: createId(),
        title: answers.firstTopic.title.trim(),
        subjectLabel: answers.firstTopic.subjectLabel.trim() || null,
        generalDirections: '',
        source: 'own',
        sourceRef: null,
        createdAt: now,
        updatedAt: now,
      });
    }
  });
  // The old file goes only once nothing points at it.
  if (isPhotoChanged && previousPhotoPath) deletePhotoFile(previousPhotoPath);
  return user;
}
