import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stand = (name: string) => Object.assign(() => null, { displayName: name });
const hooks = vi.hoisted(() => ({
  topics: { items: [] as unknown[], status: 'loading', hasMore: false, loadMore: () => undefined, retry: () => undefined } as Record<string, unknown>,
  reviewing: { status: 'ready', exams: [], retry: () => undefined } as Record<string, unknown>,
  study: { status: 'ready', count: 0, streak: 0, settings: { dailyGoal: null, isStreakShown: false } } as Record<string, unknown>,
}));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: null }));
vi.mock('@/components/Screen', () => ({ Screen: stand('Screen') }));
vi.mock('@/components/ScreenHeader', () => ({ ScreenHeader: stand('ScreenHeader') }));
vi.mock('@/components/season/SeasonCorner', () => ({ SeasonCorner: stand('SeasonCorner') }));
vi.mock('@/lib/personName', () => ({ buildGreeting: () => 'Good morning' }));
vi.mock('@/features/account/hooks/useUpNext', () => ({ useUpNextRead: () => ({ upNext: null, isLoading: false }) }));
vi.mock('@/features/exams/hooks/usePendingCharges', () => ({ usePendingCharges: () => ({}) }));
vi.mock('@/features/exams/hooks/useContinueReviewing', () => ({ useContinueReviewing: () => hooks.reviewing }));
vi.mock('@/features/study/hooks/useStudyToday', () => ({ useStudyToday: () => hooks.study }));
vi.mock('@/features/topics/hooks/useTopicsList', () => ({ useTopicsList: () => hooks.topics }));
vi.mock('@/features/exams/components/HomeSkeleton', () => ({ HomeSkeleton: stand('HomeSkeleton') }));
vi.mock('@/features/exams/components/ContinueReviewingList', () => ({ ContinueReviewingList: stand('ContinueReviewingList') }));
vi.mock('@/features/exams/components/NewExamCard', () => ({ NewExamCard: stand('NewExamCard') }));
vi.mock('@/features/exams/components/PendingChargesNote', () => ({ PendingChargesNote: stand('PendingChargesNote') }));
vi.mock('@/features/exams/components/NextStepCard', () => ({ NextStepCard: stand('NextStepCard') }));
vi.mock('@/features/exams/components/HomeProgressStrip', () => ({ HomeProgressStrip: stand('HomeProgressStrip') }));
vi.mock('@/features/study/components/StudyGoalsHome', () => ({ StudyGoalsHome: stand('StudyGoalsHome') }));
vi.mock('@/features/topics/components/NewTopicCard', () => ({ NewTopicCard: stand('NewTopicCard') }));
vi.mock('@/features/topics/components/NewTopicDialog', () => ({ NewTopicDialog: stand('NewTopicDialog') }));
vi.mock('@/features/topics/components/YourTopicsStrip', () => ({ YourTopicsStrip: stand('YourTopicsStrip') }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { default: HomeScreen } = await import('../../../../app/(tabs)/index');

const render = () => renderHook(() => HomeScreen()).result;

afterEach(() => cleanupHooks());
beforeEach(() => {
  hooks.topics = { items: [], status: 'loading', hasMore: false, loadMore: () => undefined, retry: () => undefined };
  hooks.reviewing = { status: 'ready', exams: [], retry: () => undefined };
  hooks.study = { status: 'ready', count: 0, streak: 0, settings: { dailyGoal: null, isStreakShown: false } };
});

describe('Home "Your topics" strip', () => {
  it('is not drawn while the topics are still being read: the skeleton stands in for the whole page', () => {
    const tree = render();
    expect(allNamed(tree, 'HomeSkeleton')).toHaveLength(1);
    expect(allNamed(tree, 'YourTopicsStrip')).toHaveLength(0);
  });

  it('is drawn once the read is ready, even with no topic (the strip shows its own placeholder)', () => {
    hooks.topics = { ...hooks.topics, status: 'ready', items: [] };
    const strip = allNamed(render(), 'YourTopicsStrip')[0];
    expect(strip.props.status).toBe('ready');
    expect(strip.props.topics).toEqual([]);
    expect(allNamed(render(), 'HomeSkeleton')).toHaveLength(0);
  });

  it('is drawn with the error note and Try again when the read failed', () => {
    const retry = () => undefined;
    hooks.topics = { ...hooks.topics, status: 'error', retry };
    const strip = allNamed(render(), 'YourTopicsStrip')[0];
    expect(strip.props.status).toBe('error');
    expect(strip.props.retry).toBe(retry);
  });

  it('stays on the page, not the skeleton, while Try again reads', () => {
    hooks.topics = { ...hooks.topics, status: 'retrying' };
    const tree = render();
    expect(allNamed(tree, 'HomeSkeleton')).toHaveLength(0);
    expect(allNamed(tree, 'YourTopicsStrip')[0].props.status).toBe('retrying');
  });

  it('does not flip the page to the skeleton while the exams Try again reads', () => {
    hooks.topics = { ...hooks.topics, status: 'ready' };
    hooks.reviewing = { status: 'retrying', exams: [], retry: () => undefined };
    expect(allNamed(render(), 'HomeSkeleton')).toHaveLength(0);
  });
});
