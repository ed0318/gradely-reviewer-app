import { useEffect } from 'react';
import { openNextTickPlayer } from '../nextFeedback';

/** Holds the Next tick's player while the exam screen is open and Sound on Next is on; released when either ends. */
export function useNextTickPlayer(isSoundOn: boolean): void {
  useEffect(() => (isSoundOn ? openNextTickPlayer() : undefined), [isSoundOn]);
}
