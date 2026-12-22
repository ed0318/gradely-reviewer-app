import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import type { Profile, Settings } from '@/db/records';
import type { AccountSnapshot } from '../accountSnapshot';
import type { OnboardingAnswers } from '../onboarding';

/**
 * The setup screen's hook: what the Who step starts from (a Google name, an empty email account),
 * when Next turns on, what Finish saves for the low-points alert (always Off, the phone's threshold kept), and what Finish setup does online,
 * offline, on a refused city and on a double tap (AC1, AC2, AC4, AC5, TA1).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/state/useBackThroughSteps', () => ({ useBackThroughSteps: () => undefined }));

let session: { kind: 'onboarding'; account: AccountSnapshot; profile: Profile };
const applyServerAccount = vi.fn(async (_user: AccountUser) => undefined);
vi.mock('@/state/AccountProvider', () => ({
  useSignedInSession: () => session,
  useAccount: () => ({ applyServerAccount }),
}));

let savedSettings: Pick<Settings, 'lowPointsAlertOn' | 'lowPointsThresholdUnits'>;
vi.mock('@/db/client', () => ({ openDatabase: async () => ({}) }));
const settingsReads = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/db/repositories/account', () => ({
  getSettings: async () => {
    settingsReads.count += 1;
    return savedSettings;
  },
}));

const finishOnboarding = vi.fn<(answers: OnboardingAnswers) => Promise<AccountUser>>();
vi.mock('../onboarding', () => ({ finishOnboarding: (answers: OnboardingAnswers) => finishOnboarding(answers) }));
vi.mock('../actions', () => ({ signOutOfAccount: vi.fn(async () => undefined) }));
vi.mock('../profilePhoto', () => ({
  deletePhotoFile: vi.fn(),
  pickProfilePhoto: vi.fn(),
  resolvePhotoUri: (path: string | null) => (path ? `file:///documents/${path}` : null),
  PhotoPermissionError: class PhotoPermissionError extends Error {},
}));

const refreshAfterConflict = vi.fn(async (_apply: unknown) => undefined);
vi.mock('../refreshAfterLevelConflict', () => ({ refreshAccountAfterLevelConflict: (apply: unknown) => refreshAfterConflict(apply) }));

const saveNextVibrationChoice = vi.fn<(isOn: boolean) => Promise<void>>();
vi.mock('@/features/preferences/preferenceActions', () => ({ saveNextVibrationChoice: (isOn: boolean) => saveNextVibrationChoice(isOn) }));

const startTourOnFreshPhone = vi.fn();
vi.mock('@/features/tour/store', () => ({ startTourOnFreshPhone: () => startTourOnFreshPhone() }));

const noteWelcomePoints = vi.fn<() => Promise<void>>();
vi.mock('../noteWelcomePoints', () => ({ noteWelcomePoints: () => noteWelcomePoints() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { ApiError, OfflineError } = await import('@/api/errors');
const { LEVEL_CHANGED_ELSEWHERE, PLACE_REFUSED_IN_SETUP } = await import('../describeAccountError');
const { ONBOARDING_STEP_COUNT, useOnboarding } = await import('../hooks/useOnboarding');

const VALENZUELA_CODE = '1381600000';
const OFFLINE_LINE = 'Finishing setup needs a connection to save your name and city. Your answers are kept. Connect and try again.';

const NAMED_USER: AccountUser = {
  id: 'account-ana',
  publicId: 'AnaR7x2',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Reyes',
  isEmailVerified: true,
  hasPassword: false,
  hasGoogle: true,
  hasApple: false,
  balanceUnits: 0,
  place: { code: VALENZUELA_CODE, city: 'Valenzuela City', province: null, region: 'National Capital Region (NCR)' },
};

function openSetup(account: Partial<AccountSnapshot> = {}, profile: Partial<Profile> = {}) {
  const snapshot: AccountSnapshot = { id: 'account-ana', email: 'ana@example.com', firstName: '', lastName: '', placeCode: null, educationLevel: 'college', educationLevelOther: null, ...account };
  session = {
    kind: 'onboarding',
    account: snapshot,
    profile: { accountId: snapshot.id, email: snapshot.email, firstName: snapshot.firstName, lastName: snapshot.lastName, photoPath: null, placeCode: null, ...profile },
  };
  return renderHook(() => useOnboarding());
}

/** Fills step 1, then walks to the topic step. */
async function walkToTopicStep(hook: ReturnType<typeof openSetup>) {
  await settle();
  if (!hook.result.firstName) hook.result.setFirstName('Ana');
  if (!hook.result.lastName) hook.result.setLastName('Reyes');
  if (!hook.result.placeCode) hook.result.setPlaceCode(VALENZUELA_CODE);
  hook.result.goNext();
  hook.result.goNext();
  expect(hook.result.step).toBe(3);
}

beforeEach(() => {
  vi.clearAllMocks();
  savedSettings = { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 };
  settingsReads.count = 0;
  finishOnboarding.mockResolvedValue(NAMED_USER);
  noteWelcomePoints.mockResolvedValue(undefined);
});
afterEach(() => cleanupHooks());

describe('the Who step', () => {
  it('starts empty for a new email account, with Next off and every missing field named for a screen reader', async () => {
    const hook = openSetup();
    await settle();
    expect(hook.result).toMatchObject({ step: 1, firstName: '', lastName: '', placeCode: null, canContinue: false });
    expect(hook.result.missingFieldsHint).toBe('Still needed: first name, last name and city.');
  });

  it('prefills a Google or Apple name, still editable, and keeps Next off until a city is picked', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await settle();
    expect(hook.result).toMatchObject({ firstName: 'Ana', lastName: 'Reyes', placeCode: null, canContinue: false });
    expect(hook.result.missingFieldsHint).toBe('Still needed: city.');

    hook.result.setPlaceCode(VALENZUELA_CODE);
    expect(hook.result.canContinue).toBe(true);
    expect(hook.result.missingFieldsHint).toBeNull();

    hook.result.setFirstName('Ana Marie');
    expect(hook.result.firstName).toBe('Ana Marie');
  });

  it('counts a whitespace-only name as missing', async () => {
    const hook = openSetup({ firstName: '   ', lastName: 'Reyes' });
    await settle();
    hook.result.setPlaceCode(VALENZUELA_CODE);
    expect(hook.result.canContinue).toBe(false);
    expect(hook.result.missingFieldsHint).toBe('Still needed: first name.');
  });

  it("starts from the phone's city when the account comes back to setup with one", async () => {
    const hook = openSetup({ firstName: '', lastName: '' }, { placeCode: VALENZUELA_CODE });
    await settle();
    expect(hook.result.placeCode).toBe(VALENZUELA_CODE);
    expect(hook.result.missingFieldsHint).toBe('Still needed: first name and last name.');
  });
});

describe('the steps', () => {
  it('is three: Who, Level, First topic', () => {
    expect(ONBOARDING_STEP_COUNT).toBe(3);
  });

  it('Next walks 1, 2, 3 and Back walks them in reverse, never below 1', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' }, { placeCode: VALENZUELA_CODE });
    await settle();
    expect(hook.result.step).toBe(1);
    hook.result.goNext();
    expect(hook.result.step).toBe(2);
    hook.result.goNext();
    expect(hook.result.step).toBe(3);
    expect(finishOnboarding).not.toHaveBeenCalled();
    hook.result.goBack();
    expect(hook.result.step).toBe(2);
    hook.result.goBack();
    expect(hook.result.step).toBe(1);
  });

  it('an account with a name and city but no level starts at the level step (2), and Next from there reaches the last step (3)', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes', educationLevel: null }, { placeCode: VALENZUELA_CODE });
    await settle();
    expect(hook.result.step).toBe(2);
    expect(hook.result.canContinue).toBe(false);
    expect(hook.result.missingFieldsHint).toBe('Pick what you are reviewing for to continue.');
    hook.result.setEducationLevel('college');
    expect(hook.result.canContinue).toBe(true);
    hook.result.goNext();
    expect(hook.result.step).toBe(3);
  });

  it('exposes no alert or vibration choice any more', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await settle();
    expect(hook.result).not.toHaveProperty('isAlertOn');
    expect(hook.result).not.toHaveProperty('toggleAlert');
    expect(hook.result).not.toHaveProperty('toggleVibration');
  });
});

describe('the low-points alert at Finish', () => {
  it('is saved Off, with the threshold the phone already has (40 units = 10 points)', async () => {
    savedSettings = { lowPointsAlertOn: true, lowPointsThresholdUnits: 40 };
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.skipTopic();
    await settle();
    expect(finishOnboarding.mock.calls[0][0]).toMatchObject({ isLowPointsAlertOn: false, lowPointsThresholdPoints: 10 });
  });

  it('sends the default 20 points when the settings cannot be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    savedSettings = undefined as unknown as Settings;
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.skipTopic();
    await settle();
    expect(finishOnboarding.mock.calls[0][0]).toMatchObject({ isLowPointsAlertOn: false, lowPointsThresholdPoints: 20 });
    warn.mockRestore();
  });

  it("reads the phone once when setup opens ('settings', 'onboarding'), and not again on a step or a return to the front", async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await settle();
    expect(settingsReads.count).toBe(1);
    hook.result.setPlaceCode(VALENZUELA_CODE);
    hook.result.goNext();
    hook.blur();
    hook.focus();
    await settle();
    expect(settingsReads.count).toBe(1);
  });

  it('sets nothing when setup closes while the read is out', async () => {
    const hook = openSetup();
    hook.unmount();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('touches no vibration preference', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.goNext();
    await settle();
    expect(applyServerAccount).toHaveBeenCalledWith(NAMED_USER);
    expect(saveNextVibrationChoice).not.toHaveBeenCalled();
  });
});

describe('Finish setup', () => {
  it('sends the name and city, applies the account, then opens the tour (AC4, TA1)', async () => {
    const order: string[] = [];
    applyServerAccount.mockImplementation(async () => {
      order.push('account');
    });
    startTourOnFreshPhone.mockImplementation(() => order.push('tour'));
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.setTopicTitle('Anatomy');

    hook.result.goNext();
    await settle();

    expect(finishOnboarding).toHaveBeenCalledTimes(1);
    expect(finishOnboarding.mock.calls[0][0]).toMatchObject({
      firstName: 'Ana',
      lastName: 'Reyes',
      placeCode: VALENZUELA_CODE,
      photoPath: null,
      firstTopic: { title: 'Anatomy', subjectLabel: '' },
    });
    expect(applyServerAccount).toHaveBeenCalledWith(NAMED_USER);
    expect(order).toEqual(['account', 'tour']);
    expect(hook.result.errorMessage).toBeNull();
  });

  it('creates no topic when the topic step is skipped, even with a title typed (AC8)', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.setTopicTitle('Anatomy');

    hook.result.skipTopic();
    await settle();
    expect(finishOnboarding.mock.calls[0][0].firstTopic).toBeNull();
  });

  it('offline: shows the city-aware line, keeps every answer, opens no tour, and finishes on the next tap online (AC5)', async () => {
    finishOnboarding.mockRejectedValueOnce(new OfflineError());
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.setTopicTitle('Anatomy');

    hook.result.goNext();
    await settle();
    expect(hook.result).toMatchObject({
      step: 3,
      errorMessage: OFFLINE_LINE,
      isFinishing: false,
      firstName: 'Ana',
      lastName: 'Reyes',
      placeCode: VALENZUELA_CODE,
      topicTitle: 'Anatomy',
    });
    expect(applyServerAccount).not.toHaveBeenCalled();
    expect(startTourOnFreshPhone).not.toHaveBeenCalled();

    hook.result.goNext();
    await settle();
    expect(finishOnboarding).toHaveBeenCalledTimes(2);
    expect(hook.result.errorMessage).toBeNull();
    expect(startTourOnFreshPhone).toHaveBeenCalledTimes(1);
  });

  it('a refused city (422 on place.code) says to go back to step 1 and pick it again (C6)', async () => {
    finishOnboarding.mockRejectedValueOnce(new ApiError(422, 'validation_failed', 'The given data was invalid.', { 'place.code': ['The place.code field format is invalid.'] }));
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);

    hook.result.goNext();
    await settle();
    expect(hook.result.errorMessage).toBe(PLACE_REFUSED_IN_SETUP);
    expect(startTourOnFreshPhone).not.toHaveBeenCalled();
  });

  it('a level changed on another phone (409 level_changed_elsewhere) refreshes the account and asks to check and try again', async () => {
    finishOnboarding.mockRejectedValueOnce(new ApiError(409, 'level_changed_elsewhere', 'Your level was changed on another device.'));
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);

    hook.result.goNext();
    await settle();
    expect(refreshAfterConflict).toHaveBeenCalledWith(applyServerAccount);
    expect(hook.result.errorMessage).toBe(LEVEL_CHANGED_ELSEWHERE);
  });

  it('is busy while the request is out, so the button can block a second tap', async () => {
    const answer = deferred<AccountUser>();
    finishOnboarding.mockReturnValueOnce(answer.promise);
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);

    hook.result.goNext();
    expect(hook.result.isFinishing).toBe(true);
    answer.resolve(NAMED_USER);
    await settle();
    expect(hook.result.isFinishing).toBe(false);
  });

  // Regression (QA): `finish` once had no in-flight guard, so a second Finish or Skip reaching the hook before the
  // button redrew as busy sent a second PATCH /me and inserted the first topic twice.
  it('sends one request and makes one first topic when Finish setup is called again before the first answer (AC5)', async () => {
    const answer = deferred<AccountUser>();
    finishOnboarding.mockReturnValue(answer.promise);
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.setTopicTitle('Anatomy');

    hook.result.goNext();
    expect(hook.result.isFinishing).toBe(true);
    hook.result.goNext();
    answer.resolve(NAMED_USER);
    await settle();

    expect(finishOnboarding).toHaveBeenCalledTimes(1);
  });

  it('a Skip tapped while Finish setup is out sends nothing more', async () => {
    const answer = deferred<AccountUser>();
    finishOnboarding.mockReturnValue(answer.promise);
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);

    hook.result.goNext();
    hook.result.skipTopic();
    answer.resolve(NAMED_USER);
    await settle();
    expect(finishOnboarding).toHaveBeenCalledTimes(1);
  });

  it('sets nothing after the screen has gone (the navigator swaps it for Home)', async () => {
    const answer = deferred<AccountUser>();
    finishOnboarding.mockReturnValueOnce(answer.promise);
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);

    hook.result.goNext();
    hook.unmount();
    answer.reject(new OfflineError());
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('the welcome points notice', () => {
  it('Finish reads the points history once, after setup is saved', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    expect(noteWelcomePoints).not.toHaveBeenCalled();
    hook.result.goNext();
    await settle();
    expect(noteWelcomePoints).toHaveBeenCalledTimes(1);
  });

  it('the Skip path reads it too', async () => {
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.skipTopic();
    await settle();
    expect(noteWelcomePoints).toHaveBeenCalledTimes(1);
  });

  it('reads nothing when Finish fails, and once on the retry', async () => {
    finishOnboarding.mockRejectedValueOnce(new OfflineError());
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.goNext();
    await settle();
    expect(noteWelcomePoints).not.toHaveBeenCalled();
    hook.result.goNext();
    await settle();
    expect(noteWelcomePoints).toHaveBeenCalledTimes(1);
  });

  it('a slow read never holds setup back: the account is applied and the tour opens while it is out', async () => {
    const pending = deferred<void>();
    noteWelcomePoints.mockReturnValue(pending.promise);
    const hook = openSetup({ firstName: 'Ana', lastName: 'Reyes' });
    await walkToTopicStep(hook);
    hook.result.goNext();
    await settle();
    expect(applyServerAccount).toHaveBeenCalledWith(NAMED_USER);
    expect(startTourOnFreshPhone).toHaveBeenCalledTimes(1);
    expect(hook.result.errorMessage).toBeNull();
    pending.resolve();
  });
});
