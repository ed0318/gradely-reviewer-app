import { describe, expect, it } from 'vitest';
import { MIGRATIONS, SCHEMA_VERSION } from '../migrations';
import { readSchemaVersion, runMigrations } from '../runMigrations';
import type { NewNotice } from '../records';
import { saveProfile } from '../repositories/account';
import { eraseAllLocalData, BACKUP_TABLES } from '../repositories/localData';
import {
  clearRungNotices,
  countNewNotices,
  deleteFutureNotices,
  latestNoticeFireAt,
  listRungNotices,
  logNotices,
  logPointNotices,
  markNoticeRead,
  markNoticesSeen,
  NOTICE_KEEP_MS,
  pruneOldNotices,
  readPointsNoticeWatermark,
  savePointsNoticeWatermark,
} from '../repositories/notices';
import { openMemoryDatabase, openMigratedMemoryDatabase } from '../testing/memoryDatabase';

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function buildNotice(overrides: Partial<NewNotice> = {}): NewNotice {
  return { id: 'study:2026-12-14', kind: 'study', title: 'Time to study', body: 'Answer a few questions.', url: '/(tabs)', fireAt: NOW - 1_000, readAt: null, ...overrides };
}

describe('migration 006 (notices)', () => {
  it('adds the table and the two settings marks to a version 5 phone without touching its data', async () => {
    const database = openMemoryDatabase();
    await runMigrations(database, MIGRATIONS.filter((migration) => migration.version <= 5));
    expect(await readSchemaVersion(database)).toBe(5);
    await saveProfile(database, { accountId: 'a-1', email: 'ana@example.com', firstName: 'Ana', lastName: 'Cruz', photoPath: null, placeCode: null });
    await database.runAsync('UPDATE settings SET low_points_threshold_units = 120 WHERE id = 1');

    await runMigrations(database, MIGRATIONS);

    expect(await readSchemaVersion(database)).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(6);
    expect(await database.getFirstAsync('SELECT first_name, low_points_threshold_units, notices_seen_at, points_notice_after_id FROM profile, settings')).toEqual({
      first_name: 'Ana',
      low_points_threshold_units: 120,
      notices_seen_at: 0,
      points_notice_after_id: null,
    });
    expect(await listRungNotices(database, NOW, '')).toEqual([]);
  });

  it('refuses a kind it does not know', async () => {
    const database = await openMigratedMemoryDatabase();
    await expect(database.runAsync("INSERT INTO notices (id, kind, title, body, url, fire_at) VALUES ('x', 'weekly', 't', 'b', '/', 1)")).rejects.toThrow();
  });

  it('is not a backup table', () => {
    expect(BACKUP_TABLES).not.toContain('notices');
  });
});

describe('logging and listing notices', () => {
  it('logs a notice once and keeps the first copy of an id', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await logNotices(database, [buildNotice(), buildNotice({ id: 'study:2026-12-15', fireAt: NOW - 2_000 })], NOW)).toBe(2);
    expect(await logNotices(database, [buildNotice({ title: 'Changed' })], NOW)).toBe(0);
    const listed = await listRungNotices(database, NOW, '');
    expect(listed.map((notice) => notice.id)).toEqual(['study:2026-12-14', 'study:2026-12-15']);
    expect(listed[0]).toEqual({ id: 'study:2026-12-14', kind: 'study', title: 'Time to study', body: 'Answer a few questions.', url: '/(tabs)', fireAt: NOW - 1_000, isRead: false });
  });

  it('lists newest first, ties by id, and leaves out what is still to come', async () => {
    const database = await openMigratedMemoryDatabase();
    await logNotices(
      database,
      [
        buildNotice({ id: 'b', fireAt: NOW - 5_000 }),
        buildNotice({ id: 'a', fireAt: NOW - 5_000 }),
        buildNotice({ id: 'new', fireAt: NOW - 1_000 }),
        buildNotice({ id: 'later', fireAt: NOW + 1_000 }),
      ],
      NOW,
    );
    expect((await listRungNotices(database, NOW, '')).map((notice) => notice.id)).toEqual(['new', 'a', 'b']);
    expect((await listRungNotices(database, NOW + 2_000, '')).map((notice) => notice.id)).toEqual(['later', 'new', 'a', 'b']);
  });

  it('deletes rows older than 30 days on a logging write and never lists them', async () => {
    const database = await openMigratedMemoryDatabase();
    await database.runAsync("INSERT INTO notices (id, kind, title, body, url, fire_at) VALUES ('old', 'study', 't', 'b', '/', ?)", NOW - NOTICE_KEEP_MS - 1);
    await database.runAsync("INSERT INTO notices (id, kind, title, body, url, fire_at) VALUES ('edge', 'study', 't', 'b', '/', ?)", NOW - NOTICE_KEEP_MS);
    expect((await listRungNotices(database, NOW, '')).map((notice) => notice.id)).toEqual(['edge']);
    await logNotices(database, [], NOW);
    expect((await database.getAllAsync<{ id: string }>('SELECT id FROM notices')).map((row) => row.id)).toEqual(['edge']);
    expect(await pruneOldNotices(database, NOW + DAY)).toBe(1);
  });

  it('searches title and body, ignoring case, and takes % _ and \\ literally', async () => {
    const database = await openMigratedMemoryDatabase();
    await logNotices(
      database,
      [
        buildNotice({ id: 'exam:1', kind: 'exam', title: 'Time to review', body: 'Science 100% quiz starts in 5 min · 10 items', fireAt: NOW - 1_000 }),
        buildNotice({ id: 'exam:2', kind: 'exam', title: 'Time to review', body: 'Math_set starts now · 3 items', fireAt: NOW - 2_000 }),
        buildNotice({ id: 'points:9', kind: 'points_received', title: 'Points received', body: 'Ben C. sent you 50 points.', fireAt: NOW - 3_000 }),
        buildNotice({ id: 'exam:3', kind: 'exam', title: 'Time to review', body: 'Path a\\b starts now · 1 item', fireAt: NOW - 4_000 }),
      ],
      NOW,
    );
    const ids = async (search: string) => (await listRungNotices(database, NOW, search)).map((notice) => notice.id);
    expect(await ids('BEN')).toEqual(['points:9']);
    expect(await ids('points rec')).toEqual(['points:9']);
    expect(await ids('  science  ')).toEqual(['exam:1']);
    expect(await ids('%')).toEqual(['exam:1']);
    expect(await ids('_')).toEqual(['exam:2']);
    expect(await ids('a\\b')).toEqual(['exam:3']);
    expect(await ids('nothing here')).toEqual([]);
    expect(await ids('   ')).toHaveLength(4);
  });
});

describe('the bell count and the seen mark', () => {
  it('counts what rang after the list was last opened, and starts again when it opens', async () => {
    const database = await openMigratedMemoryDatabase();
    await logNotices(
      database,
      [buildNotice({ id: 'a', fireAt: NOW - 3_000 }), buildNotice({ id: 'b', fireAt: NOW - 2_000 }), buildNotice({ id: 'c', fireAt: NOW - 1_000 }), buildNotice({ id: 'later', fireAt: NOW + 60_000 })],
      NOW,
    );
    expect(await countNewNotices(database, NOW)).toBe(3);
    expect(await markNoticesSeen(database, NOW)).toBe(true);
    expect(await countNewNotices(database, NOW)).toBe(0);
    expect(await markNoticesSeen(database, NOW)).toBe(false);
    await logNotices(database, [buildNotice({ id: 'd', fireAt: NOW + 10_000 })], NOW);
    expect(await countNewNotices(database, NOW + 11_000)).toBe(1);
  });

  it('keeps the dot of a notice after the list was opened, until it is tapped', async () => {
    const database = await openMigratedMemoryDatabase();
    await logNotices(database, [buildNotice()], NOW);
    await markNoticesSeen(database, NOW);
    expect((await listRungNotices(database, NOW, ''))[0].isRead).toBe(false);
    expect(await markNoticeRead(database, 'study:2026-12-14', NOW)).toBe(true);
    expect(await markNoticeRead(database, 'study:2026-12-14', NOW)).toBe(false);
    expect(await markNoticeRead(database, 'missing', NOW)).toBe(false);
    expect((await listRungNotices(database, NOW, ''))[0].isRead).toBe(true);
  });

  it('does not count rows older than 30 days', async () => {
    const database = await openMigratedMemoryDatabase();
    await database.runAsync("INSERT INTO notices (id, kind, title, body, url, fire_at) VALUES ('old', 'study', 't', 'b', '/', ?)", NOW - NOTICE_KEEP_MS - 5);
    expect(await countNewNotices(database, NOW)).toBe(0);
  });

  it('drops rows older than 30 days when the list opens', async () => {
    const database = await openMigratedMemoryDatabase();
    await database.runAsync("INSERT INTO notices (id, kind, title, body, url, fire_at) VALUES ('old', 'study', 't', 'b', '/', ?)", NOW - NOTICE_KEEP_MS - 5);
    await markNoticesSeen(database, NOW);
    expect(await database.getAllAsync('SELECT id FROM notices')).toEqual([]);
  });
});

describe('Clear all and what is still to come', () => {
  it('removes what rang and keeps what is due later', async () => {
    const database = await openMigratedMemoryDatabase();
    await logNotices(database, [buildNotice({ id: 'rung' }), buildNotice({ id: 'study:next', fireAt: NOW + DAY })], NOW);
    expect(await clearRungNotices(database, NOW)).toBe(1);
    expect((await database.getAllAsync<{ id: string }>('SELECT id FROM notices')).map((row) => row.id)).toEqual(['study:next']);
  });

  it('finds the newest study notice, rung or to come', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await latestNoticeFireAt(database, 'study')).toBeNull();
    await logNotices(database, [buildNotice({ id: 'one', fireAt: NOW - DAY }), buildNotice({ id: 'two', fireAt: NOW + DAY }), buildNotice({ id: 'exam:1', kind: 'exam', fireAt: NOW + 9 * DAY })], NOW);
    expect(await latestNoticeFireAt(database, 'study')).toBe(NOW + DAY);
  });

  it('deletes future notices by kind or by id and never a rung one', async () => {
    const database = await openMigratedMemoryDatabase();
    const rows = [
      buildNotice({ id: 'study:past', fireAt: NOW - DAY }),
      buildNotice({ id: 'study:next', fireAt: NOW + DAY }),
      buildNotice({ id: 'exam:1', kind: 'exam', fireAt: NOW + DAY }),
      buildNotice({ id: 'exam:2', kind: 'exam', fireAt: NOW + 2 * DAY }),
      buildNotice({ id: 'exam:old', kind: 'exam', fireAt: NOW - DAY }),
    ];
    await logNotices(database, rows, NOW);
    expect(await deleteFutureNotices(database, NOW, { ids: [] })).toBe(0);
    expect(await deleteFutureNotices(database, NOW, { ids: ['exam:1', 'exam:old', 'nope'] })).toBe(1);
    expect(await deleteFutureNotices(database, NOW, { kinds: ['exam', 'study'] })).toBe(2);
    expect((await database.getAllAsync<{ id: string }>('SELECT id FROM notices ORDER BY id')).map((row) => row.id)).toEqual(['exam:old', 'study:past']);
  });
});

describe('the points watermark', () => {
  it('starts empty, only rises, and is saved with the notices in one step', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await readPointsNoticeWatermark(database)).toBeNull();
    await savePointsNoticeWatermark(database, 500);
    await savePointsNoticeWatermark(database, 400);
    expect(await readPointsNoticeWatermark(database)).toBe(500);

    const notice = buildNotice({ id: 'points:512', kind: 'points_received', fireAt: NOW });
    expect(await logPointNotices(database, [notice], 512, NOW)).toBe(1);
    expect(await readPointsNoticeWatermark(database)).toBe(512);
    expect(await logPointNotices(database, [notice], null, NOW)).toBe(0);
    expect(await readPointsNoticeWatermark(database)).toBe(512);
  });

  it('rolls back the notices when the watermark cannot be saved', async () => {
    const database = await openMigratedMemoryDatabase();
    await database.execAsync('ALTER TABLE settings DROP COLUMN points_notice_after_id');
    await expect(logPointNotices(database, [buildNotice({ id: 'points:1' })], 3, NOW)).rejects.toThrow();
    expect(await database.getAllAsync('SELECT id FROM notices')).toEqual([]);
  });
});

describe('erasing the phone', () => {
  it('empties notices, resets the seen mark and the watermark', async () => {
    const database = await openMigratedMemoryDatabase();
    await logNotices(database, [buildNotice(), buildNotice({ id: 'study:next', fireAt: NOW + DAY })], NOW);
    await markNoticesSeen(database, NOW);
    await savePointsNoticeWatermark(database, 77);

    await eraseAllLocalData(database);

    expect(await database.getAllAsync('SELECT id FROM notices')).toEqual([]);
    expect(await database.getFirstAsync('SELECT notices_seen_at, points_notice_after_id FROM settings WHERE id = 1')).toEqual({ notices_seen_at: 0, points_notice_after_id: null });
  });
});
