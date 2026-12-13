import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { byLabel, callComponent, textsIn } = await import('@/testing/elementTree');
const { ExamCostStrip } = await import('../components/ExamCostStrip');

afterEach(() => cleanupHooks());
const draw = (props: { itemCount: number; questionCount?: number }) => renderHook(() => callComponent(ExamCostStrip, props)).result;

describe('ExamCostStrip', () => {
  it('says only the item count for many, with no price or balance (the footer carries those)', () => {
    const tree = draw({ itemCount: 30 });
    expect(textsIn(tree)).toEqual(['30 items']);
    expect(byLabel(tree, '30 items')).toBeDefined();
  });

  it('says "1 item" for one', () => {
    const tree = draw({ itemCount: 1 });
    expect(textsIn(tree)).toEqual(['1 item']);
    expect(byLabel(tree, '1 item')).toBeDefined();
  });

  it('adds the cap note only when the topic has more questions than the exam holds', () => {
    expect(textsIn(draw({ itemCount: 100, questionCount: 250 }))).toContain('100 of 250 questions, picked at random');
    expect(textsIn(draw({ itemCount: 100, questionCount: 1200 }))).toContain('100 of 1,200 questions, picked at random');
    expect(textsIn(draw({ itemCount: 84, questionCount: 84 })).join(' ')).not.toContain('picked at random');
  });
});
