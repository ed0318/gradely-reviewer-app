import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExamTopic } from '../hooks/useExamTopic';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 500 }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useExamForm } = await import('../hooks/useExamForm');

const NOW = Date.UTC(2026, 11, 10, 8, 0, 0);
const topicOf = (questionCount: number, id = 'topic-1'): ExamTopic => ({ id, title: 'Algebra', questionCount, examCount: 0, templateId: null });

afterEach(() => cleanupHooks());

function formFor(topic: ExamTopic) {
  const hook = renderHook(() => useExamForm());
  hook.result.applyTopic(topic);
  hook.result.setName('Quiz');
  return hook;
}

describe('useExamForm: the item count is every question of the topic', () => {
  it('makes a plan of 84 items for a topic of 84 questions, priced at 84 units', () => {
    const hook = formFor(topicOf(84));
    expect(hook.result.itemCount).toBe(84);
    expect(hook.result.costUnits).toBe(84);
    expect(hook.result.buildPlan(NOW)).toMatchObject({ topicId: 'topic-1', itemCount: 84 });
    expect(hook.result.findProblem(NOW)).toBeNull();
  });

  it('caps a topic of 250 questions at the 100 an exam holds', () => {
    const hook = formFor(topicOf(250));
    expect(hook.result.itemCount).toBe(100);
    expect(hook.result.costUnits).toBe(100);
    expect(hook.result.buildPlan(NOW)?.itemCount).toBe(100);
  });

  it('makes no plan for a topic with no questions, and says why', () => {
    const hook = formFor(topicOf(0));
    expect(hook.result.itemCount).toBe(0);
    expect(hook.result.costUnits).toBe(0);
    expect(hook.result.buildPlan(NOW)).toBeNull();
    expect(hook.result.findProblem(NOW)).toBe('This topic has no questions yet');
  });

  it('follows the topic when another is chosen: count, cost and the balance after', () => {
    const hook = formFor(topicOf(84));
    hook.result.applyTopic(topicOf(12, 'topic-2'));
    expect(hook.result.itemCount).toBe(12);
    expect(hook.result.costUnits).toBe(12);
    expect(hook.result.balanceAfter).toBe(488);
    expect(hook.result.buildPlan(NOW)).toMatchObject({ topicId: 'topic-2', itemCount: 12 });
    hook.result.applyTopic(topicOf(0, 'topic-3'));
    expect(hook.result.itemCount).toBe(0);
    expect(hook.result.buildPlan(NOW)).toBeNull();
  });
});
