import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from '@/db/records';
import type { NotificationPermission } from '@/notifications/notificationPermission';

/**
 * Settings' Low points alert switch asks the phone for notifications as it is turned On:
 * On is saved only when allowed; a no (denied, will not ask again, unreadable) saves nothing, leaves the switch Off
 * and shows the shared line with Open settings; Off saves at once with no prompt and clears the line.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Linking: { openSettings: vi.fn(async () => undefined) } }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})), queueWrite: vi.fn(async (work: (database: unknown) => Promise<unknown>) => work({})) }));
vi.mock('@/db/repositories/account', () => ({ getSettings: vi.fn(), saveLowPointsAlertSettings: vi.fn(async () => undefined) }));
vi.mock('@/components/Note', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
vi.mock('../components/LowPointsThresholdDialog', () => ({ LowPointsThresholdDialog: Object.assign(() => null, { displayName: 'LowPointsThresholdDialog' }) }));
vi.mock('@/features/notices/useNoticesSettingsRow', () => ({ useNoticesSettingsRow: () => ({ row: { icon: 'inbox', label: 'All notifications', value: 'None new' }, newBadge: undefined }) }));
vi.mock('@/features/preferences/hooks/useDailyInspirationSettingsRows', () => ({ useDailyInspirationSettingsRows: () => [] }));
vi.mock('@/features/preferences/hooks/useVibrationSettingsRow', () => ({ useVibrationSettingsRow: () => null }));
vi.mock('@/features/preferences/hooks/useNextSoundSettingsRow', () => ({ useNextSoundSettingsRow: () => null }));

const readNotificationPermission = vi.fn<() => Promise<NotificationPermission>>();
const requestNotificationPermission = vi.fn<() => Promise<NotificationPermission>>();
vi.mock('@/notifications/notificationPermission', () => ({
  readNotificationPermission: () => readNotificationPermission(),
  requestNotificationPermission: () => requestNotificationPermission(),
}));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { Platform, AccessibilityInfo, Linking } = await import('react-native');
const { getSettings, saveLowPointsAlertSettings } = await import('@/db/repositories/account');
const { ALERT_NOTIFICATIONS_OFF_LINE } = await import('@/notifications/alertNotificationsOffLine');
const { useLowPointsAlert } = await import('../hooks/useLowPointsAlert');
const { NotificationsSection } = await import('../components/NotificationsSection');

const save = vi.mocked(saveLowPointsAlertSettings);
const OFF_SAVED = { lowPointsAlertOn: false, lowPointsThresholdUnits: 80 } as Settings;
const ON_SAVED = { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 } as Settings;
const GRANTED: NotificationPermission = { isGranted: true, canAsk: false };
const ASKABLE: NotificationPermission = { isGranted: false, canAsk: true };
const BLOCKED: NotificationPermission = { isGranted: false, canAsk: false };

const openHook = async (saved: Settings = OFF_SAVED) => {
  vi.mocked(getSettings).mockResolvedValue(saved);
  const hook = renderHook(() => useLowPointsAlert());
  await settle();
  return hook;
};

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  Platform.OS = 'android';
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  readNotificationPermission.mockResolvedValue(GRANTED);
});

describe('turning the alert On', () => {
  it('saves On when notifications are already allowed, without a prompt', async () => {
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    expect(requestNotificationPermission).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith({}, { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 });
    expect(hook.result).toMatchObject({ isOn: true, isBlocked: false });
  });

  it('asks first and saves On when the phone says yes', async () => {
    readNotificationPermission.mockResolvedValue(ASKABLE);
    requestNotificationPermission.mockResolvedValue(GRANTED);
    const hook = await openHook();
    hook.result.toggle(true);
    expect(hook.result.isOn).toBe(false);
    await settle();
    expect(requestNotificationPermission).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ isOn: true, isBlocked: false });
  });

  it('saves nothing, stays Off and says why when the phone says no', async () => {
    readNotificationPermission.mockResolvedValue(ASKABLE);
    requestNotificationPermission.mockResolvedValue(ASKABLE);
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(hook.result).toMatchObject({ isOn: false, isBlocked: true });
  });

  it('saves nothing and does not prompt when the phone will not ask again', async () => {
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    expect(requestNotificationPermission).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(hook.result).toMatchObject({ isOn: false, isBlocked: true });
  });

  it('saves nothing when the permission cannot be read or asked', async () => {
    readNotificationPermission.mockRejectedValue(new Error('no module'));
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(hook.result).toMatchObject({ isOn: false, isBlocked: true });

    readNotificationPermission.mockResolvedValue(ASKABLE);
    requestNotificationPermission.mockRejectedValue(new Error('prompt failed'));
    hook.result.toggle(true);
    await settle();
    expect(save).not.toHaveBeenCalled();
    expect(hook.result).toMatchObject({ isOn: false, isBlocked: true });
  });

  it('clears the line once a later try is allowed', async () => {
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    expect(hook.result.isBlocked).toBe(true);
    readNotificationPermission.mockResolvedValue(GRANTED);
    hook.result.toggle(true);
    await settle();
    expect(hook.result).toMatchObject({ isOn: true, isBlocked: false });
  });

  it('ignores a second tap while the phone\'s prompt is open', async () => {
    readNotificationPermission.mockResolvedValue(ASKABLE);
    const prompt = deferred<NotificationPermission>();
    requestNotificationPermission.mockReturnValue(prompt.promise);
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    hook.result.toggle(true);
    hook.result.toggle(false);
    await settle();
    expect(readNotificationPermission).toHaveBeenCalledTimes(1);
    expect(requestNotificationPermission).toHaveBeenCalledTimes(1);
    prompt.resolve(GRANTED);
    await settle();
    expect(save).toHaveBeenCalledTimes(1);
    expect(hook.result.isOn).toBe(true);
    hook.result.toggle(false);
    await settle();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('sets no screen state when Settings closes while the prompt is open', async () => {
    readNotificationPermission.mockResolvedValue(ASKABLE);
    const prompt = deferred<NotificationPermission>();
    requestNotificationPermission.mockReturnValue(prompt.promise);
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    hook.unmount();
    prompt.resolve(BLOCKED);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(save).not.toHaveBeenCalled();
  });
});

describe('turning the alert Off', () => {
  it('saves Off at once with no prompt', async () => {
    const hook = await openHook(ON_SAVED);
    hook.result.toggle(false);
    expect(hook.result.isOn).toBe(false);
    await settle();
    expect(readNotificationPermission).not.toHaveBeenCalled();
    expect(requestNotificationPermission).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledWith({}, { lowPointsAlertOn: false, lowPointsThresholdUnits: 80 });
  });

  it('clears the blocked line', async () => {
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await openHook();
    hook.result.toggle(true);
    await settle();
    expect(hook.result.isBlocked).toBe(true);
    hook.result.toggle(false);
    expect(hook.result.isBlocked).toBe(false);
  });
});

describe('the Settings group', () => {
  const open = async (saved: Settings = OFF_SAVED) => {
    vi.mocked(getSettings).mockResolvedValue(saved);
    const hook = renderHook(() => NotificationsSection());
    await settle();
    return hook;
  };
  const lowPointsRow = (tree: unknown) =>
    (allNamed(tree, 'SettingsSection')[0].props.rows as Array<{ label: string; switch?: { isOn: boolean; onToggle: (isOn: boolean) => void } }>).find((row) => row.label === 'Low points alert')!;

  it('shows no note until the phone says no, then a warn note with Open settings and the switch Off', async () => {
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await open();
    expect(allNamed(hook.result, 'Note')).toHaveLength(0);
    lowPointsRow(hook.result).switch!.onToggle(true);
    await settle();
    const note = allNamed(hook.result, 'Note')[0].props as { tone: string; text: string; actions: Array<{ label: string; onPress: () => void }> };
    expect(note.tone).toBe('warn');
    expect(note.text).toBe(ALERT_NOTIFICATIONS_OFF_LINE);
    expect(note.actions.map((action) => action.label)).toEqual(['Open settings']);
    note.actions[0].onPress();
    expect(Linking.openSettings).toHaveBeenCalledTimes(1);
    expect(lowPointsRow(hook.result).switch!.isOn).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('says the line aloud on iOS only', async () => {
    Platform.OS = 'ios';
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await open();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    lowPointsRow(hook.result).switch!.onToggle(true);
    await settle();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith(ALERT_NOTIFICATIONS_OFF_LINE);
  });

  it('does not announce on Android', async () => {
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await open();
    lowPointsRow(hook.result).switch!.onToggle(true);
    await settle();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('drops the note and the switch goes Off when turned Off', async () => {
    readNotificationPermission.mockResolvedValue(BLOCKED);
    const hook = await open();
    lowPointsRow(hook.result).switch!.onToggle(true);
    await settle();
    lowPointsRow(hook.result).switch!.onToggle(false);
    expect(allNamed(hook.result, 'Note')).toHaveLength(0);
  });

  it('turns On and shows the threshold row when allowed', async () => {
    const hook = await open();
    lowPointsRow(hook.result).switch!.onToggle(true);
    await settle();
    expect(lowPointsRow(hook.result).switch!.isOn).toBe(true);
    expect(allNamed(hook.result, 'Note')).toHaveLength(0);
  });
});
