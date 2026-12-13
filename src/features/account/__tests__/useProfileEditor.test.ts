import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountUser } from '@/api/auth';
import type { Profile } from '@/db/records';
import type { AccountProfileChange } from '../actions';

/**
 * The Profile screen's city (AC10): changing it makes the screen dirty, Save sends the city only when it
 * changed (never empty or null), going back to the saved city is not a change, and an offline Save keeps
 * the draft and says so.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));

let session: { kind: 'signed_in'; account: { id: string; publicId?: string; email: string; firstName: string; lastName: string }; profile: Profile };
const applyServerAccount = vi.fn(async (_user: AccountUser) => undefined);
const applyProfile = vi.fn();
vi.mock('@/state/AccountProvider', () => ({
  useSignedInSession: () => session,
  useAccount: () => ({ applyServerAccount, applyProfile, serverAccount: null }),
}));
vi.mock('@/components/ConfirmDeleteModal', () => ({ useConfirmDelete: () => ({ confirmDelete: vi.fn(), confirmModal: null }), afterModalDismiss: vi.fn() }));
vi.mock('@/db/client', () => ({ queueWrite: async (work: (database: object) => Promise<unknown>) => work({}) }));
vi.mock('@/db/repositories/account', () => ({ saveProfilePhotoPath: vi.fn(async () => undefined) }));

const saveAccountProfile = vi.fn<(change: AccountProfileChange) => Promise<AccountUser>>();
vi.mock('../actions', () => ({
  saveAccountProfile: (change: AccountProfileChange) => saveAccountProfile(change),
  deleteAccountOnServer: vi.fn(),
  finishAccountDeletion: vi.fn(),
}));
vi.mock('../profilePhoto', () => ({
  deletePhotoFile: vi.fn(),
  pickProfilePhoto: vi.fn(),
  resolvePhotoUri: (path: string | null) => (path ? `file:///documents/${path}` : null),
  PhotoPermissionError: class PhotoPermissionError extends Error {},
}));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert } = await import('@/testing/reactNativeStub');
const { ApiError, OfflineError } = await import('@/api/errors');
const { useProfileEditor } = await import('../hooks/useProfileEditor');

const VALENZUELA_CODE = '1381600000';
const SAN_JOSE_CODE = '0401000000';

const USER: AccountUser = {
  id: 'account-ana',
  publicId: 'AnaR7x2',
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Reyes',
  isEmailVerified: true,
  hasPassword: true,
  hasGoogle: false,
  hasApple: false,
  balanceUnits: 0,
};

function openProfile(profile: Partial<Profile> = {}) {
  session = {
    kind: 'signed_in',
    account: { id: 'account-ana', publicId: 'AnaR7x2', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes' },
    profile: { accountId: 'account-ana', email: 'ana@example.com', firstName: 'Ana', lastName: 'Reyes', photoPath: null, placeCode: VALENZUELA_CODE, ...profile },
  };
  return renderHook(() => useProfileEditor());
}

beforeEach(() => {
  vi.clearAllMocks();
  saveAccountProfile.mockResolvedValue(USER);
});
afterEach(() => cleanupHooks());

describe('the User ID on Profile', () => {
  it('AC7: comes from the snapshot, so it shows offline', () => {
    expect(openProfile().result.publicId).toBe('AnaR7x2');
  });

  it('AC7: is null with no ID in the snapshot and none from the server yet', () => {
    openProfile();
    session = { ...session, account: { ...session.account, publicId: undefined } };
    expect(renderHook(() => useProfileEditor()).result.publicId).toBeNull();
  });
});

describe('the city on Profile', () => {
  it('shows the saved city with Save off until something changes', () => {
    const hook = openProfile();
    expect(hook.result).toMatchObject({ placeCode: VALENZUELA_CODE, isDirty: false, canSave: false });
  });

  it('a changed city enables Save and is the only thing that sends a place', async () => {
    const hook = openProfile();
    hook.result.setPlaceCode(SAN_JOSE_CODE);
    expect(hook.result).toMatchObject({ isDirty: true, canSave: true });

    hook.result.save();
    await settle();
    expect(saveAccountProfile).toHaveBeenCalledWith({ firstName: 'Ana', lastName: 'Reyes', placeCode: SAN_JOSE_CODE });
    expect(applyServerAccount).toHaveBeenCalledWith(USER);
  });

  it('a name-only change sends no place, so a city set on another phone is not overwritten', async () => {
    const hook = openProfile();
    hook.result.setLastName('Cruz');
    hook.result.save();
    await settle();
    expect(saveAccountProfile).toHaveBeenCalledTimes(1);
    const change = saveAccountProfile.mock.calls[0][0];
    expect(change.placeCode).toBeUndefined();
    expect(change).toMatchObject({ firstName: 'Ana', lastName: 'Cruz' });
  });

  it('picking a city and then the saved one again is not a change', () => {
    const hook = openProfile();
    hook.result.setPlaceCode(SAN_JOSE_CODE);
    hook.result.setPlaceCode(VALENZUELA_CODE);
    expect(hook.result).toMatchObject({ isDirty: false, canSave: false });
  });

  it('a legacy profile with no city on the phone sends no place for a name change, never null', async () => {
    const hook = openProfile({ placeCode: null });
    expect(hook.result.placeCode).toBeNull();
    hook.result.setFirstName('Anna');
    hook.result.save();
    await settle();
    const change = saveAccountProfile.mock.calls[0][0];
    expect('placeCode' in change ? change.placeCode : undefined).toBeUndefined();
  });

  it('a photo-only change does not call the server at all', async () => {
    const hook = openProfile({ photoPath: 'profile/old.jpg' });
    const { lastAlertButtons } = await import('@/testing/reactNativeStub');
    hook.result.openPhotoMenu();
    lastAlertButtons()
      .find((button) => button.text === 'Remove photo')
      ?.onPress?.();
    expect(hook.result.isDirty).toBe(true);
    hook.result.save();
    await settle();
    expect(saveAccountProfile).not.toHaveBeenCalled();
    expect(applyProfile).toHaveBeenCalledWith(expect.objectContaining({ photoPath: null, placeCode: VALENZUELA_CODE }));
  });

  it('offline Save shows the connection error and keeps the draft city (AC10)', async () => {
    saveAccountProfile.mockRejectedValueOnce(new OfflineError());
    const hook = openProfile();
    hook.result.setPlaceCode(SAN_JOSE_CODE);
    hook.result.save();
    await settle();

    expect(Alert.alert).toHaveBeenCalledWith('Your changes were not saved', 'Connect to the internet and tap Save again. Nothing was changed yet.');
    expect(hook.result).toMatchObject({ placeCode: SAN_JOSE_CODE, isDirty: true, canSave: true, isSaving: false, isSaved: false });
    expect(applyServerAccount).not.toHaveBeenCalled();
  });

  it('a refused city (422 on place.*) says to pick it again', async () => {
    saveAccountProfile.mockRejectedValueOnce(new ApiError(422, 'validation_failed', 'Invalid.', { 'place.region': ['The place.region field is required.'] }));
    const hook = openProfile();
    hook.result.setPlaceCode(SAN_JOSE_CODE);
    hook.result.save();
    await settle();
    expect(Alert.alert).toHaveBeenCalledWith('Your changes were not saved', 'That city could not be saved. Pick it again.');
  });

  it('a second Save while one is out sends nothing more', async () => {
    let answer: (user: AccountUser) => void = () => undefined;
    saveAccountProfile.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const hook = openProfile();
    hook.result.setPlaceCode(SAN_JOSE_CODE);
    hook.result.save();
    hook.result.save();
    answer(USER);
    await settle();
    expect(saveAccountProfile).toHaveBeenCalledTimes(1);
  });
});
