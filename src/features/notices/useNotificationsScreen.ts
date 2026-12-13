import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import type { NoticeRecord } from '@/db/records';
import { manilaStartOfDay } from '@/lib/manilaDay';
import { serverNow } from '@/lib/serverClock';
import { clearAllNotices, markAllNoticesSeen, markNoticeOpened } from './actions';
import { useNoticesQuery } from './hooks';
import { buildNoticeItems } from './noticeItems';
import { NOTIFICATIONS_SCREEN } from './noticeWords';
import { openNoticeRoute } from './openNoticeRoute';

const SEARCH_DEBOUNCE_MS = 200;

/**
 * Everything the Notifications screen does: the debounced search, the list read from SQLite, opening the
 * list (which zeroes the bell), a tap on a row, and Clear all after a confirmation. The screen only lays out.
 */
export function useNotificationsScreen() {
  const [query, setQuery] = useState('');
  const [committed, setCommitted] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setCommitted(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const search = committed.trim();

  const { data: notices } = useNoticesQuery(search);

  // Opening the list: the bell starts again from zero. Each row keeps its dot until it is tapped.
  useFocusEffect(
    useCallback(() => {
      markAllNoticesSeen().catch((error: unknown) => console.warn('[reviewer] could not mark notifications seen', error));
    }, []),
  );

  // "Today" and "Yesterday" move at Manila midnight: a list left open (or an app left in the background) is grouped again then.
  const todayStart = manilaStartOfDay(serverNow());
  const items = useMemo(() => buildNoticeItems(notices ?? [], todayStart), [notices, todayStart]);

  const open = useCallback((notice: NoticeRecord) => {
    markNoticeOpened(notice.id).catch((error: unknown) => console.warn('[reviewer] notification not marked read', error));
    openNoticeRoute(notice.url);
  }, []);

  const confirmClearAll = useCallback(() => {
    const words = NOTIFICATIONS_SCREEN;
    Alert.alert(words.clearConfirmTitle, words.clearConfirmMessage, [
      { text: words.clearConfirmCancel, style: 'cancel' },
      { text: words.clearConfirmAction, style: 'destructive', onPress: () => void clearAllNotices().catch((error: unknown) => console.warn('[reviewer] could not clear notifications', error)) },
    ]);
  }, []);

  const isEmpty = notices !== undefined && notices.length === 0;
  const isNothingAtAll = isEmpty && search === '';
  return { query, setQuery, search, items, open, confirmClearAll, isLoading: notices === undefined, isEmpty, isNothingAtAll };
}
