import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReviewedExam } from '@/db/repositories/exams';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/SearchField', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/HomeSectionEmpty', () => import('@/testing/componentStubs'));
vi.mock('@/components/HomeSectionReadError', () => import('@/testing/componentStubs'));
vi.mock('@/components/AnchoredMenu', () => ({
  AnchoredMenu: Object.assign(() => null, { displayName: 'AnchoredMenu' }),
  useMenuAnchor: () => ({ ref: { current: null }, anchor: null, open: vi.fn(), close: vi.fn() }),
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { ContinueReviewingList } = await import('../components/ContinueReviewingList');
const { ReviewedExamRow } = await import('../components/ReviewedExamRow');
const { formatDateAndTime } = await import('@/lib/formatDateTime');
const { setFontScale } = await import('@/testing/reactNativeStub');

type Node = { props: Record<string, unknown> };
const exam = (examId: string, name: string): ReviewedExam => ({
  examId,
  name,
  itemCount: 15,
  finishedAttemptCount: 22,
  bestFraction: 0.96,
  lastAttemptId: `${examId}-a`,
  lastScore: 20,
  lastTotalPoints: 23,
  lastFinishedAt: new Date(2026, 11, 8, 9, 41).getTime(),
});
const press = (element: Node | undefined) => (element?.props.onPress as () => void)();

afterEach(() => {
  cleanupHooks();
  setFontScale(1);
});
beforeEach(() => vi.clearAllMocks());

describe('ContinueReviewingList (Home)', () => {
  it('with no exam taken, keeps its heading, dims Show all and says "No exams yet" in one card with no button', () => {
    const tree = callComponent(ContinueReviewingList, { reviewing: { status: 'ready', exams: [], retry: vi.fn() } });
    const eyebrow = allNamed(tree, 'Eyebrow')[0];
    expect(eyebrow.props.label).toBe('CONTINUE REVIEWING');
    const link = eyebrow.props.trailing as Node;
    expect(link.props.accessibilityLabel).toBe('Show all exams');
    expect(link.props.disabled).toBe(true);
    const empty = allNamed(tree, 'HomeSectionEmpty')[0];
    expect(empty.props.title).toBe('No exams yet');
    expect(empty.props.body).toBe('Start an exam above and it shows up here.');
    expect(empty.props.icon).toBe('exam');
    expect(allNamed(tree, 'Button')).toHaveLength(0);
    expect(allNamed(tree, 'ReviewedExamRow')).toHaveLength(0);
  });

  it('draws nothing while the exams are still being read', () => {
    expect(callComponent(ContinueReviewingList, { reviewing: { status: 'loading', exams: [], retry: vi.fn() } })).toBeNull();
  });

  it('keeps Show all live when there are exams', () => {
    const tree = callComponent(ContinueReviewingList, { reviewing: { status: 'ready', exams: [exam('a', 'Algebra')], retry: vi.fn() } });
    expect((allNamed(tree, 'Eyebrow')[0].props.trailing as Node).props.disabled).toBeUndefined();
  });

  it('heads the rows with Show all, which opens the Exams tab; nothing links to the deleted list', () => {
    const tree = callComponent(ContinueReviewingList, { reviewing: { status: 'ready', exams: [exam('a', 'Algebra'), exam('b', 'English')], retry: vi.fn() } });
    const eyebrow = allNamed(tree, 'Eyebrow')[0];
    expect(eyebrow.props.label).toBe('CONTINUE REVIEWING');
    const link = eyebrow.props.trailing as Node;
    expect(link.props.accessibilityLabel).toBe('Show all exams');
    press(link);
    expect(router.navigate).toHaveBeenCalledWith('/exams');
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('ContinueReviewingList rows (Home holds at most 3)', () => {
  it.each([1, 3])('draws one row per exam given (%i), with a divider only between rows', (count) => {
    const exams = Array.from({ length: count }, (_, index) => exam(`e${index}`, `Exam ${index}`));
    const tree = callComponent(ContinueReviewingList, { reviewing: { status: 'ready', exams } });
    const rows = allNamed(tree, 'ReviewedExamRow');
    expect(rows.map((row) => (row.props.exam as ReviewedExam).examId)).toEqual(exams.map((item) => item.examId));
    expect(allNamed(tree, 'Divider')).toHaveLength(count - 1);
    expect(allNamed(tree, 'ShowAllLink')).toHaveLength(1);
  });
});

describe('ContinueReviewingList when the phone could not be read', () => {
  it('keeps its heading, drops Show all, and shows the note with Try again instead of vanishing', () => {
    const retry = vi.fn();
    const tree = callComponent(ContinueReviewingList, { reviewing: { status: 'error', exams: [], retry } });
    expect(allNamed(tree, 'Eyebrow')[0].props.label).toBe('CONTINUE REVIEWING');
    expect(allNamed(tree, 'Eyebrow')[0].props.trailing).toBeUndefined();
    expect(allNamed(tree, 'ReviewedExamRow')).toHaveLength(0);
    const note = allNamed(tree, 'HomeSectionReadError')[0];
    expect(note.props).toMatchObject({ message: "Couldn't read your exams from this phone.", isRetrying: false, onRetry: retry });
  });

  it('while Try again reads, keeps the same note, busy, rather than the loading skeleton or nothing', () => {
    const tree = callComponent(ContinueReviewingList, { reviewing: { status: 'retrying', exams: [], retry: vi.fn() } });
    expect(allNamed(tree, 'Eyebrow')[0].props.label).toBe('CONTINUE REVIEWING');
    expect(allNamed(tree, 'HomeSectionReadError')[0].props.isRetrying).toBe(true);
  });
});

describe('ReviewedExamRow', () => {
  const draw = (item: ReviewedExam) => renderHook(() => callComponent(ReviewedExamRow, { exam: item })).result;

  it('shows the best score, the name, when it was last taken (date and time) and the counts, in that order', () => {
    const item = exam('a', 'Civil Service drill');
    expect(textsIn(draw(item))).toEqual(['96%', 'Civil Service drill', formatDateAndTime(item.lastFinishedAt!), '15 items · 22 attempts · last 20/23']);
  });

  it('says "1 attempt" for one, and a dash for a best score that is not known', () => {
    const texts = textsIn(draw({ ...exam('a', 'Algebra'), finishedAttemptCount: 1, bestFraction: null }));
    expect(texts[0]).toBe('–');
    expect(texts[3]).toContain('1 attempt ·');
  });

  it('is a button that says it opens the exam, and opens that exam', () => {
    const [button] = allNamed(draw(exam('exam-9', 'Algebra')), 'Pressable');
    expect(button.props).toMatchObject({ accessibilityRole: 'button', accessibilityHint: 'Opens the exam' });
    press(button);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exams/[id]', params: { id: 'exam-9' } });
  });

  it('keeps each line to one line at ordinary text', () => {
    const lines = allNamed(draw(exam('a', 'Algebra')), 'Text').map((text) => text.props.numberOfLines);
    expect(lines.slice(1)).toEqual([1, 1, 1]);
  });

  it('shows the whole name at large text, with the date and counts wrapping to three lines', () => {
    setFontScale(1.6);
    const lines = allNamed(draw(exam('a', 'Algebra')), 'Text').map((text) => text.props.numberOfLines);
    expect(lines.slice(1)).toEqual([undefined, 3, 3]);
  });
});
