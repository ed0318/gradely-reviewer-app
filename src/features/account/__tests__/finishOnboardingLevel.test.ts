import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import type { EducationLevelChange } from '@/api/educationLevel';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import type { AccountProfileChange } from '../actions';

/**
 * Setup's level step is the free first pick (D-C3): it is sent only when the server has no level, it never charges,
 * and it never erases what the phone already holds (an account sent back through setup keeps its topics).
 */

let database: TestDatabase;
vi.mock('@/db/client', () => ({
  openDatabase: async () => database,
  queueWrite: async <T,>(work: (writer: TestDatabase) => Promise<T>) => work(database),
}));
vi.mock('../profilePhoto', () => ({ deletePhotoFile: vi.fn() }));
vi.mock('@/lib/ids', () => ({ createId: () => 'generated-id' }));
vi.mock('@/api/educationLevel', () => ({ requestEducationLevel: vi.fn() }));
vi.mock('@/features/preferences/preferenceActions', () => ({ saveLevelResetPending: vi.fn(async () => undefined) }));
vi.mock('@/notifications/examReminders', () => ({ cancelHeldExamReminders: vi.fn(async () => undefined) }));
vi.mock('@/features/study/studyFiles', () => ({ deleteStudyProgressFiles: vi.fn(async () => undefined) }));

const saveAccountProfile = vi.fn<(change: AccountProfileChange) => Promise<AccountUser>>();
vi.mock('../actions', () => ({ saveAccountProfile: (change: AccountProfileChange) => saveAccountProfile(change) }));

const { finishOnboarding } = await import('../onboarding');
const { requestEducationLevel } = await import('@/api/educationLevel');
const { saveLevelResetPending } = await import('@/features/preferences/preferenceActions');
const { cancelHeldExamReminders } = await import('@/notifications/examReminders');
const { deleteStudyProgressFiles } = await import('@/features/study/studyFiles');
const { OfflineError } = await import('@/api/errors');
const { saveProfile } = await import('@/db/repositories/account');
const { countTopics, insertTopic } = await import('@/db/repositories/topics');

const NO_LEVEL: AccountUser = {
  id: 'account-ana',
  publicId: 'AnaR7x2',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Reyes',
  isEmailVerified: true,
  hasPassword: true,
  hasGoogle: false,
  hasApple: false,
  balanceUnits: 120,
  educationLevel: null,
};

const ANSWERS = {
  firstName: 'Ana',
  lastName: 'Reyes',
  photoPath: null,
  placeCode: '1381600000',
  educationLevel: 'high_school' as const,
  educationLevelOther: null,
  isLowPointsAlertOn: false,
  lowPointsThresholdPoints: 15,
  firstTopic: null,
};

const firstSet = (level: EducationLevelChange['level'], otherText: string | null = null): EducationLevelChange => ({
  level,
  otherText,
  outcome: 'first_set',
  chargeId: null,
  unitsCharged: 0,
  balanceUnits: 120,
  isReplay: false,
});

beforeEach(async () => {
  vi.clearAllMocks();
  database = await openMigratedMemoryDatabase();
  await saveProfile(database, { accountId: 'account-ana', email: 'ana@example.com', firstName: '', lastName: '', photoPath: null, placeCode: null });
  await insertTopic(database, { id: 'kept', title: 'Kept topic', subjectLabel: null, generalDirections: '', source: 'own', sourceRef: null, createdAt: 1, updatedAt: 1 });
  saveAccountProfile.mockResolvedValue(NO_LEVEL);
});

describe('the level in setup (the free first pick)', () => {
  it('sends the pick once and shows it, with the balance untouched', async () => {
    vi.mocked(requestEducationLevel).mockResolvedValue(firstSet('high_school'));
    const user = await finishOnboarding(ANSWERS, 1_700_000_000_000);

    expect(requestEducationLevel).toHaveBeenCalledTimes(1);
    expect(requestEducationLevel).toHaveBeenCalledWith({ level: 'high_school', otherText: null, expectedLevel: null, idempotencyKey: 'generated-id' });
    expect(user).toMatchObject({ educationLevel: 'high_school', educationLevelOther: null, balanceUnits: 120 });
  });

  it('erases nothing and starts no level reset', async () => {
    vi.mocked(requestEducationLevel).mockResolvedValue(firstSet('high_school'));
    await finishOnboarding(ANSWERS, 1_700_000_000_000);

    expect(await countTopics(database)).toBe(1);
    expect(saveLevelResetPending).not.toHaveBeenCalled();
    expect(cancelHeldExamReminders).not.toHaveBeenCalled();
    expect(deleteStudyProgressFiles).not.toHaveBeenCalled();
  });

  it('sends the typed words for Other', async () => {
    vi.mocked(requestEducationLevel).mockResolvedValue(firstSet('other', 'Bar exam'));
    const user = await finishOnboarding({ ...ANSWERS, educationLevel: 'other', educationLevelOther: 'Bar exam' }, 1_700_000_000_000);

    expect(requestEducationLevel).toHaveBeenCalledWith({ level: 'other', otherText: 'Bar exam', expectedLevel: null, idempotencyKey: 'generated-id' });
    expect(user).toMatchObject({ educationLevel: 'other', educationLevelOther: 'Bar exam' });
  });

  it('sends nothing when the server already has a level, so setup can never be a paid change', async () => {
    const hasLevel = { ...NO_LEVEL, educationLevel: 'college' as const };
    saveAccountProfile.mockResolvedValue(hasLevel);
    const user = await finishOnboarding(ANSWERS, 1_700_000_000_000);

    expect(requestEducationLevel).not.toHaveBeenCalled();
    expect(user).toBe(hasLevel);
    expect(await countTopics(database)).toBe(1);
  });

  it('writes nothing to the phone when the pick gets no answer', async () => {
    vi.mocked(requestEducationLevel).mockRejectedValue(new OfflineError());
    await expect(finishOnboarding({ ...ANSWERS, firstTopic: { title: 'New one', subjectLabel: '' } }, 1_700_000_000_000)).rejects.toBeInstanceOf(OfflineError);

    expect(await countTopics(database)).toBe(1);
  });
});
