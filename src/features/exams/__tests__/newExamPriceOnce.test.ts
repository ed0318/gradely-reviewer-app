import { describe, expect, it, vi } from 'vitest';

/**
 * U-9 "Done when: cost and balance each appear once on the screen". New exam draws the cost strip above and the
 * footer below; together they say the price once (on the button) and the balance once ("Balance after").
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/FormMessage', () => import('@/testing/componentStubs'));

const { callComponent, collectElements, textOf, textsIn } = await import('@/testing/elementTree');
const { describePoints } = await import('@/features/points/pointWords');
const { formatPoints } = await import('@/lib/pointUnits');
const { ExamCostStrip } = await import('../components/ExamCostStrip');
const { CreateExamFooter } = await import('../components/CreateExamFooter');

/** Every word on the screen's two parts. */
function wordsOnScreen(itemCount: number, balanceUnits: number) {
  const costUnits = itemCount;
  const strip = callComponent(ExamCostStrip, { itemCount, questionCount: itemCount, balanceUnits });
  const footer = callComponent(CreateExamFooter, {
    isScheduled: false,
    costUnits,
    balanceUnits,
    balanceAfter: balanceUnits - costUnits,
    problem: null,
    isBusy: false,
    isDisabled: false,
    onSubmit: vi.fn(),
  });
  // `textsIn` walks every prop, so the price pill passed as the button's `trailing` is in the footer's words.
  return { all: [...textsIn(strip), ...textsIn(footer)], strip: textsIn(strip), footer, costUnits };
}

const count = (texts: string[], needle: string) => texts.filter((text) => text.includes(needle)).length;

describe('New exam shows the price and the balance once each', () => {
  for (const [items, balance] of [
    [30, 568],
    [1, 4],
    [100, 1_000],
  ] as const) {
    it(`${items} items, balance ${formatPoints(balance)}`, () => {
      const { all, strip, footer, costUnits } = wordsOnScreen(items, balance);
      const price = describePoints(costUnits);
      expect(count(all, price)).toBe(1);
      expect(strip.join(' ')).not.toContain(price);
      expect(strip.join(' ')).not.toMatch(/point|balance/i);
      expect(count(textsIn(footer), 'Balance after')).toBe(1);
      expect(strip).toContain(`${items} ${items === 1 ? 'item' : 'items'}`);
      expect(collectElements(footer).map((element) => textOf(element)).join(' ')).toContain(formatPoints(balance - costUnits));
    });
  }
});
