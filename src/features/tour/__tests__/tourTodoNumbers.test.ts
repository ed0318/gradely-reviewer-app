import { describe, expect, it, vi } from 'vitest';
import { TOUR_STEPS } from '../steps';

/**
 * Android device pass, 12 Dec: at 200 % text the card's "1." wrapped and left the full stop alone on the next line,
 * because the number column was a fixed 18 px. It now grows with the text size and the number never wraps.
 */

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('../store', () => ({ dispatchTour: vi.fn() }));
vi.mock('../components/TourCardHeader', () => ({ TourCardHeader: Object.assign(() => null, { displayName: 'TourCardHeader' }) }));
vi.mock('../components/TourSegments', () => ({ TourSegments: Object.assign(() => null, { displayName: 'TourSegments' }) }));
vi.mock('../components/TourOutlineButton', () => ({ TourOutlineButton: Object.assign(() => null, { displayName: 'TourOutlineButton' }) }));

const { setFontScale } = await import('@/testing/reactNativeStub');
const { allNamed, callComponent } = await import('@/testing/elementTree');
const { todoNumberWidth } = await import('../todoNumberWidth');
const { TourStepCard } = await import('../components/TourStepCard');

const draw = () =>
  callComponent(TourStepCard, { index: 2, step: TOUR_STEPS[2], isDone: false, isMissed: false, screenReaderHint: null, onShowMe: vi.fn(), onClose: vi.fn() });
const numbers = (tree: unknown) => allNamed(tree, 'Text').filter((text) => /^\d+\.$/.test(String(text.props.children)));

describe('the number column of the to-do list', () => {
  it('is 18 at normal size and grows with the text size, never smaller', () => {
    expect(todoNumberWidth(1)).toBe(18);
    expect(todoNumberWidth(0.85)).toBe(18);
    expect(todoNumberWidth(2)).toBe(36);
    expect(todoNumberWidth(1.3)).toBe(24);
  });

  it('gives each number one line and the width for the text size', () => {
    setFontScale(2);
    const found = numbers(draw());
    expect(found).toHaveLength(TOUR_STEPS[2].todo.length);
    for (const text of found) {
      expect(text.props.numberOfLines).toBe(1);
      expect(JSON.stringify(text.props.style)).toContain('"width":36');
    }
    setFontScale(1);
  });
});
