import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { usePathname } from 'expo-router';
import { markNoticeOpened } from './actions';
import { describeNoticeTap } from './noticeTap';
import { openNoticeRoute } from './openNoticeRoute';

/**
 * A tap on one of the phone's notifications (warm or cold start): open its screen and mark its row read.
 * Each arrival is handled once, even when the hook renders again, and the daily study reminder (one id
 * for every day) is told apart by the day it arrived.
 */
export function useNoticeTaps(): void {
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledRef = useRef<string | null>(null);
  // Read at tap time, not a reason to run again: a tap is handled once, wherever the person is.
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  });
  useEffect(() => {
    if (!lastResponse) return;
    const { request, date } = lastResponse.notification;
    const handledKey = `${request.identifier}@${date}`;
    if (handledRef.current === handledKey) return;
    const tap = describeNoticeTap(request, date);
    if (!tap) return;
    handledRef.current = handledKey;
    if (tap.noticeId) markNoticeOpened(tap.noticeId).catch((error: unknown) => console.warn('[reviewer] notification not marked read', error));
    openNoticeRoute(tap.url, pathnameRef.current);
  }, [lastResponse]);
}
