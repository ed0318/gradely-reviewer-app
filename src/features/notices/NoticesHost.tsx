import { useNoticeTaps } from './useNoticeTaps';
import { useReceivedNotices } from './useReceivedNotices';

/** Draws nothing. Listens for the phone's notifications while the person is signed in: counts them, and opens the screen a tap is about. */
export function NoticesHost(): null {
  useReceivedNotices();
  useNoticeTaps();
  return null;
}
