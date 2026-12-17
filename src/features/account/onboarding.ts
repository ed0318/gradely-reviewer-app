import { queueWrite } from '@/db/client';
import { saveLowPointsAlertSettings, saveProfilePhotoPath } from '@/db/repositories/account';
import { insertTopic } from '@/db/repositories/topics';
import { createId } from '@/lib/ids';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import type { AccountUser } from '@/api/auth';
import { requestEducationLevel, type EducationLevel } from '@/api/educationLevel';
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
  /** What they are reviewing for: set free here only when the server has no level yet, so setup can never be a paid change. */
  educationLevel: EducationLevel;
  educationLevelOther: string | null;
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
  const saved = await saveAccountProfile({ firstName: answers.firstName, lastName: answers.lastName, placeCode: answers.placeCode });
  const user = saved.educationLevel === null ? await setFirstEducationLevel(saved, answers) : saved;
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

/** The first pick is free (`first_set`). Called only when the server says it has none, so it can never charge. */
async function setFirstEducationLevel(user: AccountUser, answers: OnboardingAnswers): Promise<AccountUser> {
  const change = await requestEducationLevel({ level: answers.educationLevel, otherText: answers.educationLevelOther, expectedLevel: user.educationLevel ?? null, idempotencyKey: createId() });
  return { ...user, educationLevel: change.level, educationLevelOther: change.otherText, balanceUnits: change.balanceUnits, sendableUnits: change.sendableUnits ?? user.sendableUnits };
}
