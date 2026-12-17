import { describe, expect, it } from 'vitest';
import { buildBackupName, toFileStamp } from '../backupFileName';

describe('backup file names', () => {
  it('uses the Manila clock, not UTC (02:48 on 18 Dec in Manila is 18:48 on 17 Dec UTC)', () => {
    expect(buildBackupName('2026-12-17T18:48:09.000Z')).toBe('gradely-reviewer-backup-2026-12-18-02-48-09.reviewer');
  });

  it('carries the Manila date across a UTC month and year end', () => {
    expect(toFileStamp('2026-12-31T16:00:00.000Z')).toBe('2027-01-01-00-00-00');
  });

  it('falls back to the written stamp when the date cannot be read', () => {
    expect(toFileStamp('not a date at all')).toBe('not a date at all'.slice(0, 19).replace(/[:T]/g, '-'));
  });

  it('is still accepted as a plain backup name, like the UTC-named files from before (kept as they are on import)', () => {
    const plain = /^[\w.-]+$/;
    expect(plain.test(buildBackupName('2026-12-17T18:48:09.000Z'))).toBe(true);
    expect(plain.test('gradely-reviewer-backup-2026-12-17-18-48-09.reviewer')).toBe(true);
  });

  it('keeps old and new names apart in time order through the header date, not the name', () => {
    const files = [
      {
        name: 'gradely-reviewer-backup-2026-12-17-18-48-09.reviewer',
        createdAt: '2026-12-17T18:48:09.000Z',
      },
      {
        name: buildBackupName('2026-12-17T20:00:00.000Z'),
        createdAt: '2026-12-17T20:00:00.000Z',
      },
    ];
    const newestFirst = [...files].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    expect(newestFirst[0].name).toBe('gradely-reviewer-backup-2026-12-18-04-00-00.reviewer');
  });
});
