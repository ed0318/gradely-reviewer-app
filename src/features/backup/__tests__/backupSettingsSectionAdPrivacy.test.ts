import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Spec A-10: "Ad privacy choices" is a second row of "Your data", only while Earn is on and Google says it is required. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/features/account/components/settings/SettingsSection', () => import('@/testing/componentStubs'));
const switches = vi.hoisted(() => ({ isEarnPointsOn: true }));
vi.mock('@/features/points/earnPointsSwitch', () => ({
  get isEarnPointsOn() {
    return switches.isEarnPointsOn;
  },
}));
vi.mock('../hooks/useBackupSetting', () => ({ useBackupSetting: () => ({ isLoaded: true, setting: { isOn: true } }) }));
vi.mock('../backupRowSummary', () => ({ summarizeBackupSetting: () => ({ value: 'Every day', isOff: false }) }));
const gateway = vi.hoisted(() => ({ isPrivacyOptionsRequired: vi.fn(), showPrivacyOptions: vi.fn() }));
vi.mock('@/features/points/ads/getAdsGateway', () => ({ getAdsGateway: () => gateway }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert } = await import('@/testing/reactNativeStub');
const { router } = await import('@/testing/expoRouterStub');
const { allNamed } = await import('@/testing/elementTree');
const { BackupSettingsSection } = await import('../components/BackupSettingsSection');

type Row = { label: string; value?: string; onPress?: () => void };

function draw() {
  const hook = renderHook(() => BackupSettingsSection());
  const section = () => allNamed(hook.result, 'SettingsSection')[0].props as { summary: string; rows: Row[] };
  return { hook, section };
}

beforeEach(() => {
  vi.clearAllMocks();
  switches.isEarnPointsOn = true;
});
afterEach(() => cleanupHooks());

describe('Settings > Your data', () => {
  it('has only Backup and restore, and the summary "Backup and restore", when the form is not required', async () => {
    gateway.isPrivacyOptionsRequired.mockResolvedValue(false);
    const { section } = draw();
    await settle();
    expect(section().rows.map((row) => row.label)).toEqual(['Backup and restore']);
    expect(section().summary).toBe('Backup and restore');
  });

  it('adds "Ad privacy choices" as a second row, with no value text, and reads "Backup and privacy", while the form is required', async () => {
    gateway.isPrivacyOptionsRequired.mockResolvedValue(true);
    const { section } = draw();
    await settle();
    expect(section().rows.map((row) => row.label)).toEqual(['Backup and restore', 'Ad privacy choices']);
    expect(section().rows[1].value).toBeUndefined();
    expect(section().summary).toBe('Backup and privacy');
  });

  it('leaves the ad row out when Earn is off, even where Google requires the form', async () => {
    switches.isEarnPointsOn = false;
    gateway.isPrivacyOptionsRequired.mockResolvedValue(true);
    const { section } = draw();
    await settle();
    expect(section().rows).toHaveLength(1);
    expect(section().summary).toBe('Backup and restore');
  });

  it("the ad row opens Google's form, and says so when it cannot", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    gateway.isPrivacyOptionsRequired.mockResolvedValue(true);
    gateway.showPrivacyOptions.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline'));
    const { section } = draw();
    await settle();
    section().rows[1].onPress?.();
    await settle();
    expect(gateway.showPrivacyOptions).toHaveBeenCalledTimes(1);
    expect(Alert.alert).not.toHaveBeenCalled();
    section().rows[1].onPress?.();
    await settle();
    expect(Alert.alert).toHaveBeenCalledWith('Ad privacy choices', 'Your ad choices could not open. Try again in a moment.');
  });

  it('the Backup row still goes to the Backup screen', async () => {
    gateway.isPrivacyOptionsRequired.mockResolvedValue(false);
    const { section } = draw();
    await settle();
    section().rows[0].onPress?.();
    expect(router.push).toHaveBeenCalledWith('/settings/backup');
  });
});
