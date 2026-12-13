import { queueWrite } from '@/db/client';
import type { NewNotice } from '@/db/records';
import { logNotices } from '@/db/repositories/notices';
import { invalidateQueries } from '@/lib/query/queryInvalidation';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { serverNow } from '@/lib/serverClock';

/** Writing to the Notifications log from outside the Notifications screen: a reminder set, an alert rung, a points update found. */

/** A notice was added or removed behind a screen's back: the bell and the list read again. */
export function announceNoticesChanged(): void {
  invalidateQueries(QUERY_ROOTS.notices);
}

/** Adds rows that are not there yet and tells the screens. Returns how many were added. */
export async function writeNotices(notices: NewNotice[]): Promise<number> {
  const added = await queueWrite((database) => logNotices(database, notices, serverNow()));
  if (added > 0) announceNoticesChanged();
  return added;
}
