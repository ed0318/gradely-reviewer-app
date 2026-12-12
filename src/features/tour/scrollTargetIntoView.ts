import type { View } from 'react-native';
import type { TourScroller } from './TourScrollContext';

/** Space left above a target scrolled into view. */
const SCROLL_MARGIN = 24;

/** Scrolls the screen so `view` sits near the top of the window, wherever it is nested in the content. */
export function scrollTargetIntoView(view: View, scroller: TourScroller | null): void {
  if (!scroller) return;
  const content = scroller.getContentView();
  // A list that cannot say where a row is only goes back to its top, where the first row is.
  if (!content) return scroller.scrollToOffset(0);
  view.measureLayout(
    content,
    (_left, top) => scroller.scrollToOffset(Math.max(0, top - SCROLL_MARGIN)),
    () => undefined,
  );
}
