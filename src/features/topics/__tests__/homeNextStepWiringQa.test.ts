import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA for R-1 and R-2 on the Home screen (docs/specs/reviewer-redesign.md): which Next step the card gets from Home's
 * own reads, the tour target around it, the navy New exam card stepping aside on the topic steps (Ed's FINAL), the
 * strip's input, the skeleton until the study read is in, and that Home reads nothing new.
 */

const stand = (name: string) => Object.assign(() => null, { displayName: name });
const hooks = vi.hoisted(() => ({
  upNext: null as unknown,
  topics: {} as Record<string, unknown>,
  reviewing: {} as Record<string, unknown>,
  study: {} as Record<string, unknown>,
  topicsLimit: [] as number[],
  reviewingLimit: [] as number[],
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
vi.mock('@/features/account/hooks/useUpNext', () => ({ useUpNextRead: () => ({ upNext: hooks.upNext, isLoading: false }) }));
vi.mock('@/features/exams/hooks/usePendingCharges', () => ({ usePendingCharges: () => ({}) }));
vi.mock('@/features/exams/hooks/useContinueReviewing', () => ({
  useContinueReviewing: (limit: number) => {
    hooks.reviewingLimit.push(limit);
    return hooks.reviewing;
  },
}));
vi.mock('@/features/study/hooks/useStudyToday', () => ({ useStudyToday: () => hooks.study }));
vi.mock('@/features/topics/hooks/useTopicsList', () => ({
  useTopicsList: (limit: number) => {
    hooks.topicsLimit.push(limit);
    return hooks.topics;
  },
}));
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
const { allNamed, collectElements, nameOf } = await import('@/testing/elementTree');
const { default: HomeScreen } = await import('../../../../app/(tabs)/index');

const topic = (id: string, title: string, questionCount: number) => ({ id, title, subjectLabel: null, updatedAt: 1, questionCount });
const exam = (status: 'in_progress' | 'ready' | 'scheduled') => ({ attemptId: 'a1', examId: 'e1', examName: 'Drill', itemCount: 30, status, scheduledAt: null });
const readyTopics = (items: unknown[]) => ({ items, status: 'ready', hasMore: false, loadMore: () => undefined, retry: () => undefined });

const draw = () => renderHook(() => HomeScreen());
const stepOf = (tree: unknown) => allNamed(tree, 'NextStepCard')[0]?.props.step as Record<string, unknown> | undefined;

beforeEach(() => {
  hooks.upNext = null;
  hooks.topics = readyTopics([]);
  hooks.reviewing = { status: 'ready', exams: [], retry: () => undefined };
  hooks.study = { status: 'ready', count: 0, streak: 0, settings: { dailyGoal: null, isStreakShown: false } };
  hooks.topicsLimit = [];
  hooks.reviewingLimit = [];
});
afterEach(() => cleanupHooks());

describe('Home Next step card from the reads Home already makes (R-1)', () => {
  it('a fresh account that skipped the onboarding topic: New topic, and New topic leads the cards under it', () => {
    const tree = draw().result;
    expect(stepOf(tree)).toEqual({ kind: 'firstTopic' });
    expect(allNamed(tree, 'NewTopicCard')[0].props.isFirstStep).toBe(true);
    expect(allNamed(tree, 'NewExamCard')).toHaveLength(0);
  });

  it('onboarding made "Numerical" with no questions: the card names it', () => {
    hooks.topics = readyTopics([topic('num', 'Numerical', 0)]);
    expect(stepOf(draw().result)).toEqual({ kind: 'addQuestions', topicId: 'num', topicTitle: 'Numerical' });
  });

  it('topics with questions and nothing up next: New exam from the newest topic that has questions', () => {
    hooks.topics = readyTopics([topic('new', 'Verbal', 0), topic('old', 'Numerical', 25)]);
    expect(stepOf(draw().result)).toEqual({ kind: 'newExam', topicId: 'old', topicTitle: 'Numerical', itemCount: 25 });
  });

  it('an attempt in progress wins over every topic step', () => {
    hooks.upNext = exam('in_progress');
    hooks.topics = readyTopics([topic('num', 'Numerical', 0)]);
    expect(stepOf(draw().result)).toEqual({ kind: 'exam', upNext: exam('in_progress') });
  });

  it('wraps the card in the tour target home.nextStep, and keeps home.start on the cards under it', () => {
    const tree = draw().result;
    const target = allNamed(tree, 'TourTarget').find((element) => element.props.id === 'home.nextStep');
    expect(target).toBeDefined();
    expect(allNamed(target?.props.children, 'NextStepCard')).toHaveLength(1);
    expect(allNamed(tree, 'TourTarget').map((element) => element.props.id)).toEqual(['home.nextStep', 'home.start']);
  });

  it('opens the New topic dialog from the card', () => {
    const hook = draw();
    expect(allNamed(hook.result, 'NewTopicDialog')[0].props.visible).toBe(false);
    (allNamed(hook.result, 'NextStepCard')[0].props.onOpenNewTopic as () => void)();
    hook.rerender();
    expect(allNamed(hook.result, 'NewTopicDialog')[0].props.visible).toBe(true);
  });

  it('draws no card when the topics read failed and nothing is up next, and the New exam card and season corner stay (D-5)', () => {
    hooks.topics = { ...readyTopics([]), status: 'error' };
    const tree = draw().result;
    expect(allNamed(tree, 'NextStepCard')).toHaveLength(0);
    expect(allNamed(tree, 'NewExamCard')).toHaveLength(1);
    expect(allNamed(tree, 'SeasonCorner')).toHaveLength(1);
    expect(allNamed(tree, 'YourTopicsStrip')[0].props.status).toBe('error');
  });

  it('still offers the exam when the topics read failed', () => {
    hooks.upNext = exam('ready');
    hooks.topics = { ...readyTopics([]), status: 'error' };
    expect(stepOf(draw().result)).toMatchObject({ kind: 'exam' });
  });
});

describe('the navy New exam card while the Next step card shows (Ed, FINAL 16 Dec)', () => {
  it.each([
    ['no topics', []],
    ['a topic with no questions', [topic('t', 'T', 0)]],
    ['a topic with questions', [topic('t', 'T', 9)]],
  ])('is hidden on the topic step for %s', (_case, items) => {
    hooks.topics = readyTopics(items);
    const tree = draw().result;
    expect(allNamed(tree, 'NextStepCard')).toHaveLength(1);
    expect(allNamed(tree, 'NewExamCard')).toHaveLength(0);
    expect(allNamed(tree, 'NewTopicCard')).toHaveLength(1);
  });
});

describe('the page order and loading (R-1 read order, R-2)', () => {
  it('reads Next step, the strip, then the New topic card, Study goals, Continue reviewing and Your topics', () => {
    hooks.topics = readyTopics([topic('t', 'T', 9)]);
    const order = collectElements(draw().result)
      .map(nameOf)
      .filter((name) => ['NextStepCard', 'HomeProgressStrip', 'NewExamCard', 'NewTopicCard', 'StudyGoalsHome', 'ContinueReviewingList', 'YourTopicsStrip'].includes(name));
    expect(order).toEqual(['NextStepCard', 'HomeProgressStrip', 'NewTopicCard', 'StudyGoalsHome', 'ContinueReviewingList', 'YourTopicsStrip']);
  });

  it.each(['study', 'reviewing', 'topics'] as const)('shows only the skeleton while the %s read is out, so the strip never pops in', (read) => {
    hooks[read] = { ...hooks[read], status: 'loading' };
    const tree = draw().result;
    expect(allNamed(tree, 'HomeSkeleton')).toHaveLength(1);
    expect(allNamed(tree, 'HomeProgressStrip')).toHaveLength(0);
    expect(allNamed(tree, 'NextStepCard')).toHaveLength(0);
  });

  it('feeds the strip today\'s count and the top Continue reviewing row', () => {
    hooks.study = { status: 'ready', count: 12, streak: 0, settings: { dailyGoal: null, isStreakShown: false } };
    hooks.reviewing = { status: 'ready', exams: [{ lastScore: 24, lastTotalPoints: 30 }, { lastScore: 1, lastTotalPoints: 50 }], retry: () => undefined };
    expect(allNamed(draw().result, 'HomeProgressStrip')[0].props.input).toEqual({ todayCount: 12, lastExam: { lastScore: 24, lastTotalPoints: 30 }, isExamsReadFailed: false, streak: null });
  });

  it('feeds the streak instead of the score with a goal set and Show streak on (Q-6)', () => {
    hooks.study = { status: 'ready', count: 4, streak: 5, settings: { dailyGoal: 20, isStreakShown: true } };
    hooks.reviewing = { status: 'ready', exams: [{ lastScore: 24, lastTotalPoints: 30 }], retry: () => undefined };
    expect(allNamed(draw().result, 'HomeProgressStrip')[0].props.input).toMatchObject({ streak: 5 });
  });

  it('reads only what Home read before: three topics and three reviewed exams', () => {
    draw();
    expect(new Set(hooks.topicsLimit)).toEqual(new Set([3]));
    expect(new Set(hooks.reviewingLimit)).toEqual(new Set([3]));
  });
});
