import { useCallback, useRef, useState } from 'react';
import type { LayoutChangeEvent, ScrollView } from 'react-native';
import { space } from '@/theme/theme';

/**
 * The preview sits under the column guide and the paste box, a long way below the button that was tapped.
 * Left there, someone who picked a file sees the screen unchanged and thinks nothing happened. So each read
 * scrolls to what it produced. `reads` re-keys the result so it lays out afresh, which is what fires
 * `onLayout` even when the new preview is the same size as the old.
 */
export function useRevealOnRead() {
  const scrollRef = useRef<ScrollView>(null);
  const isRevealPending = useRef(false);
  const [reads, setReads] = useState(0);

  const showResult = useCallback(() => {
    isRevealPending.current = true;
    setReads((count) => count + 1);
  }, []);

  const reveal = useCallback((event: LayoutChangeEvent) => {
    if (!isRevealPending.current) return;
    isRevealPending.current = false;
    scrollRef.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - space.gap), animated: true });
  }, []);

  return { scrollRef, reads, showResult, reveal };
}
