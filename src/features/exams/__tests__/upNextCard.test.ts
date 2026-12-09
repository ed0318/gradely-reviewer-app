import { afterEach, describe, expect, it, vi } from 'vitest';
import type { UpNextAttempt } from '@/db/repositories/attempts';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: false }));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/SeasonCorner', () => import('@/testing/componentStubs'));

const { cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { UpNextCard } = await import('../components/UpNextCard');

const upNext = (status: UpNextAttempt['status']): UpNextAttempt => ({ attemptId: 'a1', examName: 'Drill', itemCount: 30, status, scheduledAt: null }) as UpNextAttempt;

afterEach(() => cleanupHooks());

describe('UpNextCard button word', () => {
  it('says Continue for an exam begun (one word with the exam detail), not Resume', () => {
    const tree = callComponent(UpNextCard, { upNext: upNext('in_progress') });
    expect(textsIn(tree)).toContain('Continue');
    expect(textsIn(tree)).not.toContain('Resume');
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('IN PROGRESS: Drill, 30 items. Continue');
  });

  it('says Start for an exam not begun, and still goes straight to the take screen', () => {
    const tree = callComponent(UpNextCard, { upNext: upNext('ready') });
    expect(textsIn(tree)).toContain('Start');
    (allNamed(tree, 'Pressable')[0].props.onPress as () => void)();
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'a1' } });
  });
});
