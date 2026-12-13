import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({ lastResponse: null as unknown }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('expo-notifications', () => ({ useLastNotificationResponse: () => phone.lastResponse }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));
vi.mock('../actions', () => ({ reconcileExamReminders: vi.fn(async () => undefined), retryPendingCharges: vi.fn(async () => undefined) }));
vi.mock('@/notifications/notificationChannels', () => ({ setUpNotificationChannels: vi.fn(async () => undefined) }));
vi.mock('@/notifications/notificationHandler', () => ({ showNotificationsWhileOpen: vi.fn() }));
vi.mock('@/features/notices/actions', () => ({ markNoticeOpened: vi.fn(async () => undefined) }));
vi.mock('@/notifications/studyReminder', () => ({ reconcileStudyReminder: vi.fn(async () => undefined) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { reconcileExamReminders } = await import('../actions');
const { reconcileStudyReminder } = await import('@/notifications/studyReminder');
const { useExamHousekeeping } = await import('../hooks/useExamHousekeeping');
const { useNoticeTaps } = await import('@/features/notices/useNoticeTaps');

const respondWith = (identifier: string, data: unknown) => ({ notification: { date: Date.now(), request: { identifier, content: { data } } } });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  phone.lastResponse = null;
});
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
});

describe('exam housekeeping and the daily study reminder (taps are handled by useNoticeTaps)', () => {
  it('reconciles the study reminder after the exam reminders at launch', async () => {
    renderHook(() => useExamHousekeeping());
    vi.advanceTimersByTime(1300);
    await settle();
    expect(reconcileExamReminders).toHaveBeenCalledTimes(1);
    expect(reconcileStudyReminder).toHaveBeenCalledTimes(1);
  });

  it('reconciles again each time the app returns to the front', async () => {
    renderHook(() => useExamHousekeeping());
    vi.advanceTimersByTime(1300);
    await settle();
    emitAppState('active');
    await settle();
    expect(reconcileStudyReminder).toHaveBeenCalledTimes(2);
  });

  it('runs once more, not never, when the phone’s clock is seen to move while a run is going', async () => {
    const { noteServerDate, resetServerClock } = await import('@/lib/serverClock');
    let release: () => void = () => undefined;
    vi.mocked(reconcileExamReminders).mockImplementationOnce(() => new Promise<void>((resolve) => (release = resolve)));
    renderHook(() => useExamHousekeeping());
    vi.advanceTimersByTime(1300);
    await settle();
    expect(reconcileStudyReminder).not.toHaveBeenCalled();

    // The phone's clock is found to be three hours off the server's: that fires the skew listeners mid-run.
    const at = performance.now();
    noteServerDate(new Date(Date.now() - 3 * 3_600_000).toUTCString(), at, at);
    emitAppState('active');
    release();
    await settle();
    await settle();
    // The first run finished, and exactly one more followed for everything that asked meanwhile.
    expect(reconcileExamReminders).toHaveBeenCalledTimes(2);
    expect(reconcileStudyReminder).toHaveBeenCalledTimes(2);
    resetServerClock();
  });

  it('opens Home when the study reminder is tapped, once', () => {
    phone.lastResponse = respondWith('r1', { kind: 'study-reminder' });
    const hook = renderHook(() => useNoticeTaps());
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)');
    hook.rerender();
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('still opens the exam when an exam reminder is tapped', () => {
    phone.lastResponse = respondWith('r2', { kind: 'exam-reminder', attemptId: 'a1' });
    renderHook(() => useNoticeTaps());
    expect(router.push).toHaveBeenCalledWith('/exam/a1/take');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('ignores a notification it does not know', () => {
    phone.lastResponse = respondWith('r3', { kind: 'something-else' });
    renderHook(() => useNoticeTaps());
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});
