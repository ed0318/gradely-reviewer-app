import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComboOption } from '@/components/ComboBox';
import type { AttemptContent } from '../weakSpots';
import type { IndexedAttempt } from '../weakSpotsTopicFilter';
import { buildContent, type ItemSpec } from './weakSpotsFixtures';

/**
 * QA for the TOPIC field through the whole view (spec reviewer-weak-spots-topic-filter.md, "Dropdown search v2",
 * AC1, AC11, AC13, D12, D14): the real `WeakSpotsView`, hooks and `WeakSpotsScopeRow`, with only the two reads,
 * the body's leaves and the shared `ComboBox` stubbed. The field is read back from the props the row hands the
 * ComboBox, the way the student would see them, and a choice is made through the field's `onChange`.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/ComboBox', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/PrimaryPill', () => ({ PrimaryPill: Object.assign(() => null, { displayName: 'PrimaryPill' }) }));
vi.mock('@/layout/tabletScale', () => ({ scaledControl: (size: number) => size }));
vi.mock('../actions', () => ({ loadWeakSpotsIndex: vi.fn(), loadWeakSpotsContent: vi.fn() }));
const stub = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('../components/WeakSpotsSkeleton', () => stub('WeakSpotsSkeleton'));
vi.mock('../components/WeakSpotsContent', () => stub('WeakSpotsContent'));
vi.mock('../components/WeakSpotsNotice', () => stub('WeakSpotsNotice'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, nameOf, textsIn } = await import('@/testing/elementTree');
const { AccessibilityInfo } = await import('react-native');
const { invalidateQueries } = await import('@/lib/query');
const { loadWeakSpotsContent, loadWeakSpotsIndex } = await import('../actions');
const { ALL_TOPICS } = await import('../weakSpotsTopicFilter');
const { WeakSpotsView } = await import('../components/WeakSpotsView');
const { WeakSpotsBody } = await import('../components/WeakSpotsBody');

const loadContent = vi.mocked(loadWeakSpotsContent);
const loadIndex = vi.mocked(loadWeakSpotsIndex);
const announce = vi.mocked(AccessibilityInfo.announceForAccessibility);

const wrong = (text: string): ItemSpec => ({ text, outcome: 'wrong' });
// Newest first: Señorita (1), a deleted topic (1), Geometry (2). All topics = 4.
const SENORITA = buildContent({ id: 'sen', examId: 'exam-sen', topicId: 't-sen', topicTitle: 'Señorita vocab 📚', finishedAt: 90, items: [wrong('Hola?')] });
const DELETED = buildContent({ id: 'del', examId: 'exam-del', topicId: null, topicTitle: null, finishedAt: 80, items: [wrong('Gone?')] });
const GEOMETRY_1 = buildContent({ id: 'geo-1', examId: 'exam-geo', topicId: 't-geo', topicTitle: 'Geometry', finishedAt: 60, items: [wrong('Area?')] });
const GEOMETRY_2 = buildContent({ id: 'geo-2', examId: 'exam-geo', topicId: 't-geo', topicTitle: 'Geometry', finishedAt: 50, items: [wrong('Angle?')] });
const EVERY: AttemptContent[] = [SENORITA, DELETED, GEOMETRY_1, GEOMETRY_2];
const indexOf = (contents: AttemptContent[]): IndexedAttempt[] => contents.map(({ attempt, topicTitle }) => ({ attempt, topicTitle }));
const withoutTopic = (contents: AttemptContent[], topicId: string) =>
  contents.map((content) => (content.attempt.topicId === topicId ? { ...content, attempt: { ...content.attempt, topicId: null }, topicTitle: null } : content));

type Element = { type: unknown; key: unknown; props: Record<string, unknown> };
type FieldProps = { label: string; value: string; options: ComboOption[]; onChange: (id: string) => void; search: (query: string) => ComboOption[] };

/** The view's root is the tour's scroll provider around the ScrollView; the tests read the ScrollView. */
const scrollOf = (tree: unknown) => (tree as { props: { children: unknown } }).props.children;
const view = () => renderHook(() => scrollOf(WeakSpotsView()));
type View = ReturnType<typeof view>;
const children = (hook: View) => (hook.result as unknown as { props: { children: Array<Element | null> } }).props.children;
const rowElementOf = (hook: View) => children(hook)[0];
/** The row the view draws, rendered from the props it hands it. */
const rowOf = (hook: View) => {
  const element = rowElementOf(hook);
  return element === null ? null : (renderHook(() => callComponent(element.type, element.props)).result as Element);
};
const fieldOf = (hook: View) => {
  const row = rowOf(hook);
  return row === null ? undefined : (allNamed(row, 'ComboBox')[0]?.props as FieldProps | undefined);
};
/** What the ComboBox would show on the field: the label of the option whose id is the value, as it speaks "TOPIC: {label}". */
const shownChoice = (field: FieldProps | undefined) => field?.options.find((option) => option.id === field.value)?.label;
const bodyOf = (hook: View) => callComponent(WeakSpotsBody, allNamed(hook.result, 'WeakSpotsBody')[0].props as Parameters<typeof WeakSpotsBody>[0]);
const statusOf = (hook: View): string => {
  const body = bodyOf(hook);
  if (allNamed(body, 'WeakSpotsSkeleton').length > 0) return 'skeleton';
  if (allNamed(body, 'WeakSpotsContent').length > 0) return 'content';
  return 'notice';
};
async function choose(hook: View, id: string) {
  fieldOf(hook)?.onChange(id);
  await settle();
}

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  loadIndex.mockResolvedValue(indexOf(EVERY));
  loadContent.mockImplementation(async (window) => EVERY.filter((content) => window.some((entry) => entry.attempt.id === content.attempt.id)));
});

describe('the field from real attempts (AC1, AC11)', () => {
  it('lists All topics first with every attempt, then topics newest first, leaving the deleted topic out', async () => {
    const hook = view();
    await settle();
    const field = fieldOf(hook);
    expect(field?.label).toBe('TOPIC');
    expect(field?.options.map((option) => [option.label, option.sample])).toEqual([
      ['All topics', '4 attempts'],
      ['Señorita vocab 📚', '1 attempt'],
      ['Geometry', '2 attempts'],
    ]);
    expect(shownChoice(field)).toBe('All topics');
  });

  it('searches the real options through the field', async () => {
    const hook = view();
    await settle();
    const search = fieldOf(hook)!.search;
    expect(search('senorita').map((option) => option.id)).toEqual(['t-sen']);
    expect(search('GEO').map((option) => option.id)).toEqual(['t-geo']);
    expect(search('zzz')).toEqual([]);
  });

  it('has no field before the first read and none with no finished attempt (AC8)', async () => {
    const index = deferred<IndexedAttempt[]>();
    loadIndex.mockReturnValueOnce(index.promise);
    const hook = view();
    expect(fieldOf(hook)).toBeUndefined();
    index.resolve([]);
    await settle();
    expect(rowElementOf(hook)).toBeNull();
  });
});

describe('the choice survives reads, never remounted (AC13, D11)', () => {
  it('keeps the field as the first thing in the row, in the row first in the scroll, with the choice shown, through every read', async () => {
    // The first content read fails, so nothing is cached and every later read is a real one.
    loadContent.mockRejectedValueOnce(new Error('disk'));
    const hook = view();
    await settle();
    const seen: Array<{ status: string; rowType: unknown; rowKey: unknown; firstInRow: string; shown: string | undefined }> = [];
    const look = () => {
      const row = rowOf(hook) as unknown as { props: { children: Element[] } };
      seen.push({ status: statusOf(hook), rowType: rowElementOf(hook)?.type, rowKey: rowElementOf(hook)?.key, firstInRow: nameOf(row.props.children[0] as never), shown: shownChoice(fieldOf(hook)) });
    };
    look(); // read error at All topics

    const geoRead = deferred<AttemptContent[]>();
    loadContent.mockReturnValueOnce(geoRead.promise);
    await choose(hook, 't-geo');
    look(); // skeleton under the new choice, chosen from the error
    geoRead.resolve([GEOMETRY_1, GEOMETRY_2]);
    await settle();
    look(); // content

    const refreshIndex = deferred<IndexedAttempt[]>();
    loadIndex.mockReturnValueOnce(refreshIndex.promise);
    invalidateQueries('progress');
    await settle();
    look(); // a change elsewhere, read in flight
    refreshIndex.resolve(indexOf(EVERY));
    await settle();
    look(); // read again

    hook.blur();
    invalidateQueries('progress');
    hook.focus();
    await settle();
    look(); // back to the tab, after a change was marked while it was behind

    expect(seen.map((item) => item.status)).toEqual(['notice', 'skeleton', 'content', 'content', 'content', 'content']);
    expect(new Set(seen.map((item) => item.rowType)).size).toBe(1);
    expect(new Set(seen.map((item) => item.rowKey))).toEqual(new Set([null]));
    expect(new Set(seen.map((item) => item.firstInRow))).toEqual(new Set(['ComboBox']));
    expect(seen.map((item) => item.shown)).toEqual(['All topics', 'Geometry', 'Geometry', 'Geometry', 'Geometry', 'Geometry']);
    expect(loadIndex).toHaveBeenCalledTimes(3);
  });
});

describe('a chosen topic deleted elsewhere, through the field (AC6, D12)', () => {
  it('falls back to All topics on the field, drops the topic from the list and its search, and announces once', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-geo');
    expect(shownChoice(fieldOf(hook))).toBe('Geometry');
    announce.mockClear();

    loadIndex.mockResolvedValue(indexOf(withoutTopic(EVERY, 't-geo')));
    invalidateQueries('progress');
    await settle();

    const field = fieldOf(hook);
    expect(field?.value).toBe(ALL_TOPICS);
    expect(shownChoice(field)).toBe('All topics');
    expect(field?.options.map((option) => [option.label, option.sample])).toEqual([
      ['All topics', '4 attempts'],
      ['Señorita vocab 📚', '1 attempt'],
    ]);
    expect(field?.search('geometry')).toEqual([]);
    expect(textsIn(rowOf(hook))).toEqual(['From all your exams · 4 attempts']);
    expect(announce).toHaveBeenCalledExactlyOnceWith('Weak spots from all your exams, 4 attempts');
  });

  it('hides the field and keeps the scope text when the last topic goes while it is chosen, in the same row', async () => {
    const hook = view();
    await settle();
    await choose(hook, 't-sen');
    const rowType = rowElementOf(hook)?.type;

    loadIndex.mockResolvedValue(indexOf(withoutTopic(withoutTopic(EVERY, 't-geo'), 't-sen')));
    invalidateQueries('progress');
    await settle();

    expect(rowElementOf(hook)?.type).toBe(rowType);
    expect(fieldOf(hook)).toBeUndefined();
    expect(textsIn(rowOf(hook))).toEqual(['From all your exams · 4 attempts']);
    expect(statusOf(hook)).toBe('content');
    expect(announce).toHaveBeenLastCalledWith('Weak spots from all your exams, 4 attempts');
  });
});

describe('only All topics to choose (D14, spec progress log note)', () => {
  it('shows the scope text and no field when every attempt is of a deleted topic', async () => {
    loadIndex.mockResolvedValue(indexOf([DELETED]));
    loadContent.mockResolvedValue([DELETED]);
    const hook = view();
    await settle();
    expect(rowElementOf(hook)).not.toBeNull();
    expect(fieldOf(hook)).toBeUndefined();
    expect(textsIn(rowOf(hook))).toEqual(['From all your exams · 1 attempt']);
    expect(statusOf(hook)).toBe('content');
  });

  it('shows the field once a topic has an attempt again, in the same row', async () => {
    loadIndex.mockResolvedValue(indexOf([DELETED]));
    const hook = view();
    await settle();
    const rowType = rowElementOf(hook)?.type;
    loadIndex.mockResolvedValue(indexOf([SENORITA, DELETED]));
    invalidateQueries('progress');
    await settle();
    expect(rowElementOf(hook)?.type).toBe(rowType);
    expect(fieldOf(hook)?.options.map((option) => option.label)).toEqual(['All topics', 'Señorita vocab 📚']);
  });
});
