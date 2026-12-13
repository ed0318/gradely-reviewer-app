import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { router } = await import('@/testing/expoRouterStub');
const { openNoticeRoute } = await import('../openNoticeRoute');

beforeEach(() => vi.clearAllMocks());

describe('openNoticeRoute (AC20, AC-A4)', () => {
  it('reads the Points tab\'s long address as /points, and switches to the tab', () => {
    openNoticeRoute('/(tabs)/points', '/');
    expect(router.navigate).toHaveBeenCalledWith('/points');
    expect(router.push).not.toHaveBeenCalled();
  });

  it('switches to Home and Points as tabs, and pushes everything else', () => {
    openNoticeRoute('/(tabs)', '/exams');
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)');
    openNoticeRoute('/points', '/exams');
    expect(router.navigate).toHaveBeenCalledWith('/points');
    openNoticeRoute('/exam/a1/take', '/');
    expect(router.push).toHaveBeenCalledWith('/exam/a1/take');
    openNoticeRoute('/points/history', '/');
    expect(router.push).toHaveBeenCalledWith('/points/history');
  });

  it('does nothing when the screen is already in front', () => {
    openNoticeRoute('/points', '/points');
    openNoticeRoute('/(tabs)/points', '/points');
    openNoticeRoute('/points/history', '/points/history');
    expect(router.push).not.toHaveBeenCalled();
    expect(router.dismissTo).not.toHaveBeenCalled();
  });

  it.each(['/', '/topics', '/exams', '/progress'])('switches to the Points tab from the %s tab with navigate', (pathname) => {
    openNoticeRoute('/points', pathname);
    expect(router.navigate).toHaveBeenCalledWith('/points');
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each(['/points/history', '/points/buy', '/points/earn', '/exams/a1', '/exam/a1/results', '/notifications', '/settings'])('dismisses to the Points tab from %s, never stacking a second (tabs)', (pathname) => {
    openNoticeRoute('/points', pathname);
    expect(router.dismissTo).toHaveBeenCalledWith('/points');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('dismisses to Home from a screen above the tabs, and to Points when no path is known (the Notifications list)', () => {
    openNoticeRoute('/(tabs)', '/settings');
    expect(router.dismissTo).toHaveBeenCalledWith('/(tabs)');
    openNoticeRoute('/points');
    expect(router.dismissTo).toHaveBeenCalledWith('/points');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it.each(['/points/send', '/exam/a1/take', '/settings/backup'])('opens no tab from %s, which blocks leaving: nothing is pushed, dismissed or navigated', (pathname) => {
    openNoticeRoute('/points', pathname);
    openNoticeRoute('/(tabs)', pathname);
    openNoticeRoute('/(tabs)/points', pathname);
    expect(router.push).not.toHaveBeenCalled();
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it.each(['/points/send', '/exam/a1/take', '/settings/backup'])('still pushes a non-tab screen over %s', (pathname) => {
    openNoticeRoute('/points/history', pathname);
    expect(router.push).toHaveBeenCalledWith('/points/history');
  });
});
