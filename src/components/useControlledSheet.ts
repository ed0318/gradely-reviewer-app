import { useCallback, useEffect, useRef } from 'react';
import type { SheetHandle } from './Sheet';

/**
 * Drives a `Sheet` from a `visible` flag. Dragging the sheet away, or Android's
 * back, closes it and tells the caller through `onDismiss`, the same as the
 * sheet's own quiet button would.
 */
export function useControlledSheet(visible: boolean, onDismiss: () => void) {
  const sheetRef = useRef<SheetHandle>(null);
  const visibleRef = useRef(visible);
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  useEffect(() => {
    visibleRef.current = visible;
    if (visible) sheetRef.current?.expand();
    else sheetRef.current?.close();
  }, [visible]);

  const onOpenChange = useCallback((isOpen: boolean) => {
    if (!isOpen && visibleRef.current) onDismissRef.current();
  }, []);

  return { sheetRef, onOpenChange };
}
