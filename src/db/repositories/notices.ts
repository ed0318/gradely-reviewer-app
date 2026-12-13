import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';
import type { NewNotice, NoticeKind, NoticeRecord } from '../records';
import { buildPlaceholders } from './sqlPlaceholders';

/**
 * Everything Notifications reads and writes: the `notices` table and the two
 * marks on the one-row `settings` table (when the list was last opened, and how
 * far points updates have been turned into notices). Times are epoch ms and are
 * passed in, so the caller decides whose clock counts.
 */

/** How long a notice stays after it rang. */
export const NOTICE_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

type NoticeRow = { id: string; kind: NoticeKind; title: string; body: string; url: string; fire_at: number; read_at: number | null };

const toRecord = (row: NoticeRow): NoticeRecord => ({
  id: row.id,
  kind: row.kind,
  title: row.title,
  body: row.body,
  url: row.url,
  fireAt: row.fire_at,
  isRead: row.read_at !== null,
});

/** A LIKE pattern for "contains this text", with `%`, `_` and `\` taken literally. Used with `ESCAPE '\'`. */
function buildContainsPattern(search: string): string {
  return `%${search.trim().replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

async function insertNotices(database: SQLiteDatabase, notices: NewNotice[]): Promise<number> {
  let added = 0;
  for (const notice of notices) {
    const result = await database.runAsync(
      'INSERT OR IGNORE INTO notices (id, kind, title, body, url, fire_at, read_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      notice.id,
      notice.kind,
      notice.title,
      notice.body,
      notice.url,
      notice.fireAt,
      notice.readAt,
    );
    added += result.changes;
  }
  return added;
}

/** Deletes what is older than 30 days. Returns how many went. */
export async function pruneOldNotices(database: SQLiteDatabase, now: number): Promise<number> {
  const result = await database.runAsync('DELETE FROM notices WHERE fire_at < ?', now - NOTICE_KEEP_MS);
  return result.changes;
}

/** Adds notices that are not there yet (same id: kept as it is) and drops history older than 30 days. Returns how many were added. */
export async function logNotices(database: SQLiteDatabase, notices: NewNotice[], now: number): Promise<number> {
  let added = 0;
  await database.withTransactionAsync(async () => {
    await pruneOldNotices(database, now);
    added = await insertNotices(database, notices);
  });
  return added;
}

/**
 * Logs notices found in points history and raises the watermark to `watermark` in one step, so a crash
 * between the two can never bring a cleared notice back. A null watermark leaves it as it was.
 */
export async function logPointNotices(database: SQLiteDatabase, notices: NewNotice[], watermark: number | null, now: number): Promise<number> {
  let added = 0;
  await database.withTransactionAsync(async () => {
    await pruneOldNotices(database, now);
    added = await insertNotices(database, notices);
    if (watermark !== null) await savePointsNoticeWatermark(database, watermark);
  });
  return added;
}

/**
 * What has rung, newest first, matching a search on the title or body (`%` and `_` typed match themselves).
 * At most 30 days of it, a few dozen rows, so it is read in one go.
 */
export async function listRungNotices(database: SQLiteDatabase, now: number, search: string): Promise<NoticeRecord[]> {
  const term = search.trim();
  const bindings: SQLiteBindValue[] = [now, now - NOTICE_KEEP_MS];
  let searchClause = '';
  if (term !== '') {
    const pattern = buildContainsPattern(term);
    searchClause = " AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')";
    bindings.push(pattern, pattern);
  }
  const rows = await database.getAllAsync<NoticeRow>(
    `SELECT id, kind, title, body, url, fire_at, read_at FROM notices
      WHERE fire_at <= ? AND fire_at >= ?${searchClause}
      ORDER BY fire_at DESC, id`,
    bindings,
  );
  return rows.map(toRecord);
}

/** How many have rung since the list was last opened: the bell's count. */
export async function countNewNotices(database: SQLiteDatabase, now: number): Promise<number> {
  const row = await database.getFirstAsync<{ total: number }>(
    `SELECT COUNT(*) AS total FROM notices
      WHERE fire_at <= ? AND fire_at >= ? AND fire_at > (SELECT notices_seen_at FROM settings WHERE id = 1)`,
    now,
    now - NOTICE_KEEP_MS,
  );
  return row?.total ?? 0;
}

/** The list was opened: the bell counts again from here. Also drops history older than 30 days. Returns whether the mark moved. */
export async function markNoticesSeen(database: SQLiteDatabase, now: number): Promise<boolean> {
  let hasMoved = false;
  await database.withTransactionAsync(async () => {
    await pruneOldNotices(database, now);
    const result = await database.runAsync('UPDATE settings SET notices_seen_at = ? WHERE id = 1 AND notices_seen_at < ?', now, now);
    hasMoved = result.changes > 0;
  });
  return hasMoved;
}

/** A notice was tapped. Returns whether it was unread. */
export async function markNoticeRead(database: SQLiteDatabase, id: string, now: number): Promise<boolean> {
  const result = await database.runAsync('UPDATE notices SET read_at = ? WHERE id = ? AND read_at IS NULL', now, id);
  return result.changes > 0;
}

/** Clear all: what has rung goes, what is still to come stays. Returns how many went. */
export async function clearRungNotices(database: SQLiteDatabase, now: number): Promise<number> {
  const result = await database.runAsync('DELETE FROM notices WHERE fire_at <= ?', now);
  return result.changes;
}

/** When the newest notice of a kind is due (rung or still to come), or null when there is none. */
export async function latestNoticeFireAt(database: SQLiteDatabase, kind: 'study'): Promise<number | null> {
  const row = await database.getFirstAsync<{ latest: number | null }>('SELECT MAX(fire_at) AS latest FROM notices WHERE kind = ?', kind);
  return row?.latest ?? null;
}

/** Deletes notices still to come (due after `now`), by kind or by id. Rung ones stay as history. Returns how many went. */
export async function deleteFutureNotices(
  database: SQLiteDatabase,
  now: number,
  filter: { kinds: NoticeKind[] } | { ids: string[] },
): Promise<number> {
  const [column, values] = 'kinds' in filter ? (['kind', filter.kinds] as const) : (['id', filter.ids] as const);
  if (values.length === 0) return 0;
  const result = await database.runAsync(`DELETE FROM notices WHERE ${column} IN (${buildPlaceholders(values.length)}) AND fire_at > ?`, [...values, now]);
  return result.changes;
}

/** The highest point transaction id already turned into a notice; null before the first look. */
export async function readPointsNoticeWatermark(database: SQLiteDatabase): Promise<number | null> {
  const row = await database.getFirstAsync<{ watermark: number | null }>('SELECT points_notice_after_id AS watermark FROM settings WHERE id = 1');
  return row?.watermark ?? null;
}

/** Raises the watermark to `transactionId`; never lowers it. */
export async function savePointsNoticeWatermark(database: SQLiteDatabase, transactionId: number): Promise<void> {
  await database.runAsync(
    'UPDATE settings SET points_notice_after_id = ? WHERE id = 1 AND (points_notice_after_id IS NULL OR points_notice_after_id < ?)',
    transactionId,
    transactionId,
  );
}
