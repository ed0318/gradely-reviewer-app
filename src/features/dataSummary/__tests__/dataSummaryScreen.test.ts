import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Settings → Your data → Data summary (U-11, 5b copy): loading shows skeleton rows, a failed read offers Try again and
 * reads again, an empty phone shows zeros with the note, and nothing here touches the network.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));
vi.mock('@/components/Collapsible', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyStateWithAction', () => import('@/testing/componentStubs'));
vi.mock('@/components/PushedScreenHeader', () => import('@/testing/componentStubs'));
vi.mock('@/components/Screen', () => import('@/testing/componentStubs'));
vi.mock('@/components/StatBar', () => ({ StatBar: Object.assign(() => null, { displayName: 'StatBar' }) }));
vi.mock('@/components/Bone', () => ({ Bone: Object.assign(() => null, { displayName: 'Bone' }) }));
const reads = vi.hoisted(() => ({ summary: vi.fn() }));
vi.mock('@/features/dataSummary/queries', () => ({ DATA_SUMMARY_KEY: ['settings', 'dataSummary'], readDataSummaryNow: reads.summary }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { default: DataSummaryScreen } = await import('../../../../app/settings/data-summary');
const { DataSummaryCards } = await import('../components/DataSummaryCards');
const { QuestionsBreakdownRow } = await import('../components/QuestionsBreakdownRow');

const ZERO = { multiple: 0, truefalse: 0, identification: 0, essay: 0 };
const SUMMARY = {
  topicCount: 3,
  questionCount: 20,
  questionsByType: { multiple: 12, truefalse: 5, identification: 3, essay: 0 },
  examCount: 5,
  finishedAttemptCount: 7,
  inProgressAttemptCount: 1,
  databaseBytes: 122_880,
};
const EMPTY = { topicCount: 0, questionCount: 0, questionsByType: ZERO, examCount: 0, finishedAttemptCount: 0, inProgressAttemptCount: 0, databaseBytes: 4_096 };

type Props = Record<string, unknown>;
const header = (tree: unknown) => allNamed(tree, 'PushedScreenHeader')[0].props as Props;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
  cleanupHooks();
  vi.unstubAllGlobals();
});

describe('the Data summary screen', () => {
  it('while reading: skeleton rows, the plain eyebrow, no error', () => {
    reads.summary.mockReturnValueOnce(new Promise(() => undefined));
    const tree = renderHook(() => DataSummaryScreen() as unknown).result;
    expect(allNamed(tree, 'DataSummarySkeleton')).toHaveLength(1);
    expect(allNamed(tree, 'EmptyStateWithAction')).toHaveLength(0);
    expect(header(tree)).toMatchObject({ backLabel: 'Settings', eyebrow: 'ON THIS PHONE', title: 'Data summary' });
  });

  it('once read: the cards with the summary, and the size in the eyebrow ("~120 KB")', async () => {
    reads.summary.mockResolvedValueOnce(SUMMARY);
    const hook = renderHook(() => DataSummaryScreen() as unknown);
    await settle();
    expect(allNamed(hook.result, 'DataSummaryCards')[0].props.summary).toEqual(SUMMARY);
    expect(header(hook.result).eyebrow).toBe('ON THIS PHONE · ~120 KB');
  });

  it('an empty phone shows the cards with zeros, not an empty or error screen', async () => {
    reads.summary.mockResolvedValueOnce(EMPTY);
    const hook = renderHook(() => DataSummaryScreen() as unknown);
    await settle();
    expect(allNamed(hook.result, 'DataSummaryCards')).toHaveLength(1);
    expect(allNamed(hook.result, 'EmptyStateWithAction')).toHaveLength(0);
    expect(header(hook.result).eyebrow).toBe('ON THIS PHONE · ~4 KB');
  });

  it('a failed read: "Could not read your data" with Try again, which reads again and shows the cards', async () => {
    reads.summary.mockRejectedValueOnce(new Error('SQLITE_BUSY')).mockResolvedValueOnce(SUMMARY);
    const hook = renderHook(() => DataSummaryScreen() as unknown);
    await settle();
    const error = allNamed(hook.result, 'EmptyStateWithAction')[0].props as Props & { onAction: () => void };
    expect(error).toMatchObject({ title: 'Could not read your data', subtitle: 'Something went wrong reading this phone.', actionLabel: 'Try again' });
    expect(allNamed(hook.result, 'DataSummaryCards')).toHaveLength(0);

    error.onAction();
    await settle();
    expect(reads.summary).toHaveBeenCalledTimes(2);
    expect(allNamed(hook.result, 'EmptyStateWithAction')).toHaveLength(0);
    expect(allNamed(hook.result, 'DataSummaryCards')).toHaveLength(1);
  });

  it('never calls the network (works in airplane mode)', async () => {
    reads.summary.mockResolvedValueOnce(SUMMARY);
    renderHook(() => DataSummaryScreen() as unknown);
    await settle();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('DataSummaryCards', () => {
  // Each count is a CountRow (a Row with the number as trailing text, 50 high); the shallow tree shows its props.
  const rows = (tree: unknown) => allNamed(tree, 'CountRow').map((row) => [row.props.title, String(row.props.count)]);
  const drawnRow = (title: string, count: number) => callComponent(allNamed(callComponent(DataSummaryCards, { summary: SUMMARY }), 'CountRow')[0].type, { title, count }) as { props: Props };

  it('shows each number in the same row as its label, in the 5b order and sections', () => {
    const tree = callComponent(DataSummaryCards, { summary: SUMMARY });
    expect(allNamed(tree, 'Eyebrow').map((eyebrow) => eyebrow.props.label)).toEqual(['YOUR STUDY MATERIAL', 'EXAMS']);
    expect(rows(tree)).toEqual([
      ['Topics', '3'],
      ['Exams', '5'],
      ['Attempts finished', '7'],
      ['Attempts in progress', '1'],
    ]);
    expect(drawnRow('Topics', 3).props).toMatchObject({ title: 'Topics', trailingText: '3', minHeight: 50 });
    expect(allNamed(tree, 'QuestionsBreakdownRow')).toHaveLength(1);
  });

  it('ends with the 5b note, on an empty phone too', () => {
    const note = 'Your topics, questions and exams are saved on this phone only. Your account and points are on our server. Keep a backup in case you lose your phone.';
    const tree = callComponent(DataSummaryCards, { summary: EMPTY });
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe(note);
    expect(rows(tree).map(([, value]) => value)).toEqual(['0', '0', '0', '0']);
  });
});

describe('QuestionsBreakdownRow', () => {
  it('folds the total with the biggest type beside it, and one labelled bar per type with its number', () => {
    const tree = callComponent(QuestionsBreakdownRow, { summary: SUMMARY });
    expect(allNamed(tree, 'Collapsible')[0].props).toMatchObject({ title: 'Questions', subtitle: '20 in total', trailingText: '12 multiple choice' });
    const bars = allNamed(tree, 'StatBar').map((bar) => [bar.props.label, bar.props.valueLabel, bar.props.labelWidth]);
    expect(bars).toEqual([
      ['Multiple choice', '12', 92],
      ['True or false', '5', 92],
      ['Identification', '3', 92],
      ['Essay', '0', 92],
    ]);
  });

  it('with no questions: "0 in total", no trailing type, and empty bars', () => {
    const tree = callComponent(QuestionsBreakdownRow, { summary: EMPTY });
    expect(allNamed(tree, 'Collapsible')[0].props).toMatchObject({ subtitle: '0 in total', trailingText: undefined });
    expect(allNamed(tree, 'StatBar').map((bar) => bar.props.fraction)).toEqual([0, 0, 0, 0]);
  });
});
