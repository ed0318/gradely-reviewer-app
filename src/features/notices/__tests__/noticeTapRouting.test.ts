import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA (AC20, AC-A4, AC23): a tap on a phone notification, warm or cold, opens the Points screen or History as a
 * pushed screen, never a second copy of the one in front, and always marks its row read. A notification that
 * arrives while the app is open makes the bell read again; the listener goes when the host unmounts.
 */

const phone = vi.hoisted(() => ({ lastResponse: null as unknown, pathname: '/', received: null as null | (() => void), removed: 0 }));
vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), usePathname: () => phone.pathname }));
vi.mock('expo-notifications', () => ({
  useLastNotificationResponse: () => phone.lastResponse,
  addNotificationReceivedListener: (listener: () => void) => {
    phone.received = listener;
    return { remove: () => (phone.removed += 1) };
  },
}));
vi.mock('@/features/notices/actions', () => ({ markNoticeOpened: vi.fn(async () => undefined) }));
vi.mock('@/features/notices/noticeLog', () => ({ announceNoticesChanged: vi.fn() }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { markNoticeOpened } = await import('@/features/notices/actions');
const { announceNoticesChanged } = await import('@/features/notices/noticeLog');
const { useNoticeTaps } = await import('../useNoticeTaps');
const { useReceivedNotices } = await import('../useReceivedNotices');
const { openNoticeRoute } = await import('../openNoticeRoute');

const respondWith = (identifier: string, data: unknown) => ({ notification: { date: Date.now(), request: { identifier, content: { data } } } });

beforeEach(() => {
  vi.clearAllMocks();
  phone.lastResponse = null;
  phone.pathname = '/';
  phone.received = null;
  phone.removed = 0;
});
afterEach(() => cleanupHooks());

describe('a tap on a points notification (AC20, AC-A4)', () => {
  it('cold start: a "points received" tap waiting at launch pushes History once and marks its row read', () => {
    phone.lastResponse = respondWith('points:512', { kind: 'points-activity' });
    const hook = renderHook(() => useNoticeTaps());
    hook.rerender();
    expect(router.push).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith('/points/history');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(markNoticeOpened).toHaveBeenCalledWith('points:512');
  });

  it('a low-points tap switches to the Points tab', () => {
    phone.lastResponse = respondWith('low-points:u1', { kind: 'low-points' });
    renderHook(() => useNoticeTaps());
    expect(router.navigate).toHaveBeenCalledWith('/points');
    expect(router.push).not.toHaveBeenCalled();
    expect(markNoticeOpened).toHaveBeenCalledWith('low-points:u1');
  });

  it.each(['/points/send', '/exam/a1/take', '/settings/backup'])('a low-points tap while %s blocks leaving opens nothing but still marks its row read', (pathname) => {
    phone.pathname = pathname;
    phone.lastResponse = respondWith('low-points:u1', { kind: 'low-points' });
    renderHook(() => useNoticeTaps());
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(markNoticeOpened).toHaveBeenCalledWith('low-points:u1');
  });

  it('warm: a "points received" tap while History is already in front stacks nothing but still clears the dot', () => {
    phone.pathname = '/points/history';
    phone.lastResponse = respondWith('points:513', { kind: 'points-activity' });
    renderHook(() => useNoticeTaps());
    expect(router.push).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(markNoticeOpened).toHaveBeenCalledWith('points:513');
  });

  it('warm: a low-points tap while Points is in front stacks nothing', () => {
    phone.pathname = '/points';
    phone.lastResponse = respondWith('low-points:u2', { kind: 'low-points' });
    renderHook(() => useNoticeTaps());
    expect(router.push).not.toHaveBeenCalled();
  });

  it('reads where the person is at tap time, not where they were when the host mounted', () => {
    const hook = renderHook(() => useNoticeTaps());
    phone.pathname = '/points/history';
    hook.rerender();
    phone.lastResponse = respondWith('points:514', { kind: 'points-activity' });
    hook.rerender();
    expect(router.push).not.toHaveBeenCalled();
    expect(markNoticeOpened).toHaveBeenCalledWith('points:514');
  });

  it('a second, different tap is handled too; the same tap seen again is not', () => {
    phone.lastResponse = respondWith('points:515', { kind: 'points-activity' });
    const hook = renderHook(() => useNoticeTaps());
    hook.rerender();
    phone.lastResponse = respondWith('low-points:u3', { kind: 'low-points' });
    hook.rerender();
    expect(vi.mocked(router.push).mock.calls.map((call) => call[0])).toEqual(['/points/history']);
    expect(vi.mocked(router.navigate).mock.calls.map((call) => call[0])).toEqual(['/points']);
  });
});

describe('openNoticeRoute', () => {
  it('switches to Home (a tab) and pushes any other screen', () => {
    openNoticeRoute('/(tabs)', '/points');
    openNoticeRoute('/exam/a1/take', '/');
    openNoticeRoute('/points/history', '/notifications');
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)');
    expect(vi.mocked(router.push).mock.calls.map((call) => call[0])).toEqual(['/exam/a1/take', '/points/history']);
  });

  it('dismisses to the Points tab from the Notifications list, a screen above the tabs where no path is passed', () => {
    openNoticeRoute('/points');
    expect(router.dismissTo).toHaveBeenCalledWith('/points');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});

describe('a notification arriving while the app is open (AC23)', () => {
  it('makes the bell and the list read again, without moving the screen', () => {
    renderHook(() => useReceivedNotices());
    expect(phone.received).not.toBeNull();
    phone.received?.();
    expect(announceNoticesChanged).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('subscribes once across renders and removes the listener on unmount', () => {
    const hook = renderHook(() => useReceivedNotices());
    hook.rerender();
    expect(phone.removed).toBe(0);
    hook.unmount();
    expect(phone.removed).toBe(1);
  });
});
