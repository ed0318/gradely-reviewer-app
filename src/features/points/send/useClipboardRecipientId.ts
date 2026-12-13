import { useCallback, useState } from 'react';
import * as Clipboard from 'expo-clipboard';
import { useIsMountedRef } from '@/state/useIsMountedRef';

/**
 * Paste for the User ID box: reads the clipboard once, on tap (iOS shows its own
 * "Allow paste" prompt then), and hands the text over. An empty clipboard, or one
 * that cannot be read, gives a note instead. The note clears on the next edit or paste.
 */
export function useClipboardRecipientId(onText: (text: string) => void) {
  const isMountedRef = useIsMountedRef();
  const [isEmptyNoteShown, setIsEmptyNoteShown] = useState(false);

  const paste = useCallback(async () => {
    let text = '';
    try {
      text = await Clipboard.getStringAsync();
    } catch (error) {
      console.warn('[reviewer] clipboard not readable', error);
    }
    if (!isMountedRef.current) return;
    const isEmpty = text.trim() === '';
    setIsEmptyNoteShown(isEmpty);
    if (!isEmpty) onText(text);
  }, [isMountedRef, onText]);

  const clearEmptyNote = useCallback(() => setIsEmptyNoteShown(false), []);
  return { paste: () => void paste(), isEmptyNoteShown, clearEmptyNote };
}
