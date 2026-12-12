import { describe, expect, it, vi } from 'vitest';
import type { TopicListItem } from '@/db/records';

/**
 * Android device pass, 12 Dec: with Geometry (0 questions) as row 1 and Algebra as row 2, Show me for Questions,
 * Import and Flashcards lit Algebra. The spec has no rule that skips a topic without questions (step 7 lights
 * Add question on it instead), so row 1 is whatever the list shows first. The target used to follow the row's `index`,
 * which a list that recycles its cells can hand a cell late; it now follows the topic's id.
 */

vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('../components/TopicRow', () => ({ TopicRow: Object.assign(() => null, { displayName: 'TopicRow' }) }));

const { allNamed, callComponent } = await import('@/testing/elementTree');
const { TopicListRow } = await import('../components/TopicListRow');

const geometry = { id: 'geometry', title: 'Geometry', questionCount: 0 } as TopicListItem;
const algebra = { id: 'algebra', title: 'Algebra', questionCount: 4 } as TopicListItem;
const draw = (topic: TopicListItem, firstTopicId: string | undefined) => callComponent(TopicListRow, { topic, firstTopicId, onOpen: vi.fn() });

describe('the first-row tour target', () => {
  it('wraps the first topic, even one with no questions', () => {
    const targets = allNamed(draw(geometry, 'geometry'), 'TourTarget');
    expect(targets).toHaveLength(1);
    expect(targets[0].props.id).toBe('topics.firstRow');
  });

  it('does not wrap the second topic', () => {
    expect(allNamed(draw(algebra, 'geometry'), 'TourTarget')).toHaveLength(0);
  });

  it('follows the list when it reorders: the topic that becomes first is wrapped and the one that was first is not', () => {
    expect(allNamed(draw(algebra, 'algebra'), 'TourTarget')).toHaveLength(1);
    expect(allNamed(draw(geometry, 'algebra'), 'TourTarget')).toHaveLength(0);
  });

  it('wraps nothing before the list has a first topic', () => {
    expect(allNamed(draw(algebra, undefined), 'TourTarget')).toHaveLength(0);
  });
});
