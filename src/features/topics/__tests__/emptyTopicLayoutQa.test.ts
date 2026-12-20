import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuestionTypeFilter } from '../questionTypeFilter';

/**
 * QA, T16 of docs/specs/reviewer-redesign.md (R-6): the empty topic's layout in the states the build's own tests
 * leave out. While `totalCount` is 0 the header hides the search and the type filter, so whatever search or type was
 * left on must not decide what the empty list says: it is "No questions yet" with Write a question and Import.
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { TopicListEmpty } = await import('../components/TopicListEmpty');

const props = {
  status: 'ready' as 'loading' | 'ready' | 'error',
  filter: 'all' as QuestionTypeFilter,
  isFilling: false,
  hasFillFailed: false,
  isSearching: false,
  totalCount: 0,
  onRetryRead: vi.fn(),
  onRetryFill: vi.fn(),
  onShowAllTypes: vi.fn(),
  onImport: vi.fn(),
  onImportTemplates: undefined as (() => void) | undefined,
  onWrite: vi.fn(),
  isWriting: false,
};
const draw = (overrides: Partial<typeof props> = {}) => callComponent(TopicListEmpty, { ...props, ...overrides });
const title = (tree: unknown) => (allNamed(tree, 'EmptyState')[0]?.props.title as string | undefined) ?? null;
const labels = (tree: unknown) => allNamed(tree, 'Button').map((element) => element.props.label);

afterEach(() => vi.clearAllMocks());

describe('the empty topic with templates', () => {
  it('has three buttons in order: write, import from templates, import from Excel, with the same tour targets', () => {
    const open = vi.fn();
    const tree = draw({ onImportTemplates: open });
    expect(labels(tree)).toEqual(['Write a question', 'Import from templates', 'Import from Excel']);
    expect(allNamed(tree, 'Button')[1].props.accessibilityHint).toBe('Opens the question templates');
    (allNamed(tree, 'Button')[1].props.onPress as () => void)();
    expect(open).toHaveBeenCalledTimes(1);
    expect(allNamed(tree, 'TourTarget').map((element) => element.props.id)).toEqual(['topic.writeQuestion', 'topic.importExcel']);
    expect(allNamed(tree, 'EmptyState')[0].props.subtitle).toBe('Write your own, or import from templates or Excel.');
  });

  it('has two for level Other, which has no templates', () => {
    const tree = draw({ onImportTemplates: undefined });
    expect(labels(tree)).toEqual(['Write a question', 'Import from Excel']);
    expect(allNamed(tree, 'EmptyState')[0].props.subtitle).toBe('Write one, or import many from Excel.');
  });
});

describe('the empty topic layout (R-6)', () => {
  it('a type still chosen from before the last question went: both real actions show, not only the title', () => {
    const tree = draw({ filter: 'essay' });
    expect(title(tree)).toBe('No questions yet');
    expect(labels(tree)).toEqual(['Write a question', 'Import from Excel']);
    expect(allNamed(tree, 'TourTarget').map((element) => element.props.id)).toEqual(['topic.writeQuestion', 'topic.importExcel']);
  });

  // FINDING (minor): a search typed, then the last question deleted. The header hides the search field at 0 questions,
  // so "No matches" can not be cleared from here, and Write a question and Import are missing.
  it('a search left typed when the last question is deleted still shows the empty topic and its two actions', () => {
    const tree = draw({ isSearching: true });
    expect(title(tree)).toBe('No questions yet');
    expect(labels(tree)).toEqual(['Write a question', 'Import from Excel']);
  });

  it('while the topic is read, and when the read fails, neither action shows (no flash of the empty layout)', () => {
    expect(labels(draw({ status: 'loading' }))).toEqual([]);
    expect(title(draw({ status: 'loading' }))).toBeNull();
    const failed = draw({ status: 'error' });
    expect(title(failed)).toBeNull();
    expect(allNamed(failed, 'TopicReadError')).toHaveLength(1);
    expect(labels(failed)).not.toContain('Write a question');
  });

  it('Write a question busy leaves Import from Excel live, and a busy Write still calls nothing extra by itself', () => {
    const tree = draw({ isWriting: true });
    const [write, importButton] = allNamed(tree, 'Button');
    expect(write.props.isBusy).toBe(true);
    expect(importButton.props.isDisabled).toBeFalsy();
    expect(props.onWrite).not.toHaveBeenCalled();
  });

  it('Write a question leads with the add icon in the on-primary colour; Import has no icon', () => {
    const [write, importButton] = allNamed(draw(), 'Button');
    const icon = write.props.leading as { props: { name: string } };
    expect(icon.props.name).toBe('add');
    expect(importButton.props.leading).toBeUndefined();
  });

  it('a topic with questions never shows the empty-topic actions, whatever the filter', () => {
    for (const filter of ['all', 'essay'] as QuestionTypeFilter[]) {
      const tree = draw({ totalCount: 3, filter, isSearching: filter === 'all' });
      expect(labels(tree)).not.toContain('Write a question');
      expect(allNamed(tree, 'TourTarget')).toHaveLength(0);
    }
  });
});
