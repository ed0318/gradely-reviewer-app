import { describe, expect, it } from 'vitest';
import type { AutoBackupSetting } from '@/db/records';
import { AUTO_BACKUP_INTERVAL_MS, isAutoBackupDue } from '../autoBackupDue';
import type { BackupFile } from '../backupFiles';
import { PHONE_KEEP, pendingUploads, toPruneOnPhone } from '../cloudSyncRules';

const file = (name: string, createdAt: string | null, overrides: Partial<BackupFile> = {}): BackupFile => ({
  name,
  uri: `file:///backups/${name}`,
  size: 10,
  createdAt,
  isMine: true,
  ...overrides,
});

describe('the backups kept on the phone (AC6)', () => {
  it('keeps the newest three of the person’s own and deletes the rest', async () => {
    const files = [
      file('d', '2026-12-04T10:00:00Z'),
      file('a', '2026-12-01T10:00:00Z'),
      file('c', '2026-12-03T10:00:00Z'),
      file('b', '2026-12-02T10:00:00Z'),
    ];
    expect(PHONE_KEEP).toBe(3);
    expect(toPruneOnPhone(files).map((candidate) => candidate.name)).toEqual(['a']);
    expect(toPruneOnPhone(files.slice(0, 3))).toEqual([]);
  });

  it('never prunes another account’s file or one whose date could not be read', () => {
    const files = [
      file('mine-4', '2026-12-04T10:00:00Z'),
      file('mine-3', '2026-12-03T10:00:00Z'),
      file('mine-2', '2026-12-02T10:00:00Z'),
      file('mine-1', '2026-12-01T10:00:00Z'),
      file('theirs-old', '2026-01-01T10:00:00Z', { isMine: false }),
      file('theirs-older', '2025-01-01T10:00:00Z', { isMine: false }),
      file('unreadable', null, { isMine: false }),
    ];
    expect(toPruneOnPhone(files).map((candidate) => candidate.name)).toEqual(['mine-1']);
  });
});

describe('the files waiting to go to the cloud', () => {
  it('sends only the person’s own files that have not gone, oldest first', () => {
    const files = [
      file('c', '2026-12-03T10:00:00Z'),
      file('a', '2026-12-01T10:00:00Z'),
      file('b', '2026-12-02T10:00:00Z'),
      file('theirs', '2026-12-04T10:00:00Z', { isMine: false }),
      file('unreadable', null),
    ];
    expect(pendingUploads(files, new Set(['b'])).map((candidate) => candidate.name)).toEqual(['a', 'c']);
  });

  it('sends every waiting backup however many: the cloud keeps them all', () => {
    const files = Array.from({ length: 14 }, (_, index) => file(`f${index}`, `2026-11-${String(index + 1).padStart(2, '0')}T00:00:00Z`));
    expect(pendingUploads(files, new Set(['f2']))).toHaveLength(13);
  });
});

describe('when an automatic backup is due (AC19)', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const NOW = Date.UTC(2026, 11, 7, 10);
  const setting = (overrides: Partial<AutoBackupSetting> = {}): AutoBackupSetting => ({ isEnabled: true, frequency: 'weekly', lastRunAt: null, ...overrides });

  it('is due when none has ever run', () => {
    expect(isAutoBackupDue(setting(), NOW)).toBe(true);
  });

  it('is due a week after the last one when weekly, and not a moment sooner', () => {
    expect(isAutoBackupDue(setting({ lastRunAt: NOW - 7 * DAY }), NOW)).toBe(true);
    expect(isAutoBackupDue(setting({ lastRunAt: NOW - 7 * DAY + 1 }), NOW)).toBe(false);
  });

  it('is not due the same day it ran', () => {
    expect(isAutoBackupDue(setting({ lastRunAt: NOW - 60_000 }), NOW)).toBe(false);
  });

  it('follows the daily and monthly intervals', () => {
    expect(AUTO_BACKUP_INTERVAL_MS).toEqual({ daily: DAY, weekly: 7 * DAY, monthly: 30 * DAY });
    expect(isAutoBackupDue(setting({ frequency: 'daily', lastRunAt: NOW - DAY }), NOW)).toBe(true);
    expect(isAutoBackupDue(setting({ frequency: 'monthly', lastRunAt: NOW - 29 * DAY }), NOW)).toBe(false);
    expect(isAutoBackupDue(setting({ frequency: 'monthly', lastRunAt: NOW - 30 * DAY }), NOW)).toBe(true);
  });

  it('is never due while off', () => {
    expect(isAutoBackupDue(setting({ isEnabled: false }), NOW)).toBe(false);
  });

  it('does not trust a stamp from the future (the clock went back)', () => {
    expect(isAutoBackupDue(setting({ lastRunAt: NOW + 400 * DAY }), NOW)).toBe(true);
  });
});
