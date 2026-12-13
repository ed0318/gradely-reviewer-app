import { useEffect } from 'react';
import { Alert } from 'react-native';
import type { LinkProvider } from '@/api/signInLinks';
import { moveCopy } from '@/features/profile/signInLinkCopy';

/**
 * Asks whether to delete the empty account that holds the identity, whenever
 * the server has offered to. Two answers: "Keep both" changes nothing, and the
 * other deletes that account and links here. Backing out of the dialog on
 * Android counts as keeping both.
 */
export function useMoveSignInAlert(
  move: { provider: LinkProvider } | null,
  onConfirm: () => void,
  onCancel: () => void,
): void {
  const provider = move?.provider ?? null;
  useEffect(() => {
    if (!provider) return;
    const copy = moveCopy(provider);
    Alert.alert(
      copy.title,
      copy.body,
      [
        { text: copy.cancel, style: 'cancel', onPress: onCancel },
        { text: copy.confirm, style: 'destructive', onPress: onConfirm },
      ],
      { cancelable: true, onDismiss: onCancel },
    );
    // Asked once per offer. The handlers are the store's own and do not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider]);
}
