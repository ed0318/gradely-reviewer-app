import { useCallback, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import type { FoldKey } from './useWeakSpotsFolds';

/** A little air above a fold's header when it is scrolled to. */
const HEADER_MARGIN = 8;

/**
 * Turning a page swaps the rows under a fold's header. If the header is on screen nothing
 * moves; if the student had scrolled past it, the view goes back to it, so they never land
 * in the middle of the next page with no idea which section it is.
 */
export function useKeepFoldInView() {
  const scrollRef = useRef<ScrollView>(null);
  const scrollTop = useRef(0);
  const foldTops = useRef<Partial<Record<FoldKey, number>>>({});

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollTop.current = event.nativeEvent.contentOffset.y;
  }, []);

  const onFoldLayout = useCallback((key: FoldKey, top: number) => {
    foldTops.current[key] = top;
  }, []);

  const keepFoldInView = useCallback((key: FoldKey) => {
    const top = foldTops.current[key];
    if (top === undefined || scrollTop.current <= top) return;
    scrollRef.current?.scrollTo({ y: Math.max(0, top - HEADER_MARGIN), animated: false });
  }, []);

  return { scrollRef, onScroll, onFoldLayout, keepFoldInView };
}
