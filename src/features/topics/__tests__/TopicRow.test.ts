import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TopicListItem } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { renderHook } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { TopicRow } = await import('../components/TopicRow');
const { formatDateAndTime, formatDateAndTimeSpoken } = await import('@/lib/formatDateTime');
const { setFontScale } = await import('@/testing/reactNativeStub');

const updatedAt = new Date(2026, 11, 9, 0, 42).getTime();
const topic = (subjectLabel: string | null): TopicListItem =>
  ({ id: 't1', title: 'Fractions', subjectLabel, questionCount: 12, updatedAt }) as TopicListItem;

afterEach(() => setFontScale(1));

describe('TopicRow', () => {
  it('shows the title, the subject and count, then when it was updated', () => {
    const tree = renderHook(() => callComponent(TopicRow, { topic: topic('Math'), onOpen: vi.fn() })).result;
    expect(textsIn(tree)).toEqual(['Fractions', 'Math · 12 questions', `Updated ${formatDateAndTime(updatedAt)}`]);
  });

  it('says the update in the accessibility label, and opens the topic when pressed', () => {
    const onOpen = vi.fn();
    const tree = renderHook(() => callComponent(TopicRow, { topic: topic(null), onOpen })).result;
    const [button] = allNamed(tree, 'Pressable');
    expect(button.props.accessibilityLabel).toBe(`Fractions, 12 questions, updated ${formatDateAndTimeSpoken(updatedAt)}`);
    (button.props.onPress as () => void)();
    expect(onOpen).toHaveBeenCalledWith('t1');
  });

  it('keeps each line to one row at ordinary text; at large text the title shows in full and the other lines take three', () => {
    const linesAt = (scale: number) => {
      setFontScale(scale);
      const tree = renderHook(() => callComponent(TopicRow, { topic: topic('Math'), onOpen: vi.fn() })).result;
      return allNamed(tree, 'Text').map((text) => text.props.numberOfLines);
    };
    expect(linesAt(1.3)).toEqual([1, 1, 1]);
    expect(linesAt(1.31)).toEqual([undefined, 3, 3]);
  });
});
