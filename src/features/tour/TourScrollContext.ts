import { createContext, useMemo, type RefObject } from 'react';
import type { ScrollView, View } from 'react-native';

/**
 * What a screen with tour targets lets the tour do to its scrolling: move to an offset, and say which view
 * holds the content so a target can find where it sits in it. A virtualized list that cannot tell leaves
 * `getContentView` null, and the target scrolls to the top instead.
 */
export type TourScroller = {
  scrollToOffset: (offset: number) => void;
  getContentView: () => View | null;
};

/**
 * The scroll a screen's tour targets sit in. A `TourTarget` below it scrolls itself into view when Show me
 * finds it out of the window. Screens whose targets are always in view need not provide it.
 */
export const TourScrollContext = createContext<TourScroller | null>(null);

/** `getInnerViewRef` is on every ScrollView at runtime but missing from React Native's type for it. */
type ScrollViewWithInnerView = ScrollView & { getInnerViewRef?: () => View | null };

/** A `ScrollView` as the tour sees it. */
export function useScrollViewScroller(scrollRef: RefObject<ScrollView | null>): TourScroller {
  return useMemo(
    () => ({
      scrollToOffset: (offset: number) => scrollRef.current?.scrollTo({ y: offset, animated: false }),
      getContentView: () => (scrollRef.current as ScrollViewWithInnerView | null)?.getInnerViewRef?.() ?? null,
    }),
    [scrollRef],
  );
}

/** Any list with `scrollToOffset` (FlashList), as the tour sees it: it can go to the top, not to a row it has not drawn. */
export function useListScroller(listRef: RefObject<{ scrollToOffset: (params: { offset: number; animated?: boolean }) => void } | null>): TourScroller {
  return useMemo(
    () => ({
      scrollToOffset: (offset: number) => listRef.current?.scrollToOffset({ offset, animated: false }),
      getContentView: () => null,
    }),
    [listRef],
  );
}
