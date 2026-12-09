import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { AccessibilityInfo } = await import('react-native');
const { router } = await import('@/testing/expoRouterStub');
const { leaveDeletedExamDetail, leaveToExamsTabAfterDelete, announceExamDeleted } = await import('../deleteExamNavigation');

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(router.canGoBack).mockReturnValue(true);
});

describe('after a delete on the detail', () => {
  it('goes back to the screen below and says "Exam deleted"', () => {
    leaveDeletedExamDetail();
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
  });

  it('lands on the Exams tab when nothing is below', () => {
    vi.mocked(router.canGoBack).mockReturnValue(false);
    leaveDeletedExamDetail();
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/exams');
  });
});

describe('after a delete on Results (D8)', () => {
  it('pops to the Exams tab in one step, so no screen of the deleted exam is left', () => {
    leaveToExamsTabAfterDelete();
    expect(router.dismissTo).toHaveBeenCalledTimes(1);
    expect(router.dismissTo).toHaveBeenCalledWith('/exams');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Exam deleted');
  });
});

describe('announceExamDeleted', () => {
  it('speaks once', () => {
    announceExamDeleted();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
  });
});
