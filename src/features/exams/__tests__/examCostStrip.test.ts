import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { byLabel, callComponent, textsIn } = await import('@/testing/elementTree');
const { ExamCostStrip } = await import('../components/ExamCostStrip');

afterEach(() => cleanupHooks());
const draw = (props: { itemCount: number; costUnits: number; questionCount?: number }) => renderHook(() => callComponent(ExamCostStrip, props)).result;

describe('ExamCostStrip', () => {
  it('says "items" and "points" for many', () => {
    const tree = draw({ itemCount: 30, costUnits: 30 });
    expect(textsIn(tree).slice(0, 2)).toEqual(['30 items × 0.25 points', '7.5 points']);
    expect(byLabel(tree, '30 items at 0.25 points each is 7.5 points')).toBeDefined();
  });

  it('says "1 item" and "0.25 points" for one', () => {
    const tree = draw({ itemCount: 1, costUnits: 1 });
    expect(textsIn(tree).slice(0, 2)).toEqual(['1 item × 0.25 points', '0.25 points']);
    expect(byLabel(tree, '1 item at 0.25 points each is 0.25 points')).toBeDefined();
  });

  it('adds the cap note only when the topic has more questions than the exam holds', () => {
    expect(textsIn(draw({ itemCount: 100, costUnits: 100, questionCount: 250 }))).toContain('100 of 250 questions, picked at random');
    expect(textsIn(draw({ itemCount: 100, costUnits: 100, questionCount: 1200 }))).toContain('100 of 1,200 questions, picked at random');
    expect(textsIn(draw({ itemCount: 84, costUnits: 84, questionCount: 84 })).join(' ')).not.toContain('picked at random');
  });
});
