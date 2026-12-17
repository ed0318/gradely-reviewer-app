import { describe, expect, it, vi } from 'vitest';

/** U-8: the Results screen has Done and the retake footer, and no delete control, confirm dialog or delete-failed note. */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), useLocalSearchParams: () => ({ id: 'a2' }) }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/BackBar', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyStateWithAction', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
const stand = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('@/features/exams/components/ChargeSheets', () => stand('ChargeSheets'));
vi.mock('@/features/exams/components/CheckingAnswers', () => stand('CheckingAnswers'));
vi.mock('@/features/exams/components/ConfettiBurst', () => stand('ConfettiBurst'));
vi.mock('@/features/exams/components/SpendConfirmModal', () => stand('SpendConfirmModal'));
vi.mock('@/features/exams/hooks/useResultsCelebration', () => ({ useResultsCelebration: () => ({ isChecking: false, isConfettiShown: false }) }));
vi.mock('@/features/exams/components/ResultsFooter', () => stand('ResultsFooter'));
vi.mock('@/features/exams/components/ResultsHeader', () => stand('ResultsHeader'));
vi.mock('@/features/exams/components/ResultsList', () => stand('ResultsList'));
vi.mock('@/features/exams/hooks/useResults', () => ({
  useResults: () => ({
    state: { status: 'ready', attempt: { attemptNumber: 2, elapsedSeconds: 61 }, exam: { name: 'Drill' } },
    summary: { score: 4, totalPoints: 5, pendingCount: 0 },
    retakeOptions: { all: 5, missed: 1, flagged: 0 },
    isBest: false,
    changeText: null,
    items: [],
    reviewCount: 1,
    totalCount: 5,
    showAll: false,
    toggleShowAll: vi.fn(),
    markEssay: vi.fn(),
    retake: vi.fn(),
    busyMode: null,
    retry: vi.fn(),
    flow: { isBusy: false, dismiss: vi.fn() },
    confirmation: { request: null, cancel: vi.fn(), confirm: vi.fn() },
  }),
}));

const { collectElements, nameOf, allNamed } = await import('@/testing/elementTree');
const { default: ResultsScreen } = await import('../../../../app/exam/[id]/results');

describe('Results (U-8)', () => {
  const tree = ResultsScreen() as unknown;

  it('keeps the header (Done) and the retake footer', () => {
    expect(allNamed(tree, 'ResultsHeader')).toHaveLength(1);
    expect(allNamed(tree, 'ResultsFooter')).toHaveLength(1);
  });

  it('has no delete: no confirm dialog, no onDelete on the header, no delete words', () => {
    const names = collectElements(tree).map(nameOf);
    expect(names.some((name) => /delete/i.test(name))).toBe(false);
    expect(allNamed(tree, 'ResultsHeader')[0].props).not.toHaveProperty('onDelete');
    const props = JSON.stringify(collectElements(tree).map((element) => element.props), (key, value) => (typeof value === 'function' ? undefined : value));
    expect(props).not.toMatch(/delete/i);
  });
});
