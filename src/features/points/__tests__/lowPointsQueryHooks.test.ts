import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from '@/db/records';

/**
 * Settings' low-points section and setup's saved threshold on the query layer (docs/specs/reviewer-query-layer.md, B4):
 * `['settings', 'lowPointsAlert']` reads on open and on every return to the front (`always`), a change made here
 * goes into the query with no read, and `['settings', 'onboarding']` is one read on open.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), Linking: { openSettings: vi.fn(async () => undefined) } }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})), queueWrite: vi.fn(async (work: (database: unknown) => Promise<unknown>) => work({})) }));
vi.mock('@/db/repositories/account', () => ({ getSettings: vi.fn(), saveLowPointsAlertSettings: vi.fn(async () => undefined) }));
vi.mock('@/notifications/notificationPermission', () => ({ readNotificationPermission: vi.fn(async () => ({ canAsk: false })), requestNotificationPermission: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getSettings, saveLowPointsAlertSettings } = await import('@/db/repositories/account');
const { invalidateQueries } = await import('@/lib/query');
const { LOW_POINTS_ALERT_KEY, ONBOARDING_SETTINGS_KEY, readLowPointsAlert } = await import('../lowPointsQueries');
const { useLowPointsAlert } = await import('../hooks/useLowPointsAlert');

type AlertSettings = Pick<Settings, 'lowPointsAlertOn' | 'lowPointsThresholdUnits'>;
const SAVED: AlertSettings = { lowPointsAlertOn: true, lowPointsThresholdUnits: 80 };
const read = vi.mocked(getSettings);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  read.mockResolvedValue(SAVED as Settings);
});

describe('the keys and the read', () => {
  it('sit under the settings root', () => {
    expect(LOW_POINTS_ALERT_KEY).toEqual(['settings', 'lowPointsAlert']);
    expect(ONBOARDING_SETTINGS_KEY).toEqual(['settings', 'onboarding']);
  });

  it('turns units into whole points as typed text', async () => {
    expect(await readLowPointsAlert()).toEqual({ isOn: true, thresholdText: '20' });
    read.mockResolvedValue({ lowPointsAlertOn: false, lowPointsThresholdUnits: 43 } as Settings);
    expect(await readLowPointsAlert()).toEqual({ isOn: false, thresholdText: '10' });
  });
});

describe('useLowPointsAlert (`always`)', () => {
  it('reads once on open, on by default and empty until then', async () => {
    const hook = renderHook(() => useLowPointsAlert());
    expect(hook.result).toMatchObject({ isLoaded: false, isOn: true, thresholdText: '' });
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ isLoaded: true, isOn: true, thresholdText: '20' });
  });

  it('reads once more each time Settings comes back to the front', async () => {
    const hook = renderHook(() => useLowPointsAlert());
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('a restore marked while Settings is behind is one read on return, not two', async () => {
    const hook = renderHook(() => useLowPointsAlert());
    await settle();
    hook.blur();
    read.mockResolvedValue({ lowPointsAlertOn: false, lowPointsThresholdUnits: 40 } as Settings);
    invalidateQueries();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect(hook.result).toMatchObject({ isOn: false, thresholdText: '10' });
  });

  it('a change shows at once with no read, and is written in units', async () => {
    const hook = renderHook(() => useLowPointsAlert());
    await settle();
    hook.result.toggle(false);
    expect(hook.result.isOn).toBe(false);
    hook.result.saveThresholdText('5a0');
    expect(hook.result).toMatchObject({ isOn: false, thresholdText: '50' });
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    expect(saveLowPointsAlertSettings).toHaveBeenLastCalledWith({}, { lowPointsAlertOn: false, lowPointsThresholdUnits: 200 });
  });

  it('sets nothing when Settings closes while the read is out', async () => {
    const pending = deferred<Settings>();
    read.mockReturnValue(pending.promise);
    const hook = renderHook(() => useLowPointsAlert());
    hook.unmount();
    pending.resolve(SAVED as Settings);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
