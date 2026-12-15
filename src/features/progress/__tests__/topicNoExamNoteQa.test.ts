import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA for D-6 (docs/specs/reviewer-redesign.md): the note Progress shows when "See progress for this topic" came from a
 * topic with no finished exam. It names the topic once its read is in, falls back to "This topic", is a polite live
 * region (Android) and is announced on iOS, once per text.
 */

const summary = vi.hoisted(() => ({ state: { status: 'loading' } as Record<string, unknown> }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/features/topics/hooks/useTopicSummary', () => ({ useTopicSummary: () => ({ state: summary.state }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { AccessibilityInfo, Platform } = await import('react-native');
const { TopicNoExamNote } = await import('../components/TopicNoExamNote');

/** The note's own tree: TopicNoExamNote returns the SpokenNote element, which is rendered here in the same hook. */
const draw = (topicId = 'geo') =>
  renderHook(() => {
    const element = TopicNoExamNote({ topicId }) as { type: unknown; props: { text: string } } | null;
    return element === null ? null : callComponent(element.type, element.props);
  });

beforeEach(() => {
  vi.clearAllMocks();
  Platform.OS = 'android';
});
afterEach(() => cleanupHooks());

describe('the "no finished exam yet" note (D-6)', () => {
  it('waits for the topic\'s name rather than flash "This topic"', () => {
    summary.state = { status: 'loading' };
    expect(draw().result).toBeNull();
  });

  it('names the topic, including ñ', () => {
    summary.state = { status: 'ready', topic: { id: 'geo', title: 'Pagbasa at Pagsusuri: Señales' }, examCount: 2 };
    const tree = draw().result;
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe('Pagbasa at Pagsusuri: Señales has no finished exam yet. Showing all topics.');
    expect((tree as { props: Record<string, unknown> }).props.accessibilityLiveRegion).toBe('polite');
  });

  it('says "This topic" when the topic is gone or its read failed', () => {
    summary.state = { status: 'error' };
    expect(allNamed(draw().result, 'InfoNote')[0].props.text).toBe('This topic has no finished exam yet. Showing all topics.');
  });

  it('is announced on iOS once, not on every render', () => {
    Platform.OS = 'ios';
    summary.state = { status: 'ready', topic: { id: 'geo', title: 'Geometry' }, examCount: 1 };
    const hook = draw();
    hook.rerender();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Geometry has no finished exam yet. Showing all topics.');
  });

  it('is not announced on Android, where the live region speaks it', () => {
    summary.state = { status: 'ready', topic: { id: 'geo', title: 'Geometry' }, examCount: 1 };
    draw();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });
});
