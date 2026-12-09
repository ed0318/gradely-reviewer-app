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
vi.mock('@/notifications/studyReminder', () => ({ reconcileStudyReminder: vi.fn(async () => undefined) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { emitAppState } = await import('@/testing/reactNativeStub');
const { reconcileExamReminders } = await import('../actions');
const { reconcileStudyReminder } = await import('@/notifications/studyReminder');
const { useExamHousekeeping } = await import('../hooks/useExamHousekeeping');

const respondWith = (identifier: string, data: unknown) => ({ notification: { request: { identifier, content: { data } } } });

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

describe('exam housekeeping and the daily study reminder', () => {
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

  it('opens Home when the study reminder is tapped, once', () => {
    phone.lastResponse = respondWith('r1', { kind: 'study-reminder' });
    const hook = renderHook(() => useExamHousekeeping());
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)');
    hook.rerender();
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('still opens the exam when an exam reminder is tapped', () => {
    phone.lastResponse = respondWith('r2', { kind: 'exam-reminder', attemptId: 'a1' });
    renderHook(() => useExamHousekeeping());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a1' } });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('ignores a notification it does not know', () => {
    phone.lastResponse = respondWith('r3', { kind: 'something-else' });
    renderHook(() => useExamHousekeeping());
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});
