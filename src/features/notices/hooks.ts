import { useLocalQuery } from '@/lib/query';
import { noticesQueryKeys } from './noticesQueryKeys';
import { readNewNoticeCount, readRungNotices } from './queries';

/**
 * What has rung, for the Notifications list. Time itself moves rows from "to come" to "rung", so coming
 * back to the screen reads again; a tap, Clear all or a new notice updates it in place or marks it stale.
 */
export const useNoticesQuery = (search: string) =>
  useLocalQuery({ queryKey: noticesQueryKeys.list(search), queryFn: () => readRungNotices(search), rereadOnFocus: 'always' });

/** The bell's red count: what has rung since the list was last opened. */
export const useNewNoticeCountQuery = () => useLocalQuery({ queryKey: noticesQueryKeys.count, queryFn: readNewNoticeCount, rereadOnFocus: 'always' });
