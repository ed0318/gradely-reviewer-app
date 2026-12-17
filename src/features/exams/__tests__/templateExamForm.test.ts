import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExamTopic } from '../hooks/useExamTopic';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ balanceUnits: 500 }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useExamForm } = await import('../hooks/useExamForm');

const NOW = Date.UTC(2026, 11, 10, 8, 0, 0);
const templateTopic = (questionCount: number, templateId: string): ExamTopic => ({ id: 'topic-1', title: 'Topic', questionCount, examCount: 0, templateId });

afterEach(() => cleanupHooks());

function formFor(topic: ExamTopic) {
  const hook = renderHook(() => useExamForm());
  hook.result.applyTopic(topic);
  hook.result.setName('Quiz');
  return hook;
}

describe('a school template topic', () => {
  it('starts at 20 of 60, picked at random, priced a unit an item', () => {
    const hook = formFor(templateTopic(60, 'hs-mathematics'));
    expect(hook.result.isTemplateTopic).toBe(true);
    expect(hook.result.templateBounds).toEqual({ min: 15, max: 50, isAll: false });
    expect(hook.result.itemCount).toBe(20);
    expect(hook.result.costUnits).toBe(20);
    expect(hook.result.buildPlan(NOW)).toEqual({ examName: 'Quiz', topicId: 'topic-1', itemCount: 20, shuffleQuestions: true, shuffleChoices: true, schedule: null });
  });

  it('refuses 14 and 51 with the range, and takes 15 and 50', () => {
    const hook = formFor(templateTopic(60, 'hs-mathematics'));
    // A count that cannot be made is still priced, at the nearest valid count.
    for (const [typed, priced] of [['14', 15], ['51', 50], ['', 15]] as const) {
      hook.result.typeTemplateCount(typed);
      expect(hook.result.isCountInRange).toBe(false);
      expect(hook.result.findProblem(NOW)).toBe('Pick 15 to 50 questions.');
      expect(hook.result.buildPlan(NOW)).toBeNull();
      expect(hook.result.costUnits).toBe(priced);
      // The yellow summary shows this count, so it says what the price is for.
      expect(hook.result.pricedCount).toBe(priced);
    }
    hook.result.typeTemplateCount('15');
    expect(hook.result.buildPlan(NOW)?.itemCount).toBe(15);
    hook.result.typeTemplateCount('50');
    expect(hook.result.buildPlan(NOW)?.itemCount).toBe(50);
    expect(hook.result.costUnits).toBe(50);
  });

  it('steps inside 15 to 50 and no further', () => {
    const hook = formFor(templateTopic(60, 'hs-mathematics'));
    hook.result.typeTemplateCount('50');
    hook.result.stepTemplateCount(1);
    expect(hook.result.itemCount).toBe(50);
    hook.result.typeTemplateCount('15');
    hook.result.stepTemplateCount(-1);
    expect(hook.result.itemCount).toBe(15);
  });

  it('with fewer than 15 questions makes the exam all of them, with nothing to type', () => {
    const hook = formFor(templateTopic(11, 'hs-mathematics'));
    expect(hook.result.templateBounds.isAll).toBe(true);
    expect(hook.result.itemCount).toBe(11);
    expect(hook.result.buildPlan(NOW)?.itemCount).toBe(11);
    expect(hook.result.costUnits).toBe(11);
  });

  it('stops at what the topic has when that is under 50', () => {
    const hook = formFor(templateTopic(30, 'hs-mathematics'));
    hook.result.typeTemplateCount('31');
    expect(hook.result.findProblem(NOW)).toBe('Pick 15 to 30 questions.');
  });
});

describe('a board exam template topic', () => {
  it('is charged like any exam: a unit an item, the pool is every question of the topic, own ones included', () => {
    const hook = formFor(templateTopic(70, 'bd-let-general'));
    expect(hook.result.poolCount).toBe(70);
    expect(hook.result.costUnits).toBe(20);
    expect(hook.result.buildPlan(NOW)).toEqual({ examName: 'Quiz', topicId: 'topic-1', itemCount: 20, shuffleQuestions: true, shuffleChoices: true, schedule: null });
  });
});

describe('an own topic', () => {
  it('is unchanged: every question, no count to pick', () => {
    const hook = formFor({ id: 'topic-1', title: 'Mine', questionCount: 84, examCount: 0, templateId: null });
    expect(hook.result.isTemplateTopic).toBe(false);
    expect(hook.result.itemCount).toBe(84);
    expect(hook.result.costUnits).toBe(84);
  });
});
