import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComboOption } from '@/components/ComboBox';
import { ALL_TOPICS } from '../weakSpotsTopicFilter';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/ComboBox', () => import('@/testing/componentStubs'));

const { allNamed, textsIn } = await import('@/testing/elementTree');
const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { WeakSpotsScopeRow } = await import('../components/WeakSpotsScopeRow');

const ALL_OPTION: ComboOption = { id: ALL_TOPICS, label: 'All topics', sample: '5 attempts' };
const TOPIC_OPTION: ComboOption = { id: 't1', label: 'Señorita vocab', sample: '5 attempts' };
const row = (value: string, options = [ALL_OPTION, TOPIC_OPTION]) =>
  renderHook(() => WeakSpotsScopeRow({ scopeText: 'From all your exams · 5 attempts', options, value, onChange: vi.fn() })).result;
const fieldOf = (tree: unknown) => allNamed(tree, 'ComboBox')[0]?.props as Record<string, unknown> | undefined;

afterEach(() => cleanupHooks());

describe('WeakSpotsScopeRow', () => {
  it('shows the TOPIC field with its own words, then the scope text whole', () => {
    const tree = row(ALL_TOPICS);
    expect(fieldOf(tree)).toMatchObject({
      label: 'TOPIC',
      value: ALL_TOPICS,
      searchPlaceholder: 'Search topics',
      emptyText: 'No topic matches that.',
    });
    expect(fieldOf(tree)?.options).toEqual([ALL_OPTION, TOPIC_OPTION]);
    expect(textsIn(tree)).toEqual(['From all your exams · 5 attempts']);
    expect(allNamed(tree, 'Text')[0].props.numberOfLines).toBeUndefined();
  });

  it('puts the field above the scope text, full width in the same view', () => {
    const children = (row(ALL_TOPICS) as { props: { children: unknown[] } }).props.children;
    expect(allNamed(children[0], 'ComboBox')).toHaveLength(1);
    expect(allNamed(children[1], 'Text')).toHaveLength(1);
  });

  it('searches the topic titles through the shared field, ignoring case and accents', () => {
    const search = fieldOf(row(ALL_TOPICS))?.search as (query: string) => ComboOption[];
    expect(search('SENOR').map((option) => option.id)).toEqual(['t1']);
    expect(search('').map((option) => option.id)).toEqual([ALL_TOPICS, 't1']);
    expect(search('zzz')).toEqual([]);
  });

  it('has no field when All topics is the only thing to choose', () => {
    const tree = row(ALL_TOPICS, [ALL_OPTION]);
    expect(fieldOf(tree)).toBeUndefined();
    expect(textsIn(tree)).toHaveLength(1);
  });

  it('hands the chosen id to onChange as it is', () => {
    const onChange = vi.fn();
    const tree = renderHook(() => WeakSpotsScopeRow({ scopeText: 'x', options: [ALL_OPTION, TOPIC_OPTION], value: ALL_TOPICS, onChange })).result;
    (fieldOf(tree)?.onChange as (id: string) => void)('t1');
    expect(onChange).toHaveBeenCalledWith('t1');
  });
});
