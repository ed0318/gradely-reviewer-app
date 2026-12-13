import { useEffect, useState, useSyncExternalStore } from 'react';
import { fetchSignInLinks } from '@/api/signInLinks';
import { ConnectedSignInsStore } from './connectedSignInsStore';
import { confirmMove, linkProvider, resumeAppleLink } from './signInLinkFlows';

/**
 * The Connected sign-ins section's data and actions.
 *
 * Reads the list when the screen opens, finishes an Apple link that was left
 * waiting, and stops everything when the screen goes. See the store for the rules.
 */
export function useConnectedSignIns() {
  const [store] = useState(
    () => new ConnectedSignInsStore({ fetchLinks: fetchSignInLinks, link: linkProvider, move: confirmMove, resume: resumeAppleLink }),
  );
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);
  useEffect(() => store.attach(), [store]);

  return {
    state,
    retry: store.retry,
    link: store.link,
    confirmMove: store.confirmMove,
    cancelMove: store.cancelMove,
    dismissDialog: store.dismissDialog,
  };
}
