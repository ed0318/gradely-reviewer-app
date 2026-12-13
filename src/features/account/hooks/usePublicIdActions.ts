import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useIsMountedRef } from '@/state/useIsMountedRef';

const COPIED_NOTE_MS = 2_500;

export const USER_ID_COPIED_NOTE = 'User ID copied';
export const USER_ID_SHARE_TITLE = 'My User ID';

/** What the share sheet carries: the ID, and why case matters. */
export const describeUserIdShareMessage = (publicId: string) => `My Gradely Reviewer User ID is ${publicId}. Type it exactly, because capital and small letters count.`;

/**
 * Copy and Share for the account's User ID. Copy puts exactly the 7 characters on the
 * clipboard and shows "User ID copied" for a moment (and says it, on iOS, which does not
 * read live regions). Share opens the system sheet. The timer is cleared when the screen goes.
 */
export function usePublicIdActions(publicId: string | null) {
  const isMountedRef = useIsMountedRef();
  const [isCopiedShown, setIsCopiedShown] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const copy = useCallback(async () => {
    if (!publicId) return;
    try {
      await Clipboard.setStringAsync(publicId);
    } catch (error) {
      console.warn('[reviewer] User ID not copied', error);
      return;
    }
    if (!isMountedRef.current) return;
    setIsCopiedShown(true);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(USER_ID_COPIED_NOTE);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setIsCopiedShown(false), COPIED_NOTE_MS);
  }, [publicId, isMountedRef]);

  const share = useCallback(async () => {
    if (!publicId) return;
    try {
      await Share.share({ message: describeUserIdShareMessage(publicId), title: USER_ID_SHARE_TITLE });
    } catch (error) {
      console.warn('[reviewer] User ID not shared', error);
    }
  }, [publicId]);

  return { copy: () => void copy(), share: () => void share(), isCopiedShown };
}
