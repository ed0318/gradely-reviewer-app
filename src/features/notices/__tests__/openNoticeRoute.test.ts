import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { router } = await import('@/testing/expoRouterStub');
const { openNoticeRoute } = await import('../openNoticeRoute');

beforeEach(() => vi.clearAllMocks());

describe('openNoticeRoute (AC20, AC-A4)', () => {
  it('maps a row stored before Points left the tab bar to the Points screen, and pushes it', () => {
    openNoticeRoute('/(tabs)/points', '/');
    expect(router.push).toHaveBeenCalledWith('/points');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('switches to Home as a tab, and pushes everything else', () => {
    openNoticeRoute('/(tabs)', '/exams');
    expect(router.navigate).toHaveBeenCalledWith('/(tabs)');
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

  it.each(['/points/history', '/points/buy'])('goes back to the Points under %s instead of pushing a second one', (pathname) => {
    openNoticeRoute('/points', pathname);
    expect(router.dismissTo).toHaveBeenCalledWith('/points');
    expect(router.push).not.toHaveBeenCalled();
  });

  it.each(['/points/send', '/exam/a1/take', '/exams/a1', '/settings'])('pushes Points over %s and never leaves it by dismissTo', (pathname) => {
    openNoticeRoute('/points', pathname);
    expect(router.push).toHaveBeenCalledWith('/points');
    expect(router.dismissTo).not.toHaveBeenCalled();
  });
});
