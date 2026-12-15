import { afterEach, describe, expect, it, vi } from 'vitest';

/** R-9: an empty topic can be picked in New exam's Change, so Add questions shows for it. */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));

const { cleanupHooks, renderHook } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { TopicChoiceRow } = await import('../components/TopicChoiceRow');

type Topic = Parameters<(typeof TopicChoiceRow)['type']>[0]['topic'];
const topic = (questionCount: number): Topic => ({ id: 't1', title: 'Biology', subjectLabel: null, questionCount }) as Topic;
// `memo` wraps the function; the test calls the inner one.
const inner = (TopicChoiceRow as unknown as { type: (props: { topic: Topic; onChoose: (id: string) => void }) => unknown }).type;
const row = (questionCount: number, onChoose = vi.fn()) => ({
  onChoose,
  props: allNamed(renderHook(() => callComponent(inner as never, { topic: topic(questionCount), onChoose })).result, 'Row')[0].props,
});

afterEach(() => cleanupHooks());

describe('TopicChoiceRow', () => {
  it('lets a topic with no questions be picked, still saying "No questions yet"', () => {
    const { props, onChoose } = row(0);
    expect(props.subtitle).toBe('No questions yet');
    expect(typeof props.onPress).toBe('function');
    (props.onPress as () => void)();
    expect(onChoose).toHaveBeenCalledWith('t1');
  });

  it('lets a topic with questions be picked and shows its count', () => {
    const { props, onChoose } = row(3);
    expect(props.subtitle).toBe('3 questions');
    (props.onPress as () => void)();
    expect(onChoose).toHaveBeenCalledWith('t1');
  });
});
